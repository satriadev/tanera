-- ============================================================================
-- Fungsi domain.
--
-- Semua operasi lintas tabel yang harus ATOMIK ada di sini — bukan sebagai
-- rangkaian insert dari Server Action. Alasannya: aplikasi tidak punya
-- transaksi database lintas-permintaan, jadi rangkaian insert membuka celah
-- status setengah jadi saat jaringan gagal di tengah jalan.
--
-- Konvensi:
--   · SECURITY DEFINER hanya di tempat yang memang perlu melewati RLS
--   · setiap fungsi memeriksa otorisasinya sendiri di baris-baris pertama
--   · `app.actor_id` di-set agar trigger pencatat peristiwa tahu pelakunya
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- --- Katalog berbasis radius (MKT-03, MKT-04) -------------------------------

-- SECURITY INVOKER (bawaan): RLS `listings` yang menyaring status, sehingga
-- tidak ada kemungkinan fungsi ini membocorkan listing draft atau dijeda.
--
-- `barter_reference_value` SENGAJA tidak ada di daftar kolom hasil (BR-09).
create or replace function public.nearby_listings(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer default 5000,
  p_trade_mode public.trade_mode default null,
  p_category_id uuid default null,
  p_query text default null,
  p_min_price bigint default null,
  p_max_price bigint default null,
  p_sort text default 'nearest',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  title text,
  category_id uuid,
  category_name text,
  unit public.listing_unit,
  quantity_available numeric,
  trade_mode public.trade_mode,
  price_per_unit bigint,
  harvest_date date,
  area_label text,
  distance_m integer,
  image_path text,
  supplier_id uuid,
  supplier_username text,
  supplier_name text,
  supplier_trust_score smallint,
  created_at timestamptz
)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  with origin as (
    select st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography as point
  )
  select
    l.id,
    l.title,
    l.category_id,
    c.name,
    l.unit,
    l.quantity_available - l.quantity_reserved,
    l.trade_mode,
    -- Listing `Hanya Barter` tidak menampilkan harga ke publik (BR-09).
    case when l.trade_mode = 'barter' then null else l.price_per_unit end,
    l.harvest_date,
    l.area_label,
    st_distance(l.approx_point, o.point)::integer,
    (
      select li.storage_path
        from public.listing_images li
       where li.listing_id = l.id
       order by li.sort_order
       limit 1
    ),
    p.id,
    p.username,
    p.full_name,
    p.trust_score,
    l.created_at
  from public.listings l
  cross join origin o
  join public.categories c on c.id = l.category_id
  join public.profiles p on p.id = l.supplier_id
  where l.status = 'active'
    and l.approx_point is not null
    and st_dwithin(l.approx_point, o.point, least(p_radius_m, 25000))
    and l.quantity_available > l.quantity_reserved
    -- `both` memenuhi filter `sell` maupun `barter`.
    and (
      p_trade_mode is null
      or l.trade_mode = p_trade_mode
      or l.trade_mode = 'both'
    )
    and (
      p_category_id is null
      or l.category_id = p_category_id
      or c.parent_id = p_category_id
    )
    and (p_query is null or l.title ilike '%' || p_query || '%')
    and (p_min_price is null or coalesce(l.price_per_unit, 0) >= p_min_price)
    and (p_max_price is null or coalesce(l.price_per_unit, 0) <= p_max_price)
  order by
    case when p_sort = 'cheapest' then l.price_per_unit end asc nulls last,
    case when p_sort = 'newest' then l.created_at end desc,
    case when p_sort = 'trust' then p.trust_score end desc,
    -- `nearest` adalah default, dan juga pemutus seri untuk pengurutan lain.
    st_distance(l.approx_point, o.point) asc
  limit least(p_limit, 50)
  offset greatest(p_offset, 0);
$$;

comment on function public.nearby_listings is
  'Katalog berbasis radius. Tidak pernah mengembalikan barter_reference_value (BR-09). RLS listings tetap berlaku.';

-- --- Alamat mitra transaksi (SPEC.md §9.9) ----------------------------------

-- Satu-satunya jalur membaca alamat presisi orang lain. Menolak bila
-- pemanggil bukan pihak transaksi, ATAU belum ada kesepakatan `locked`.
create or replace function public.get_counterparty_address(p_transaction_id uuid)
returns table (
  full_name text,
  phone text,
  lat double precision,
  lng double precision,
  address_detail text
)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_tx public.transactions;
  v_other uuid;
  v_key text;
  v_loc public.user_private_locations;
  v_point geometry;
begin
  select * into v_tx from public.transactions where id = p_transaction_id;

  if not found or v_me is null or v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  -- Syarat inti: alamat baru terbuka setelah komitmen dua pihak tercatat.
  if not exists (
    select 1 from public.agreements a
     where a.transaction_id = p_transaction_id and a.state = 'locked'
  ) then
    raise exception
      'Alamat baru terbuka setelah kesepakatan disetujui kedua pihak.'
      using errcode = 'insufficient_privilege';
  end if;

  v_other := case when v_me = v_tx.buyer_id then v_tx.supplier_id else v_tx.buyer_id end;

  select * into v_loc from public.user_private_locations where user_id = v_other;
  if not found then
    -- Mitra belum mengisi lokasi presisi; kembalikan kontak saja.
    return query
      select p.full_name, p.phone, null::double precision, null::double precision, null::text
        from public.profiles p where p.id = v_other;
    return;
  end if;

  v_key := public.location_encryption_key();
  v_point := st_geomfromewkt(pgp_sym_decrypt(v_loc.precise_point_encrypted, v_key));

  return query
    select
      p.full_name,
      p.phone,
      st_y(v_point),
      st_x(v_point),
      case when v_loc.address_detail_encrypted is null then null
           else pgp_sym_decrypt(v_loc.address_detail_encrypted, v_key) end
    from public.profiles p
    where p.id = v_other;
end;
$$;

-- --- Kesepakatan: tanda tangan (BR-01) --------------------------------------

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
  v_origin geography;
  v_destination geography;
begin
  if v_me is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;

  -- Baris kesepakatan dikunci agar dua tanda tangan yang datang bersamaan
  -- tidak sama-sama menganggap dirinya yang pertama.
  select * into v_agreement
    from public.agreements
   where id = p_agreement_id
     for update;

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

  insert into public.agreement_signatures (agreement_id, signer_id, ip_hash)
  values (p_agreement_id, v_me, p_ip_hash)
  on conflict (agreement_id, signer_id) do nothing;

  select count(*) into v_signatures
    from public.agreement_signatures
   where agreement_id = p_agreement_id;

  perform set_config('app.actor_id', v_me::text, true);

  -- BR-01: belum dua tanda tangan → berhenti di sini. Tidak ada jalur lain.
  if v_signatures < 2 then
    perform public.create_notification(
      case when v_me = v_tx.buyer_id then v_tx.supplier_id else v_tx.buyer_id end,
      'transaction_action',
      'Kesepakatan menunggu persetujuan Anda',
      '/transaksi/' || v_tx.id
    );
    return v_agreement.state;
  end if;

  -- --- Kedua pihak sudah setuju --------------------------------------------

  update public.agreements
     set state = 'locked', locked_at = now()
   where id = p_agreement_id;

  -- Versi lain pada transaksi yang sama berhenti berlaku.
  update public.agreements
     set state = 'superseded', superseded_by = p_agreement_id
   where transaction_id = v_tx.id
     and id <> p_agreement_id
     and state = 'pending_signatures';

  -- BR-08: kuantitas ditahan sejak sekarang, supaya tidak terjual dua kali.
  if v_tx.type = 'sale' and v_tx.quantity is not null then
    update public.listings
       set quantity_reserved = quantity_reserved + v_tx.quantity
     where id = v_tx.listing_id;
  end if;

  -- Titik presisi untuk pengantaran. Didekripsi di sini, tidak pernah
  -- dikirim ke klien.
  select dp.point into v_origin from public.decrypted_point(v_tx.supplier_id) dp;
  select dp.point into v_destination from public.decrypted_point(v_tx.buyer_id) dp;

  insert into public.deliveries (
    transaction_id, direction, method, origin_point, destination_point,
    distance_m, scheduled_at
  )
  values (
    v_tx.id, 'supplier_to_buyer', v_agreement.delivery_method,
    v_origin, v_destination,
    case when v_origin is not null and v_destination is not null
         then st_distance(v_origin, v_destination)::integer end,
    v_agreement.scheduled_at
  )
  on conflict (transaction_id, direction) do nothing;

  -- Barter butuh arah kedua: kedua pihak saling mengantar.
  if v_tx.type = 'barter' then
    insert into public.deliveries (
      transaction_id, direction, method, origin_point, destination_point,
      distance_m, scheduled_at
    )
    values (
      v_tx.id, 'buyer_to_supplier', v_agreement.delivery_method,
      v_destination, v_origin,
      case when v_origin is not null and v_destination is not null
           then st_distance(v_origin, v_destination)::integer end,
      v_agreement.scheduled_at
    )
    on conflict (transaction_id, direction) do nothing;
  end if;

  -- Jual-beli selalu lewat escrow; barter hanya bila ada uang penyeimbang.
  v_needs_payment := v_tx.type = 'sale' or v_tx.total_amount > 0;

  update public.transactions
     set status = 'agreement_signed',
         current_agreement_id = p_agreement_id
   where id = v_tx.id;

  update public.transactions
     set status = case when v_needs_payment then 'awaiting_payment' else 'preparing' end,
         escrow_state = case when v_needs_payment then 'awaiting_payment' else 'none' end
   where id = v_tx.id;

  if not v_needs_payment then
    update public.deliveries
       set status = 'preparing'
     where transaction_id = v_tx.id;
  end if;

  perform public.create_notification(
    v_tx.buyer_id, 'agreement_signed', 'Kesepakatan disetujui kedua pihak',
    '/transaksi/' || v_tx.id
  );
  perform public.create_notification(
    v_tx.supplier_id, 'agreement_signed', 'Kesepakatan disetujui kedua pihak',
    '/transaksi/' || v_tx.id
  );

  return 'locked'::public.agreement_state;
end;
$$;

comment on function public.sign_agreement is
  'Mencatat tanda tangan; bila kedua pihak sudah setuju: mengunci kesepakatan, menahan kuantitas, membuat baris pengantaran, dan memajukan status. Atomik.';

-- Pembantu: titik presisi seorang pengguna, sudah didekripsi.
create or replace function public.decrypted_point(p_user_id uuid)
returns table (point geography)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_enc bytea;
begin
  select precise_point_encrypted into v_enc
    from public.user_private_locations
   where user_id = p_user_id;

  if v_enc is null then
    -- Tanpa lokasi presisi, pengantaran tetap bisa dibuat; jaraknya saja
    -- yang tidak diketahui.
    return query select null::geography;
    return;
  end if;

  return query
    select st_geomfromewkt(
             pgp_sym_decrypt(v_enc, public.location_encryption_key())
           )::geography;
end;
$$;

revoke all on function public.decrypted_point(uuid) from public, anon, authenticated;

-- --- Kesepakatan: revisi (DEAL-05) ------------------------------------------

create or replace function public.revise_agreement(
  p_agreement_id uuid,
  p_terms jsonb,
  p_delivery_method public.delivery_method,
  p_scheduled_at timestamptz default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_old public.agreements;
  v_new_id uuid;
begin
  select * into v_old from public.agreements where id = p_agreement_id for update;

  if not found then
    raise exception 'Kesepakatan tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  if not public.is_transaction_party(v_old.transaction_id, v_me) then
    raise exception 'Hanya pihak dalam transaksi ini yang dapat mengubah kesepakatan.'
      using errcode = 'insufficient_privilege';
  end if;

  if v_old.state = 'locked' then
    raise exception 'Kesepakatan yang sudah disetujui kedua pihak tidak dapat direvisi.'
      using errcode = 'restrict_violation';
  end if;

  -- A4: revisi menghapus SEMUA tanda tangan versi lama. Menyetujui versi
  -- lama tidak boleh ikut terbawa ke versi baru.
  perform set_config('app.allow_signature_reset', 'on', true);
  delete from public.agreement_signatures where agreement_id = p_agreement_id;
  perform set_config('app.allow_signature_reset', 'off', true);

  insert into public.agreements (
    transaction_id, version, state, terms, delivery_method, scheduled_at, note, created_by
  )
  values (
    v_old.transaction_id,
    (select coalesce(max(version), 0) + 1 from public.agreements where transaction_id = v_old.transaction_id),
    'pending_signatures',
    p_terms,
    p_delivery_method,
    p_scheduled_at,
    p_note,
    v_me
  )
  returning id into v_new_id;

  update public.agreements
     set state = 'superseded', superseded_by = v_new_id
   where id = p_agreement_id;

  update public.transactions
     set current_agreement_id = v_new_id
   where id = v_old.transaction_id;

  return v_new_id;
end;
$$;

-- --- Escrow: penahanan (DEAL-07) --------------------------------------------

-- Dipanggil HANYA oleh webhook pembayaran yang sudah diverifikasi
-- tanda tangannya. Idempoten lewat unique index pada payment_id.
create or replace function public.hold_escrow(
  p_transaction_id uuid,
  p_payment_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx public.transactions;
  v_payment public.payments;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  select * into v_payment from public.payments where id = p_payment_id;
  if not found or v_payment.transaction_id <> p_transaction_id then
    raise exception 'Pembayaran tidak cocok dengan transaksi.' using errcode = 'check_violation';
  end if;

  -- E5: webhook berulang tidak menahan dua kali.
  if exists (
    select 1 from public.escrow_ledger
     where payment_id = p_payment_id and kind in ('hold', 'balance_hold')
  ) then
    return;
  end if;

  insert into public.escrow_ledger (transaction_id, kind, amount, reason, payment_id)
  values (
    p_transaction_id,
    case when v_tx.type = 'barter' then 'balance_hold' else 'hold' end,
    v_payment.amount,
    format('Dana ditahan dari pembayaran %s', v_payment.provider_order_id),
    p_payment_id
  );

  update public.transactions
     set escrow_state = 'held',
         status = 'paid_in_escrow'
   where id = p_transaction_id;

  update public.deliveries
     set status = 'preparing'
   where transaction_id = p_transaction_id
     and status = 'awaiting_confirmation';

  perform public.assert_escrow_balanced(p_transaction_id);

  perform public.create_notification(
    v_tx.supplier_id, 'payment_received',
    'Pembayaran diterima dan ditahan Tanera',
    '/transaksi/' || p_transaction_id
  );
end;
$$;

-- --- Escrow: pelepasan (BR-02) ----------------------------------------------

-- Pemicu yang sah HANYA: konfirmasi pembeli, atau cron 72 jam.
-- Supplier tidak pernah bisa memanggil ini — argumen `p_actor_id` diperiksa,
-- dan `confirm_receipt()` adalah satu-satunya jalur dari sisi pengguna.
create or replace function public.release_escrow(
  p_transaction_id uuid,
  p_actor_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx public.transactions;
  v_balance record;
  v_fee bigint;
  v_payee uuid;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  -- BR-02, ditegakkan di satu tempat ini.
  --
  -- `p_actor_id = null` berarti pemicunya adalah sistem: cron pelepasan
  -- otomatis 72 jam, atau confirm_receipt() yang mendapati SEMUA pihak sudah
  -- mengonfirmasi. Keduanya bukan tindakan sepihak penjual, jadi tidak
  -- melanggar BR-02.
  if p_actor_id is not null and p_actor_id = v_tx.supplier_id then
    raise exception
      'Penjual tidak dapat memicu pelepasan dana. Dana dilepas oleh konfirmasi pembeli atau pelepasan otomatis 72 jam.'
      using errcode = 'insufficient_privilege';
  end if;

  if v_tx.escrow_state <> 'held' then
    raise exception 'Dana tidak dalam keadaan ditahan (escrow saat ini: %).', v_tx.escrow_state
      using errcode = 'restrict_violation';
  end if;

  select * into v_balance from public.escrow_balance(p_transaction_id);
  v_fee := least(v_tx.service_fee, v_balance.remaining);

  if v_fee > 0 then
    insert into public.escrow_ledger (transaction_id, kind, amount, actor_id, reason)
    values (p_transaction_id, 'fee', v_fee, p_actor_id, 'Biaya layanan Tanera');
  end if;

  insert into public.escrow_ledger (transaction_id, kind, amount, actor_id, reason)
  values (
    p_transaction_id,
    case when v_tx.type = 'barter' then 'balance_release' else 'release' end,
    v_balance.remaining - v_fee,
    p_actor_id,
    p_reason
  );

  update public.transactions
     set escrow_state = 'released'
   where id = p_transaction_id;

  perform public.assert_escrow_balanced(p_transaction_id);

  -- Penerima dana: penjual pada jual-beli; pada barter, pihak yang BUKAN
  -- pembayar uang penyeimbang.
  if v_tx.type = 'barter' then
    select case when o.balance_payer_id = v_tx.buyer_id then v_tx.supplier_id
                else v_tx.buyer_id end
      into v_payee
      from public.barter_offers o
     where o.transaction_id = p_transaction_id;
  end if;

  perform public.create_notification(
    coalesce(v_payee, v_tx.supplier_id), 'escrow_released',
    'Dana sudah diteruskan ke Anda',
    '/transaksi/' || p_transaction_id
  );
end;
$$;

comment on function public.release_escrow is
  'BR-02: menolak pemanggilan oleh supplier. Satu-satunya tempat pelepasan dana terjadi.';


-- --- Pengantaran: memajukan tahap (LOG-02) ----------------------------------

create or replace function public.advance_delivery(
  p_delivery_id uuid,
  p_to_status public.delivery_status,
  p_note text default null
)
returns public.delivery_status
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_delivery public.deliveries;
  v_tx public.transactions;
  v_mover uuid;
  v_order_current integer;
  v_order_target integer;
begin
  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then
    raise exception 'Pengantaran tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  select * into v_tx from public.transactions where id = v_delivery.transaction_id;

  if v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Hanya pihak dalam transaksi ini yang dapat mengubah pengantaran.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Pihak yang mengantar bergantung arah. Pada barter, pembeli juga menjadi
  -- pengantar untuk arah sebaliknya.
  v_mover := case v_delivery.direction
    when 'supplier_to_buyer' then v_tx.supplier_id
    else v_tx.buyer_id
  end;

  -- `received` adalah hak penerima, bukan pengantar (LOG-02). Dan itu lewat
  -- confirm_receipt(), bukan fungsi ini.
  if p_to_status = 'received' then
    raise exception 'Penerimaan dikonfirmasi lewat confirm_receipt(), bukan advance_delivery().'
      using errcode = 'restrict_violation';
  end if;

  if v_me <> v_mover then
    raise exception 'Tahap ini hanya dapat dijalankan oleh pihak pengantar.'
      using errcode = 'insufficient_privilege';
  end if;

  v_order_current := array_position(
    enum_range(null::public.delivery_status)::text[], v_delivery.status::text
  );
  v_order_target := array_position(
    enum_range(null::public.delivery_status)::text[], p_to_status::text
  );

  if v_order_target <= v_order_current then
    raise exception 'Tahap pengantaran tidak dapat diulang atau dimundurkan.'
      using errcode = 'restrict_violation';
  end if;

  -- Satu langkah ke depan, kecuali `buyer_pickup` yang memang melewati
  -- tahap `in_transit`.
  if v_order_target > v_order_current + 1
     and not (v_delivery.method = 'buyer_pickup' and p_to_status = 'arrived')
  then
    raise exception 'Tahap pengantaran tidak berurutan.'
      using errcode = 'restrict_violation';
  end if;

  update public.deliveries
     set status = p_to_status,
         eta_at = case when p_to_status = 'in_transit'
                       then now() + interval '2 hours' else eta_at end
   where id = p_delivery_id;

  insert into public.delivery_events (delivery_id, status, actor_id, note)
  values (p_delivery_id, p_to_status, v_me, p_note);

  perform set_config('app.actor_id', v_me::text, true);

  -- Status transaksi mengikuti tahap pengantaran yang PALING BELAKANG, agar
  -- pada barter ia tidak melompat sebelum kedua arah siap.
  update public.transactions t
     set status = sub.slowest::public.transaction_status
    from (
      select min(
        array_position(
          array['awaiting_confirmation','preparing','in_transit','arrived','received'],
          d.status::text
        )
      ) as idx,
      (array['preparing','preparing','in_transit','arrived','received'])[
        min(
          array_position(
            array['awaiting_confirmation','preparing','in_transit','arrived','received'],
            d.status::text
          )
        )
      ] as slowest
      from public.deliveries d
      where d.transaction_id = v_delivery.transaction_id
    ) sub
   where t.id = v_delivery.transaction_id
     and t.status not in ('cancelled', 'completed')
     and public.transaction_transition_allowed(t.status, sub.slowest::public.transaction_status);

  perform public.create_notification(
    case when v_me = v_tx.supplier_id then v_tx.buyer_id else v_tx.supplier_id end,
    'delivery_update',
    'Status pengantaran diperbarui',
    '/transaksi/' || v_tx.id
  );

  return p_to_status;
end;
$$;

-- --- Konfirmasi penerimaan (LOG-08) -----------------------------------------

create or replace function public.confirm_receipt(p_transaction_id uuid)
returns public.transaction_status
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_tx public.transactions;
  v_delivery public.deliveries;
  v_receiver uuid;
  v_all_received boolean;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  if v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Hanya pihak dalam transaksi ini yang dapat mengonfirmasi.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Arah yang dikonfirmasi adalah yang DITUJUKAN kepada pemanggil.
  select * into v_delivery
    from public.deliveries d
   where d.transaction_id = p_transaction_id
     and d.direction = case when v_me = v_tx.buyer_id
                            then 'supplier_to_buyer'::public.delivery_direction
                            else 'buyer_to_supplier'::public.delivery_direction end
     for update;

  if not found then
    raise exception 'Tidak ada pengantaran yang menunggu konfirmasi Anda.'
      using errcode = 'no_data_found';
  end if;

  if v_delivery.status = 'received' then
    raise exception 'Penerimaan sudah dikonfirmasi.' using errcode = 'restrict_violation';
  end if;

  if v_delivery.status <> 'arrived' then
    raise exception 'Barang belum ditandai tiba oleh pengantar.'
      using errcode = 'restrict_violation';
  end if;

  update public.deliveries
     set status = 'received', received_at = now()
   where id = v_delivery.id;

  insert into public.delivery_events (delivery_id, status, actor_id, note)
  values (v_delivery.id, 'received', v_me, 'Penerimaan dikonfirmasi penerima');

  select bool_and(d.status = 'received') into v_all_received
    from public.deliveries d
   where d.transaction_id = p_transaction_id;

  perform set_config('app.actor_id', v_me::text, true);

  if not v_all_received then
    -- Barter: menunggu arah sebaliknya.
    return v_tx.status;
  end if;

  -- BR-08: stok berkurang di sini, bukan saat kesepakatan ditandatangani.
  if v_tx.type = 'sale' and v_tx.quantity is not null then
    update public.listings
       set quantity_reserved = greatest(0, quantity_reserved - v_tx.quantity),
           quantity_available = greatest(0, quantity_available - v_tx.quantity)
     where id = v_tx.listing_id;
  end if;

  update public.transactions set status = 'received' where id = p_transaction_id;

  -- Dana dilepas oleh konfirmasi penerimaan — inilah pemicunya (BR-02).
  --
  -- Pelaku dicatat sebagai sistem (NULL), bukan v_me: pada barter,
  -- konfirmasi terakhir bisa datang dari penjual, dan release_escrow menolak
  -- penjual sebagai pemicu. Yang melepas dana di sini bukan tindakan sepihak
  -- siapa pun, melainkan kenyataan bahwa SEMUA pihak sudah mengonfirmasi.
  if v_tx.escrow_state = 'held' then
    perform public.release_escrow(
      p_transaction_id,
      null,
      'Semua pihak mengonfirmasi penerimaan barang'
    );
  end if;

  update public.transactions set status = 'completed' where id = p_transaction_id;

  -- Transaksi selesai menambah komponen kejujuran kedua pihak.
  insert into public.trust_score_events (user_id, source, component, delta, reason, ref_type, ref_id)
  values
    (v_tx.supplier_id, 'transaction_completed', 'honesty', 2,
     'Transaksi selesai dengan baik', 'transaction', p_transaction_id),
    (v_tx.buyer_id, 'transaction_completed', 'honesty', 2,
     'Transaksi selesai dengan baik', 'transaction', p_transaction_id);

  perform public.recompute_trust_score(v_tx.supplier_id);
  perform public.recompute_trust_score(v_tx.buyer_id);

  perform public.create_notification(
    v_tx.supplier_id, 'transaction_action', 'Transaksi selesai — beri ulasan',
    '/transaksi/' || p_transaction_id || '/ulasan'
  );
  perform public.create_notification(
    v_tx.buyer_id, 'transaction_action', 'Transaksi selesai — beri ulasan',
    '/transaksi/' || p_transaction_id || '/ulasan'
  );

  return 'completed'::public.transaction_status;
end;
$$;

comment on function public.confirm_receipt is
  'Satu-satunya jalur pengguna yang melepas dana escrow. Mengurangi stok, menyelesaikan transaksi, membuka ulasan.';

-- --- Pembatalan transaksi (BR-10) -------------------------------------------

create or replace function public.cancel_transaction(
  p_transaction_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_tx public.transactions;
  v_was_locked boolean;
begin
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  if v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Hanya pihak dalam transaksi ini yang dapat membatalkan.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Dana yang sudah ditahan tidak punya jalur pengembalian selama modul
  -- sengketa belum ada. Pembatalan di tahap ini akan membuat dana terjebak,
  -- jadi ditolak — risiko ini dicatat di SPEC.md §3.
  if v_tx.escrow_state = 'held' then
    raise exception
      'Transaksi dengan dana yang sudah ditahan tidak dapat dibatalkan. Hubungi penjual lewat obrolan untuk menyepakati penyelesaiannya.'
      using errcode = 'restrict_violation';
  end if;

  v_was_locked := exists (
    select 1 from public.agreements
     where transaction_id = p_transaction_id and state = 'locked'
  );

  -- Kuantitas yang ditahan dilepas kembali ke etalase.
  if v_was_locked and v_tx.type = 'sale' and v_tx.quantity is not null then
    update public.listings
       set quantity_reserved = greatest(0, quantity_reserved - v_tx.quantity)
     where id = v_tx.listing_id;
  end if;

  perform set_config('app.actor_id', v_me::text, true);

  update public.transactions
     set status = 'cancelled',
         cancelled_by = v_me,
         cancel_reason = p_reason
   where id = p_transaction_id;

  -- BR-10: membatalkan setelah kesepakatan terkunci selalu berkonsekuensi.
  if v_was_locked then
    insert into public.trust_score_events (
      user_id, source, component, delta, reason, ref_type, ref_id
    )
    values (
      v_me, 'transaction_cancelled', 'honesty', -12,
      'Membatalkan transaksi setelah kesepakatan disetujui kedua pihak',
      'transaction', p_transaction_id
    );
    perform public.recompute_trust_score(v_me);
  end if;

  perform public.create_notification(
    case when v_me = v_tx.buyer_id then v_tx.supplier_id else v_tx.buyer_id end,
    'transaction_action', 'Transaksi dibatalkan',
    '/transaksi/' || p_transaction_id
  );
end;
$$;

-- --- Forum: upvote (FRM-03) -------------------------------------------------

create or replace function public.toggle_vote(
  p_target_type public.vote_target,
  p_target_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_existed boolean;
  v_author uuid;
begin
  if v_me is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;

  delete from public.forum_votes
   where target_type = p_target_type and target_id = p_target_id and user_id = v_me;

  v_existed := found;

  if v_existed then
    return false;
  end if;

  insert into public.forum_votes (target_type, target_id, user_id)
  values (p_target_type, p_target_id, v_me);

  -- BR-07: upvote pada komentar AI tidak menghasilkan poin edukasi bagi
  -- siapa pun. `author_id` komentar AI selalu NULL, jadi tidak ada penerima.
  if p_target_type = 'comment' then
    select author_id into v_author
      from public.forum_comments
     where id = p_target_id and not is_ai;

    if v_author is not null and v_author <> v_me then
      insert into public.trust_score_events (
        user_id, source, component, delta, reason, ref_type, ref_id
      )
      values (
        v_author, 'forum_upvote_received', 'education', 1,
        'Upvote diterima pada komentar forum', 'forum_comment', p_target_id
      );
      perform public.recompute_trust_score(v_author);
    end if;
  end if;

  return true;
end;
$$;

comment on function public.toggle_vote is
  'Menambah atau membatalkan upvote secara atomik. Mengembalikan true bila sekarang ter-upvote.';

-- --- Forum: jawaban terpilih (FRM-06) ---------------------------------------

create or replace function public.accept_forum_answer(
  p_post_id uuid,
  p_comment_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_post public.forum_posts;
  v_comment public.forum_comments;
begin
  select * into v_post from public.forum_posts where id = p_post_id for update;
  if not found then
    raise exception 'Kiriman tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  if v_post.author_id <> v_me then
    raise exception 'Hanya penulis kiriman yang dapat menandai jawaban terpilih.'
      using errcode = 'insufficient_privilege';
  end if;

  select * into v_comment from public.forum_comments
   where id = p_comment_id and post_id = p_post_id;
  if not found then
    raise exception 'Komentar tidak ditemukan pada kiriman ini.' using errcode = 'no_data_found';
  end if;

  -- Invarian F3: jawaban AI tidak dapat ditandai terpilih.
  if v_comment.is_ai then
    raise exception 'Jawaban AI tidak dapat ditandai sebagai jawaban terpilih.'
      using errcode = 'restrict_violation';
  end if;

  if v_comment.author_id = v_me then
    raise exception 'Jawaban sendiri tidak dapat ditandai sebagai jawaban terpilih.'
      using errcode = 'restrict_violation';
  end if;

  update public.forum_posts
     set accepted_comment_id = p_comment_id,
         state = 'answered_by_community'
   where id = p_post_id;

  insert into public.trust_score_events (
    user_id, source, component, delta, reason, ref_type, ref_id
  )
  values (
    v_comment.author_id, 'forum_accepted_answer', 'education', 4,
    'Jawaban ditandai sebagai jawaban terpilih', 'forum_comment', p_comment_id
  );

  perform public.recompute_trust_score(v_comment.author_id);

  perform public.create_notification(
    v_comment.author_id, 'forum_reply', 'Jawaban Anda dipilih sebagai jawaban terbaik',
    '/forum/' || p_post_id
  );
end;
$$;

-- --- Sinyal wabah di sekitar (FRM-09) ---------------------------------------

create or replace function public.nearby_outbreak_signals(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer default 5000,
  p_min_posts integer default 3
)
returns table (
  category_id uuid,
  category_name text,
  post_count bigint,
  latest_post_id uuid,
  latest_title text
)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  with origin as (
    select st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography as point
  )
  select
    c.id,
    c.name,
    count(*),
    (array_agg(p.id order by p.created_at desc))[1],
    (array_agg(p.title order by p.created_at desc))[1]
  from public.forum_posts p
  cross join origin o
  join public.categories c on c.id = p.category_id
  where p.kind = 'question'
    and p.approx_point is not null
    and p.created_at > now() - interval '7 days'
    and st_dwithin(p.approx_point, o.point, p_radius_m)
  group by c.id, c.name
  having count(*) >= p_min_posts
  order by count(*) desc;
$$;

comment on function public.nearby_outbreak_signals is
  'Kategori dengan pertanyaan yang menumpuk di area sekitar — dasar panel "Sedang terjadi di sekitarmu".';

-- --- Hak panggil -------------------------------------------------------------

-- Fungsi yang dipanggil dari aplikasi atas nama pengguna.
grant execute on function
  public.nearby_listings(double precision, double precision, integer, public.trade_mode, uuid, text, bigint, bigint, text, integer, integer),
  public.nearby_outbreak_signals(double precision, double precision, integer, integer),
  public.get_price_range(uuid, text),
  public.get_counterparty_address(uuid),
  public.get_own_location(),
  public.set_private_location(double precision, double precision, text),
  public.sign_agreement(uuid, text),
  public.revise_agreement(uuid, jsonb, public.delivery_method, timestamptz, text),
  public.advance_delivery(uuid, public.delivery_status, text),
  public.confirm_receipt(uuid),
  public.cancel_transaction(uuid, text),
  public.toggle_vote(public.vote_target, uuid),
  public.accept_forum_answer(uuid, uuid),
  public.escrow_balance(uuid)
to authenticated;

-- Fungsi yang HANYA boleh dipanggil webhook, cron, dan dasbor operasional.
revoke all on function
  public.hold_escrow(uuid, uuid),
  public.release_escrow(uuid, uuid, text),
  public.recompute_trust_score(uuid),
  public.refresh_forum_weekly_hits(),
  public.create_notification(uuid, public.notification_kind, text, text, text)
from public, anon, authenticated;

grant execute on function
  public.hold_escrow(uuid, uuid),
  public.release_escrow(uuid, uuid, text),
  public.recompute_trust_score(uuid),
  public.refresh_forum_weekly_hits(),
  public.create_notification(uuid, public.notification_kind, text, text, text),
  public.ai_usage_current_month()
to service_role;
