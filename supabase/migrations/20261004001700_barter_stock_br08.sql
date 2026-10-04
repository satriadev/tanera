-- ============================================================================
-- BR-08 untuk barter: stok ditahan saat terkunci dan berkurang saat diterima.
--
-- Sebelumnya sign_agreement, confirm_receipt, dan escrow_autorelease_due
-- hanya menahan/mengurangi stok untuk `type = 'sale'`. Barter yang selesai
-- tidak mengurangi stok listing maupun inventaris penawar, sehingga barang
-- yang sudah ditukar tetap tampil tersedia dan bisa dibarter ulang.
--
-- Logika stok saat selesai dipusatkan di apply_completed_stock(), dipanggil
-- dari dua jalur penyelesaian. Jumlah barang penawar dibaca dari
-- `agreements.terms -> buyerSide[].inventoryItemId` (diisi aplikasi sejak
-- perubahan ini); kesepakatan lama tanpa kunci itu dilewati.
--
-- Isi confirm_receipt, escrow_autorelease_due, dan sign_agreement sama
-- dengan definisi terakhirnya, kecuali blok stok. Tidak ada perubahan pada
-- logika escrow.
-- ============================================================================

create or replace function public.apply_completed_stock(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx public.transactions;
  v_terms jsonb;
  v_item jsonb;
begin
  select * into v_tx from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  -- BR-08: barang listing (sisi penjual) berkurang saat diterima, untuk
  -- jual-beli maupun barter. Yang ditahan sejak terkunci ikut dilepas.
  if v_tx.quantity is not null then
    update public.listings
       set quantity_reserved = greatest(0, quantity_reserved - v_tx.quantity),
           quantity_available = greatest(0, quantity_available - v_tx.quantity)
     where id = v_tx.listing_id;

    -- Item inventaris tertaut listing mengikuti sisa stok yang bisa ditawarkan.
    update public.inventory_items i
       set quantity = greatest(0, l.quantity_available - l.quantity_reserved)
      from public.listings l
     where l.id = v_tx.listing_id and i.linked_listing_id = l.id;
  end if;

  -- Barter: barang penawar (sisi pembeli) keluar dari inventarisnya sesuai
  -- jumlah pada kesepakatan terkunci, bukan penawaran awal.
  if v_tx.type = 'barter' then
    select a.terms into v_terms
      from public.agreements a
     where a.id = v_tx.current_agreement_id;

    for v_item in
      select value from jsonb_array_elements(coalesce(v_terms -> 'buyerSide', '[]'::jsonb))
    loop
      if v_item ? 'inventoryItemId' then
        update public.inventory_items
           set quantity = greatest(0, quantity - (v_item ->> 'quantity')::numeric)
         where id = (v_item ->> 'inventoryItemId')::uuid
           and owner_id = v_tx.buyer_id;
      end if;
    end loop;
  end if;
end;
$$;

comment on function public.apply_completed_stock(uuid) is
  'BR-08: mengurangi stok listing (jual-beli & barter), menyamakan inventaris tertaut, dan mengurangi inventaris penawar barter. Hanya dipanggil confirm_receipt() dan escrow_autorelease_due().';

revoke all on function public.apply_completed_stock(uuid) from public, anon, authenticated;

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
  -- Berlaku untuk jual-beli DAN barter: `quantity` barter adalah jumlah
  -- barang listing yang diminta (sisi penjual).
  if v_tx.quantity is not null then
    update public.listings
       set quantity_reserved = quantity_reserved + v_tx.quantity
     where id = v_tx.listing_id;
    update public.inventory_items i
       set quantity = greatest(0, l.quantity_available - l.quantity_reserved)
      from public.listings l
     where l.id = v_tx.listing_id and i.linked_listing_id = l.id;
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
     set status = (case when v_needs_payment then 'awaiting_payment' else 'preparing' end)::public.transaction_status,
         escrow_state = (case when v_needs_payment then 'awaiting_payment' else 'none' end)::public.escrow_state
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
  perform public.apply_completed_stock(v_tx.id);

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

    perform public.apply_completed_stock(v_tx.id);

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
