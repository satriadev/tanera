-- ============================================================================
-- Alur transaksi lengkap — DEAL-01 sampai DEAL-12 (SPEC.md §9.1–§9.3).
--
-- Isi migrasi ini:
--
--   1. Fungsi yang belum ada: membuka ruang obrolan, memulai pembelian,
--      mengusulkan/merevisi kesepakatan (sekaligus memperbarui total
--      transaksi), mengajukan barter, menandai obrolan dibaca, membuat
--      tagihan pembayaran.
--   2. `sign_agreement` versi baru: perilaku sama, ditambah pesan sistem di
--      ruang obrolan.
--   3. Fungsi khusus service role: mencatat notifikasi pembayaran Midtrans
--      (lalu `hold_escrow`) dan pelepasan otomatis 72 jam.
--   4. Penutupan celah RLS: `transactions`, `agreements`, `barter_offers`,
--      `barter_offer_items`, `agreement_signatures`, dan `chat_threads` tidak
--      lagi dapat ditulis langsung oleh klien. Sebelumnya pihak transaksi
--      dapat mengubah harga setelah kesepakatan terkunci (BR-06), mengganti
--      isi kesepakatan setelah ditandatangani pihak lain (BR-01, DEAL-05),
--      atau memajukan status ke `completed` sendiri. Semua perubahan kini
--      lewat fungsi yang memeriksa pelakunya.
--   5. Bucket privat `chat-images` untuk gambar obrolan.
--
-- Aritmetika (total, biaya layanan, nilai barter) dihitung APLIKASI
-- (`lib/money.ts`, `lib/barter.ts`). Fungsi di sini menghitung ulang dan
-- menolak angka yang tidak cocok — angka dari klien tidak pernah dipercaya.
-- ============================================================================

set search_path = public, extensions;

-- --- Pembantu internal -------------------------------------------------------

-- Pesan sistem di ruang obrolan. Bukan untuk dipanggil aplikasi: siapa pun
-- yang bisa memanggilnya bisa menulis pesan "sistem" palsu.
create or replace function public.post_system_message(p_thread_id uuid, p_body text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.chat_messages (thread_id, sender_id, kind, body)
  select p_thread_id, null, 'system', p_body
  where p_thread_id is not null;
$$;

revoke all on function public.post_system_message(uuid, text) from public, anon, authenticated;

-- Syarat bertransaksi (AUTH-02, SPEC.md §4.4 🧭): email terverifikasi dan
-- onboarding selesai.
create or replace function public.assert_can_trade(p_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if p_user_id is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (
    select 1 from auth.users u where u.id = p_user_id and u.email_confirmed_at is not null
  ) then
    raise exception 'Verifikasi email Anda terlebih dahulu.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = p_user_id and p.onboarded_at is not null
  ) then
    raise exception 'Selesaikan pengaturan awal akun terlebih dahulu.'
      using errcode = 'insufficient_privilege';
  end if;
end;
$$;

revoke all on function public.assert_can_trade(uuid) from public, anon, authenticated;

-- `10` → "10", `2.50` → "2.5". Untuk teks pesan sistem.
create or replace function public.format_quantity(p_value numeric)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_value = trunc(p_value) then trunc(p_value)::bigint::text
              else rtrim(rtrim(p_value::text, '0'), '.') end;
$$;

-- --- Ruang obrolan (DEAL-01) -------------------------------------------------

-- `Tanya Supplier`: satu pasangan pembeli + listing = satu ruang.
create or replace function public.open_thread(p_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_listing public.listings;
  v_thread_id uuid;
begin
  if v_me is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;

  select * into v_listing from public.listings where id = p_listing_id;
  if not found or v_listing.status <> 'active' then
    raise exception 'Listing ini sudah tidak tersedia.' using errcode = 'no_data_found';
  end if;
  if v_listing.supplier_id = v_me then
    raise exception 'Anda tidak dapat membeli atau membarter barang sendiri.'
      using errcode = 'check_violation';
  end if;

  insert into public.chat_threads (listing_id, supplier_id, buyer_id, buyer_last_read_at)
  values (p_listing_id, v_listing.supplier_id, v_me, now())
  on conflict (listing_id, buyer_id) do update set updated_at = now()
  returning id into v_thread_id;

  return v_thread_id;
end;
$$;

create or replace function public.mark_thread_read(p_thread_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
begin
  update public.chat_threads
     set supplier_last_read_at = case when supplier_id = v_me then now() else supplier_last_read_at end,
         buyer_last_read_at = case when buyer_id = v_me then now() else buyer_last_read_at end
   where id = p_thread_id
     and v_me in (supplier_id, buyer_id);
end;
$$;

-- --- Memulai pembelian (MKT-08) ----------------------------------------------

create or replace function public.start_purchase(p_listing_id uuid, p_quantity numeric)
returns table (transaction_id uuid, thread_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_listing public.listings;
  v_thread public.chat_threads;
  v_tx_id uuid;
  v_name text;
begin
  perform public.assert_can_trade(v_me);

  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'active' then
    raise exception 'Listing ini sudah tidak tersedia.' using errcode = 'no_data_found';
  end if;
  if v_listing.supplier_id = v_me then
    raise exception 'Anda tidak dapat membeli atau membarter barang sendiri.'
      using errcode = 'check_violation';
  end if;
  if v_listing.trade_mode = 'barter' or v_listing.price_per_unit is null then
    raise exception 'Barang ini hanya dibuka untuk barter.' using errcode = 'check_violation';
  end if;
  if p_quantity is null or p_quantity <= 0
     or p_quantity > v_listing.quantity_available - v_listing.quantity_reserved then
    raise exception 'Kuantitas yang diminta melebihi yang tersedia.'
      using errcode = 'check_violation';
  end if;

  -- Satu ruang = satu transaksi berjalan: pakai yang masih terbuka.
  select * into v_thread from public.chat_threads
   where listing_id = p_listing_id and buyer_id = v_me;
  if found and v_thread.transaction_id is not null and exists (
    select 1 from public.transactions t
     where t.id = v_thread.transaction_id and t.status not in ('completed', 'cancelled')
  ) then
    return query select v_thread.transaction_id, v_thread.id;
    return;
  end if;

  insert into public.transactions (
    type, status, listing_id, supplier_id, buyer_id, quantity, unit_price, total_amount
  )
  values (
    'sale', 'negotiating', p_listing_id, v_listing.supplier_id, v_me, p_quantity,
    v_listing.price_per_unit, round(p_quantity * v_listing.price_per_unit)::bigint
  )
  returning id into v_tx_id;

  insert into public.chat_threads (
    listing_id, supplier_id, buyer_id, transaction_id, buyer_last_read_at
  )
  values (p_listing_id, v_listing.supplier_id, v_me, v_tx_id, now())
  on conflict (listing_id, buyer_id) do update set transaction_id = excluded.transaction_id
  returning * into v_thread;

  select coalesce(full_name, 'Pembeli') into v_name from public.profiles where id = v_me;
  perform public.post_system_message(
    v_thread.id,
    format('%s memulai pembelian %s %s %s.', v_name,
           public.format_quantity(p_quantity),
           v_listing.unit, v_listing.title)
  );
  perform public.create_notification(
    v_listing.supplier_id, 'transaction_action', 'Ada calon pembeli untuk panen Anda',
    '/obrolan/' || v_thread.id
  );

  return query select v_tx_id, v_thread.id;
end;
$$;

-- --- Mengusulkan / merevisi kesepakatan (DEAL-03, DEAL-05) ------------------

-- Satu fungsi untuk versi pertama dan revisi, supaya total transaksi selalu
-- diperbarui bersama isi kesepakatan (BR-06 berlaku sejak `locked`).
create or replace function public.propose_agreement(
  p_transaction_id uuid,
  p_terms jsonb,
  p_delivery_method public.delivery_method,
  p_scheduled_at timestamptz,
  p_note text,
  p_quantity numeric,
  p_unit_price bigint,
  p_total_amount bigint,
  p_service_fee bigint,
  p_balance_payer_id uuid default null
)
returns table (agreement_id uuid, version integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_tx public.transactions;
  v_listing public.listings;
  v_current public.agreements;
  v_new_id uuid;
  v_version integer;
  v_thread_id uuid;
begin
  perform public.assert_can_trade(v_me);

  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found or v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;
  if v_tx.status not in ('negotiating', 'agreement_pending') then
    raise exception 'Kesepakatan sudah disetujui kedua pihak dan tidak dapat diubah.'
      using errcode = 'restrict_violation';
  end if;

  select * into v_listing from public.listings where id = v_tx.listing_id;

  -- Hitung ulang: angka dari aplikasi harus cocok.
  if v_tx.type = 'sale' then
    if p_quantity is null or p_quantity <= 0 or p_unit_price is null or p_unit_price <= 0 then
      raise exception 'Kuantitas dan harga wajib diisi.' using errcode = 'check_violation';
    end if;
    if p_total_amount <> round(p_quantity * p_unit_price) then
      raise exception 'Total tidak cocok dengan kuantitas × harga.' using errcode = 'check_violation';
    end if;
    if p_quantity > v_listing.quantity_available - v_listing.quantity_reserved then
      raise exception 'Kuantitas yang diminta melebihi yang tersedia.'
        using errcode = 'check_violation';
    end if;
  else
    if p_balance_payer_id is not null and p_balance_payer_id not in (v_tx.supplier_id, v_tx.buyer_id) then
      raise exception 'Pembayar penyeimbang harus salah satu pihak.' using errcode = 'check_violation';
    end if;
    if p_total_amount > 0 and p_balance_payer_id is null then
      raise exception 'Uang penyeimbang membutuhkan pembayar.' using errcode = 'check_violation';
    end if;
  end if;
  if p_service_fee < 0 or p_service_fee > p_total_amount then
    raise exception 'Biaya layanan tidak valid.' using errcode = 'check_violation';
  end if;

  -- Versi yang sedang menunggu tanda tangan digantikan; semua tanda
  -- tangannya dihapus (DEAL-05 / A4).
  select * into v_current from public.agreements ag
   where ag.transaction_id = p_transaction_id and ag.state = 'pending_signatures'
   order by ag.version desc limit 1;
  if found then
    perform set_config('app.allow_signature_reset', 'on', true);
    delete from public.agreement_signatures s where s.agreement_id = v_current.id;
    perform set_config('app.allow_signature_reset', 'off', true);
  end if;

  select coalesce(max(a.version), 0) + 1 into v_version
    from public.agreements a where a.transaction_id = p_transaction_id;

  insert into public.agreements (
    transaction_id, version, state, terms, delivery_method, scheduled_at, note, created_by
  )
  values (
    p_transaction_id, v_version, 'pending_signatures', p_terms, p_delivery_method,
    p_scheduled_at, nullif(trim(p_note), ''), v_me
  )
  returning id into v_new_id;

  if v_current.id is not null then
    update public.agreements
       set state = 'superseded', superseded_by = v_new_id
     where id = v_current.id;
  end if;

  perform set_config('app.actor_id', v_me::text, true);

  update public.transactions
     set quantity = p_quantity,
         unit_price = case when type = 'sale' then p_unit_price else null end,
         total_amount = p_total_amount,
         service_fee = p_service_fee,
         current_agreement_id = v_new_id,
         status = 'agreement_pending'
   where id = p_transaction_id;

  if v_tx.type = 'barter' then
    update public.barter_offers
       set balance_payment_amount = p_total_amount,
           balance_payer_id = case when p_total_amount > 0 then p_balance_payer_id end,
           requested_quantity = coalesce(p_quantity, requested_quantity)
     where transaction_id = p_transaction_id;
  end if;

  select th.id into v_thread_id from public.chat_threads th where th.transaction_id = p_transaction_id;
  if v_thread_id is not null then
    if v_current.id is not null then
      perform public.post_system_message(
        v_thread_id,
        format('%s mengubah kesepakatan menjadi versi %s. Persetujuan versi sebelumnya dibatalkan.',
               (select coalesce(pr.full_name, 'Mitra') from public.profiles pr where pr.id = v_me),
               v_version)
      );
    end if;
    insert into public.chat_messages (thread_id, sender_id, kind, agreement_id)
    values (v_thread_id, v_me, 'agreement', v_new_id);
  end if;

  perform public.create_notification(
    case when v_me = v_tx.buyer_id then v_tx.supplier_id else v_tx.buyer_id end,
    'transaction_action',
    case when v_version = 1 then 'Dokumen kesepakatan menunggu persetujuan Anda'
         else format('Kesepakatan direvisi ke versi %s', v_version) end,
    '/transaksi/' || p_transaction_id || '/kesepakatan'
  );

  return query select v_new_id, v_version;
end;
$$;

-- --- Tanda tangan (BR-01) — versi dengan pesan sistem ------------------------

create or replace function public.sign_agreement(
  p_agreement_id uuid,
  p_ip_hash text default null
)
returns public.agreement_state
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_agreement public.agreements;
  v_tx public.transactions;
  v_signatures integer;
  v_needs_payment boolean;
  v_origin extensions.geography;
  v_destination extensions.geography;
  v_thread_id uuid;
  v_name text;
begin
  if v_me is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;

  select * into v_agreement from public.agreements where id = p_agreement_id for update;
  if not found then
    raise exception 'Kesepakatan tidak ditemukan.' using errcode = 'no_data_found';
  end if;
  if v_agreement.state <> 'pending_signatures' then
    raise exception 'Kesepakatan ini sudah % dan tidak dapat ditandatangani.', v_agreement.state
      using errcode = 'restrict_violation';
  end if;

  select * into v_tx from public.transactions where id = v_agreement.transaction_id for update;
  if v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Hanya pihak dalam transaksi ini yang dapat menyetujui.'
      using errcode = 'insufficient_privilege';
  end if;
  if exists (
    select 1 from public.agreement_signatures
     where agreement_id = p_agreement_id and signer_id = v_me
  ) then
    raise exception 'Anda sudah menyetujui versi ini.' using errcode = 'unique_violation';
  end if;

  insert into public.agreement_signatures (agreement_id, signer_id, ip_hash)
  values (p_agreement_id, v_me, p_ip_hash);

  select count(*) into v_signatures
    from public.agreement_signatures where agreement_id = p_agreement_id;

  perform set_config('app.actor_id', v_me::text, true);
  select th.id into v_thread_id from public.chat_threads th where th.transaction_id = v_tx.id;
  select coalesce(full_name, 'Pengguna') into v_name from public.profiles where id = v_me;

  perform public.post_system_message(
    v_thread_id, format('%s menyetujui kesepakatan versi %s.', v_name, v_agreement.version)
  );

  -- BR-01: belum dua tanda tangan → berhenti di sini.
  if v_signatures < 2 then
    perform public.create_notification(
      case when v_me = v_tx.buyer_id then v_tx.supplier_id else v_tx.buyer_id end,
      'transaction_action', 'Kesepakatan menunggu persetujuan Anda',
      '/transaksi/' || v_tx.id || '/kesepakatan'
    );
    return v_agreement.state;
  end if;

  update public.agreements set state = 'locked', locked_at = now() where id = p_agreement_id;
  update public.agreements
     set state = 'superseded', superseded_by = p_agreement_id
   where transaction_id = v_tx.id and id <> p_agreement_id and state = 'pending_signatures';

  -- BR-08: kuantitas ditahan sejak terkunci.
  if v_tx.type = 'sale' and v_tx.quantity is not null then
    update public.listings
       set quantity_reserved = quantity_reserved + v_tx.quantity
     where id = v_tx.listing_id;
  end if;

  select dp.point into v_origin from public.decrypted_point(v_tx.supplier_id) dp;
  select dp.point into v_destination from public.decrypted_point(v_tx.buyer_id) dp;

  insert into public.deliveries (
    transaction_id, direction, method, origin_point, destination_point, distance_m, scheduled_at
  )
  values (
    v_tx.id, 'supplier_to_buyer', v_agreement.delivery_method, v_origin, v_destination,
    case when v_origin is not null and v_destination is not null
         then st_distance(v_origin, v_destination)::integer end,
    v_agreement.scheduled_at
  )
  on conflict (transaction_id, direction) do nothing;

  if v_tx.type = 'barter' then
    insert into public.deliveries (
      transaction_id, direction, method, origin_point, destination_point, distance_m, scheduled_at
    )
    values (
      v_tx.id, 'buyer_to_supplier', v_agreement.delivery_method, v_destination, v_origin,
      case when v_origin is not null and v_destination is not null
           then st_distance(v_origin, v_destination)::integer end,
      v_agreement.scheduled_at
    )
    on conflict (transaction_id, direction) do nothing;
  end if;

  v_needs_payment := v_tx.type = 'sale' or v_tx.total_amount > 0;

  update public.transactions
     set status = 'agreement_signed', current_agreement_id = p_agreement_id
   where id = v_tx.id;
  update public.transactions
     set status = case when v_needs_payment then 'awaiting_payment' else 'preparing' end,
         escrow_state = case when v_needs_payment then 'awaiting_payment' else 'none' end
   where id = v_tx.id;

  if not v_needs_payment then
    update public.deliveries set status = 'preparing' where transaction_id = v_tx.id;
  end if;

  perform public.post_system_message(
    v_thread_id,
    case when v_needs_payment
         then format('Kesepakatan versi %s disetujui kedua pihak. Menunggu pembayaran.', v_agreement.version)
         else format('Kesepakatan versi %s disetujui kedua pihak. Barter tanpa uang penyeimbang langsung masuk tahap Diproses.', v_agreement.version)
    end
  );
  perform public.create_notification(
    v_tx.buyer_id, 'agreement_signed', 'Kesepakatan disetujui kedua pihak', '/transaksi/' || v_tx.id
  );
  perform public.create_notification(
    v_tx.supplier_id, 'agreement_signed', 'Kesepakatan disetujui kedua pihak', '/transaksi/' || v_tx.id
  );

  return 'locked'::public.agreement_state;
end;
$$;

-- --- Mengajukan barter (MKT-09 – MKT-12) -------------------------------------

-- `p_items`: [{"inventory_item_id": uuid, "quantity": number}, …]
create or replace function public.submit_barter_offer(
  p_listing_id uuid,
  p_requested_quantity numeric,
  p_items jsonb,
  p_requested_value_total bigint,
  p_offered_value_total bigint,
  p_recommendation_kind public.barter_recommendation_kind,
  p_recommendation jsonb,
  p_balance_amount bigint,
  p_balance_payer text,
  p_service_fee bigint,
  p_warning_acknowledged boolean,
  p_arbiter_model text,
  p_message text default null
)
returns table (transaction_id uuid, thread_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_listing public.listings;
  v_thread public.chat_threads;
  v_tx_id uuid;
  v_offer_id uuid;
  v_item record;
  v_inventory public.inventory_items;
  v_offered bigint := 0;
  v_reference bigint;
  v_side_offered bigint;
  v_side_requested bigint;
  v_gap_amount bigint;
  v_gap_percent numeric;
  v_verdict public.barter_verdict;
  v_payer uuid;
  v_name text;
  v_offered_text text := '';
begin
  perform public.assert_can_trade(v_me);

  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'active' then
    raise exception 'Listing ini sudah tidak tersedia.' using errcode = 'no_data_found';
  end if;
  if v_listing.supplier_id = v_me then
    raise exception 'Anda tidak dapat membeli atau membarter barang sendiri.'
      using errcode = 'check_violation';
  end if;
  if v_listing.trade_mode = 'sell' then
    raise exception 'Barang ini tidak dibuka untuk barter.' using errcode = 'check_violation';
  end if;
  if p_requested_quantity is null or p_requested_quantity <= 0
     or p_requested_quantity > v_listing.quantity_available - v_listing.quantity_reserved then
    raise exception 'Kuantitas yang diminta melebihi yang tersedia.'
      using errcode = 'check_violation';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Pilih minimal satu barang dari inventaris Anda.' using errcode = 'check_violation';
  end if;

  -- Nilai yang diminta: harga acuan pasar kategori (SPEC.md §9.5), sumber
  -- yang sama dengan yang dibaca aplikasi lewat `get_price_range`. BUKAN
  -- `barter_reference_value`: angka ini tampil di panel penawar, sedangkan
  -- nilai acuan internal listing tidak boleh sampai ke klien (BR-09).
  select r.price_avg into v_reference
    from public.get_price_range(v_listing.category_id) r
   limit 1;
  if v_reference is null
     or p_requested_value_total <> round(p_requested_quantity * v_reference) then
    raise exception 'Nilai barang yang diminta tidak cocok.' using errcode = 'check_violation';
  end if;

  -- BR-04: hanya dari inventaris sendiri, kuantitas ≤ stok.
  for v_item in
    select (e ->> 'inventory_item_id')::uuid as id, (e ->> 'quantity')::numeric as qty
      from jsonb_array_elements(p_items) e
  loop
    select * into v_inventory from public.inventory_items
     where id = v_item.id and owner_id = v_me;
    if not found then
      raise exception 'Barang yang ditawarkan bukan dari inventaris Anda.' using errcode = 'check_violation';
    end if;
    if v_item.qty is null or v_item.qty <= 0 or v_item.qty > v_inventory.quantity then
      raise exception 'Kuantitas yang ditawarkan melebihi stok inventaris Anda.'
        using errcode = 'check_violation';
    end if;
    v_offered := v_offered + round(v_item.qty * v_inventory.reference_value_per_unit);
  end loop;
  if v_offered <> p_offered_value_total then
    raise exception 'Nilai barang yang ditawarkan tidak cocok.' using errcode = 'check_violation';
  end if;

  if p_balance_amount < 0 or p_service_fee < 0 or p_service_fee > p_balance_amount then
    raise exception 'Uang penyeimbang tidak valid.' using errcode = 'check_violation';
  end if;
  v_payer := case
    when p_balance_amount = 0 then null
    when p_balance_payer = 'buyer' then v_me
    when p_balance_payer = 'supplier' then v_listing.supplier_id
  end;
  if p_balance_amount > 0 and v_payer is null then
    raise exception 'Uang penyeimbang membutuhkan pembayar.' using errcode = 'check_violation';
  end if;

  -- Selisih dan putusan dihitung di sini — padanan `assessBarter()` di
  -- `lib/barter.ts`. Ambang 10%/30% = BARTER_BALANCED_MAX_GAP_PERCENT /
  -- BARTER_UNBALANCED_MIN_GAP_PERCENT. Klien tidak dapat mengaku "seimbang"
  -- untuk melewati konfirmasi peringatan (BR-05).
  v_side_offered := v_offered + case when p_balance_payer = 'buyer' then p_balance_amount else 0 end;
  v_side_requested := p_requested_value_total
    + case when p_balance_payer = 'supplier' then p_balance_amount else 0 end;
  v_gap_amount := abs(v_side_offered - v_side_requested);
  v_gap_percent := case
    when greatest(v_side_offered, v_side_requested) = 0 then 0
    else round(v_gap_amount::numeric * 100 / greatest(v_side_offered, v_side_requested), 2)
  end;
  v_verdict := case
    when v_gap_percent <= 10 then 'balanced'
    when v_gap_percent > 30 then 'unbalanced'
    when v_side_offered > v_side_requested then 'favors_supplier'
    else 'favors_buyer'
  end;
  if v_verdict = 'unbalanced' and not p_warning_acknowledged then
    raise exception 'Konfirmasi peringatan tidak seimbang terlebih dahulu.'
      using errcode = 'check_violation';
  end if;

  -- Satu ruang = satu transaksi berjalan.
  select * into v_thread from public.chat_threads
   where listing_id = p_listing_id and buyer_id = v_me;
  if found and v_thread.transaction_id is not null and exists (
    select 1 from public.transactions t
     where t.id = v_thread.transaction_id and t.status not in ('completed', 'cancelled')
  ) then
    return query select v_thread.transaction_id, v_thread.id;
    return;
  end if;

  insert into public.transactions (
    type, status, listing_id, supplier_id, buyer_id, quantity, total_amount, service_fee
  )
  values (
    'barter', 'negotiating', p_listing_id, v_listing.supplier_id, v_me,
    p_requested_quantity, p_balance_amount, p_service_fee
  )
  returning id into v_tx_id;

  insert into public.barter_offers (
    transaction_id, requested_quantity, offered_value_total, requested_value_total,
    gap_amount, gap_percent, verdict, recommendation_kind, recommendation,
    balance_payment_amount, balance_payer_id, warning_acknowledged, arbiter_model
  )
  values (
    v_tx_id, p_requested_quantity, p_offered_value_total, p_requested_value_total,
    v_gap_amount, v_gap_percent, v_verdict, p_recommendation_kind, p_recommendation,
    p_balance_amount, v_payer, p_warning_acknowledged, p_arbiter_model
  )
  returning id into v_offer_id;

  for v_item in
    select (e ->> 'inventory_item_id')::uuid as id, (e ->> 'quantity')::numeric as qty
      from jsonb_array_elements(p_items) e
  loop
    select * into v_inventory from public.inventory_items where id = v_item.id;
    insert into public.barter_offer_items (
      offer_id, inventory_item_id, item_name_snapshot, unit_snapshot, quantity,
      reference_value_per_unit_snapshot
    )
    values (
      v_offer_id, v_inventory.id, v_inventory.name, v_inventory.unit, v_item.qty,
      v_inventory.reference_value_per_unit
    );
    v_offered_text := v_offered_text
      || case when v_offered_text = '' then '' else ', ' end
      || format('%s %s %s', public.format_quantity(v_item.qty),
                v_inventory.unit, v_inventory.name);
  end loop;

  insert into public.chat_threads (
    listing_id, supplier_id, buyer_id, transaction_id, buyer_last_read_at
  )
  values (p_listing_id, v_listing.supplier_id, v_me, v_tx_id, now())
  on conflict (listing_id, buyer_id) do update set transaction_id = excluded.transaction_id
  returning * into v_thread;

  select coalesce(full_name, 'Penawar') into v_name from public.profiles where id = v_me;
  perform public.post_system_message(
    v_thread.id,
    format('%s mengajukan barter: %s untuk %s %s %s.%s', v_name, v_offered_text,
           public.format_quantity(p_requested_quantity),
           v_listing.unit, v_listing.title,
           case when p_balance_amount > 0
                then format(' Ditambah uang penyeimbang Rp %s.', to_char(p_balance_amount, 'FM999G999G999G999'))
                else '' end)
  );
  if nullif(trim(p_message), '') is not null then
    insert into public.chat_messages (thread_id, sender_id, kind, body)
    values (v_thread.id, v_me, 'text', trim(p_message));
  end if;

  perform public.create_notification(
    v_listing.supplier_id, 'barter_offer', 'Ada tawaran barter untuk panen Anda',
    '/obrolan/' || v_thread.id
  );

  return query select v_tx_id, v_thread.id;
end;
$$;

-- --- Pembayaran (DEAL-07) ----------------------------------------------------

-- Pembayar: pembeli pada jual-beli; pembayar uang penyeimbang pada barter.
create or replace function public.transaction_payer(p_transaction_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case when t.type = 'sale' then t.buyer_id else o.balance_payer_id end
    from public.transactions t
    left join public.barter_offers o on o.transaction_id = t.id
   where t.id = p_transaction_id;
$$;

-- Tagihan baru untuk Midtrans Snap. Nominal SELALU dari transaksi.
create or replace function public.create_payment(p_transaction_id uuid, p_order_id text)
returns table (payment_id uuid, amount bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_tx public.transactions;
  v_id uuid;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found or v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;
  if public.transaction_payer(p_transaction_id) is distinct from v_me then
    raise exception 'Hanya pihak pembayar yang dapat membayar transaksi ini.'
      using errcode = 'insufficient_privilege';
  end if;
  if v_tx.status <> 'awaiting_payment' or v_tx.escrow_state <> 'awaiting_payment' then
    raise exception 'Transaksi ini tidak sedang menunggu pembayaran.'
      using errcode = 'restrict_violation';
  end if;
  if v_tx.total_amount <= 0 then
    raise exception 'Tidak ada nominal yang perlu dibayar.' using errcode = 'check_violation';
  end if;

  insert into public.payments (transaction_id, provider, provider_order_id, amount, status)
  values (p_transaction_id, 'midtrans', p_order_id, v_tx.total_amount, 'pending')
  returning id into v_id;

  return query select v_id, v_tx.total_amount;
end;
$$;

-- Dipanggil HANYA webhook Midtrans dan cron rekonsiliasi (service role),
-- SETELAH tanda tangan notifikasi diverifikasi. Idempoten.
create or replace function public.record_payment_notification(
  p_order_id text,
  p_status public.payment_status,
  p_gross_amount bigint,
  p_provider_transaction_id text,
  p_method text,
  p_raw jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payment public.payments;
  v_tx public.transactions;
begin
  select * into v_payment from public.payments where provider_order_id = p_order_id for update;
  if not found then
    raise exception 'Pembayaran % tidak dikenal.', p_order_id using errcode = 'no_data_found';
  end if;
  if p_gross_amount <> v_payment.amount then
    raise exception 'Nominal notifikasi tidak cocok dengan tagihan.' using errcode = 'check_violation';
  end if;

  -- Pembayaran yang sudah berhasil tidak pernah mundur statusnya.
  if v_payment.status = 'paid' then
    return;
  end if;

  update public.payments
     set status = p_status,
         provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id),
         method = coalesce(p_method, method),
         raw_notification = p_raw,
         paid_at = case when p_status = 'paid' then now() else paid_at end
   where id = v_payment.id;

  if p_status = 'paid' then
    select * into v_tx from public.transactions where id = v_payment.transaction_id;
    if v_tx.status = 'awaiting_payment' then
      perform public.hold_escrow(v_payment.transaction_id, v_payment.id);
      perform public.post_system_message(
        (select th.id from public.chat_threads th where th.transaction_id = v_tx.id),
        'Pembayaran diterima dan ditahan Tanera. Pengirim dapat mulai memproses pesanan.'
      );
    end if;
  end if;
end;
$$;

-- --- Pelepasan otomatis 72 jam (DEAL-08) -------------------------------------

-- Dipanggil cron `/api/cron/escrow-autorelease`. Menyelesaikan transaksi yang
-- SEMUA arah pengantarannya sudah `arrived`/`received` dan tanda `arrived`
-- terakhirnya lebih dari 72 jam lalu, tanpa konfirmasi penerima.
create or replace function public.escrow_autorelease_due(p_hours integer default 72)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx public.transactions;
  v_count integer := 0;
begin
  for v_tx in
    select t.* from public.transactions t
     where t.status = 'arrived'
       and t.escrow_state = 'held'
       and not exists (
         select 1 from public.deliveries d
          where d.transaction_id = t.id and d.status not in ('arrived', 'received')
       )
       and (
         select max(e.created_at)
           from public.delivery_events e
           join public.deliveries d on d.id = e.delivery_id
          where d.transaction_id = t.id and e.status = 'arrived' and e.kind = 'status'
       ) < now() - make_interval(hours => p_hours)
     for update of t skip locked
  loop
    update public.deliveries
       set status = 'received', received_at = now()
     where transaction_id = v_tx.id and status = 'arrived';
    insert into public.delivery_events (delivery_id, status, actor_id, note)
    select d.id, 'received', null,
           format('Diterima otomatis: %s jam setelah tiba tanpa konfirmasi', p_hours)
      from public.deliveries d
     where d.transaction_id = v_tx.id
       and not exists (
         select 1 from public.delivery_events e
          where e.delivery_id = d.id and e.status = 'received'
       );

    if v_tx.type = 'sale' and v_tx.quantity is not null then
      update public.listings
         set quantity_reserved = greatest(0, quantity_reserved - v_tx.quantity),
             quantity_available = greatest(0, quantity_available - v_tx.quantity)
       where id = v_tx.listing_id;
    end if;

    perform set_config('app.actor_id', '', true);
    update public.transactions set status = 'received' where id = v_tx.id;
    perform public.release_escrow(
      v_tx.id, null, format('Pelepasan otomatis %s jam setelah barang tiba', p_hours)
    );
    update public.transactions set status = 'completed' where id = v_tx.id;

    insert into public.trust_score_events (user_id, source, component, delta, reason, ref_type, ref_id)
    values
      (v_tx.supplier_id, 'transaction_completed', 'honesty', 2,
       'Transaksi selesai dengan baik', 'transaction', v_tx.id),
      (v_tx.buyer_id, 'transaction_completed', 'honesty', 2,
       'Transaksi selesai dengan baik', 'transaction', v_tx.id);
    perform public.recompute_trust_score(v_tx.supplier_id);
    perform public.recompute_trust_score(v_tx.buyer_id);

    perform public.post_system_message(
      (select th.id from public.chat_threads th where th.transaction_id = v_tx.id),
      format('Tidak ada konfirmasi penerimaan dalam %s jam. Dana diteruskan otomatis ke penjual.', p_hours)
    );
    perform public.create_notification(
      v_tx.buyer_id, 'transaction_action', 'Transaksi selesai — beri ulasan',
      '/transaksi/' || v_tx.id || '/ulasan'
    );

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- --- Listing dalam transaksi --------------------------------------------------

-- RLS `listings` hanya menampilkan listing aktif (atau milik sendiri). Pihak
-- transaksi/obrolan tetap perlu melihat barang yang mereka transaksikan
-- walau listingnya sudah habis atau dijeda. `barter_reference_value` TIDAK
-- ikut (BR-09); harga disembunyikan untuk listing hanya-barter.
create or replace function public.trade_listings(p_ids uuid[])
returns table (
  id uuid,
  supplier_id uuid,
  title text,
  category_id uuid,
  category_name text,
  unit public.listing_unit,
  quantity_available numeric,
  quantity_reserved numeric,
  trade_mode public.trade_mode,
  price_per_unit bigint,
  status public.listing_status,
  area_label text,
  harvest_date date,
  image_path text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    l.id, l.supplier_id, l.title, l.category_id, c.name, l.unit,
    l.quantity_available, l.quantity_reserved, l.trade_mode,
    case when l.trade_mode = 'barter' then null else l.price_per_unit end,
    l.status, l.area_label, l.harvest_date,
    (select li.storage_path from public.listing_images li
      where li.listing_id = l.id order by li.sort_order limit 1)
  from public.listings l
  join public.categories c on c.id = l.category_id
  where l.id = any(p_ids)
    and (
      l.status = 'active'
      or l.supplier_id = auth.uid()
      or exists (
        select 1 from public.transactions t
         where t.listing_id = l.id and auth.uid() in (t.supplier_id, t.buyer_id)
      )
      or exists (
        select 1 from public.chat_threads th
         where th.listing_id = l.id and auth.uid() in (th.supplier_id, th.buyer_id)
      )
    );
$$;

-- --- Titik pengantaran untuk peta (LOG-10) ---------------------------------

-- Titik asal/tujuan pengantaran SUDAH di-snap grid ±300 m. Titik presisi
-- tidak pernah keluar dari database (SPEC.md §9.9). Hanya pihak transaksi.
create or replace function public.delivery_points(p_transaction_id uuid)
returns table (
  delivery_id uuid,
  origin_lat double precision,
  origin_lng double precision,
  destination_lat double precision,
  destination_lng double precision
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select
    d.id,
    st_y(public.snap_point_to_grid(d.origin_point, 300)::geometry),
    st_x(public.snap_point_to_grid(d.origin_point, 300)::geometry),
    st_y(public.snap_point_to_grid(d.destination_point, 300)::geometry),
    st_x(public.snap_point_to_grid(d.destination_point, 300)::geometry)
  from public.deliveries d
  where d.transaction_id = p_transaction_id
    and public.is_transaction_party(p_transaction_id)
    and d.origin_point is not null
    and d.destination_point is not null;
$$;

-- Lokasi yang dilaporkan pengantar (sudah ter-snap saat disimpan).
create or replace function public.delivery_event_points(p_transaction_id uuid)
returns table (event_id bigint, lat double precision, lng double precision)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select e.id, st_y(e.approx_point::geometry), st_x(e.approx_point::geometry)
  from public.delivery_events e
  join public.deliveries d on d.id = e.delivery_id
  where d.transaction_id = p_transaction_id
    and public.is_transaction_party(p_transaction_id)
    and e.approx_point is not null;
$$;

-- --- Penutupan celah RLS -----------------------------------------------------

drop policy if exists "transactions_insert_buyer" on public.transactions;
drop policy if exists "transactions_insert_verified" on public.transactions;
drop policy if exists "transactions_update_party" on public.transactions;

drop policy if exists "agreements_insert_party" on public.agreements;
drop policy if exists "agreements_update_party" on public.agreements;
drop policy if exists "agreement_signatures_insert_self" on public.agreement_signatures;

drop policy if exists "barter_offers_insert_buyer" on public.barter_offers;
drop policy if exists "barter_offers_update_party" on public.barter_offers;
drop policy if exists "barter_offer_items_write_buyer" on public.barter_offer_items;

drop policy if exists "chat_threads_insert_buyer" on public.chat_threads;
drop policy if exists "chat_threads_update_party" on public.chat_threads;

-- `chat_messages_insert_party` sengaja tetap: pesan teks/gambar dikirim
-- langsung, dan kebijakannya sudah menolak `kind = 'system'`.

-- --- Gambar obrolan ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Path: <thread_id>/<user_id>/<nama-berkas>
create policy "chat_images_insert_party"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-images'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_thread_party(((storage.foldername(name))[1])::uuid)
  );

create policy "chat_images_select_party"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'chat-images'
    and public.is_thread_party(((storage.foldername(name))[1])::uuid)
  );

-- --- Hak panggil -------------------------------------------------------------

revoke all on function
  public.open_thread(uuid),
  public.mark_thread_read(uuid),
  public.start_purchase(uuid, numeric),
  public.propose_agreement(uuid, jsonb, public.delivery_method, timestamptz, text, numeric, bigint, bigint, bigint, uuid),
  public.submit_barter_offer(uuid, numeric, jsonb, bigint, bigint, public.barter_recommendation_kind, jsonb, bigint, text, bigint, boolean, text, text),
  public.create_payment(uuid, text),
  public.transaction_payer(uuid),
  public.delivery_points(uuid),
  public.delivery_event_points(uuid),
  public.trade_listings(uuid[]),
  public.record_payment_notification(text, public.payment_status, bigint, text, text, jsonb),
  public.escrow_autorelease_due(integer)
from public, anon;

grant execute on function
  public.open_thread(uuid),
  public.mark_thread_read(uuid),
  public.start_purchase(uuid, numeric),
  public.propose_agreement(uuid, jsonb, public.delivery_method, timestamptz, text, numeric, bigint, bigint, bigint, uuid),
  public.submit_barter_offer(uuid, numeric, jsonb, bigint, bigint, public.barter_recommendation_kind, jsonb, bigint, text, bigint, boolean, text, text),
  public.create_payment(uuid, text),
  public.transaction_payer(uuid),
  public.delivery_points(uuid),
  public.delivery_event_points(uuid),
  public.trade_listings(uuid[])
to authenticated;

revoke all on function
  public.record_payment_notification(text, public.payment_status, bigint, text, text, jsonb),
  public.escrow_autorelease_due(integer)
from authenticated;

grant execute on function
  public.record_payment_notification(text, public.payment_status, bigint, text, text, jsonb),
  public.escrow_autorelease_due(integer)
to service_role;
