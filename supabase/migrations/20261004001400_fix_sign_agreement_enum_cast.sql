-- ============================================================================
-- Perbaikan sign_agreement: CASE ke kolom enum.
--
-- `case when … then 'awaiting_payment' else 'preparing' end` bertipe `text`,
-- dan Postgres tidak meng-cast `text` ke enum secara otomatis pada UPDATE.
-- Akibatnya tanda tangan kedua (yang mengunci kesepakatan) selalu gagal
-- dengan 42804 dan transaksi tidak pernah keluar dari `agreement_pending`.
--
-- Isi fungsi sama persis dengan 20261004000500_trade_flow.sql, kecuali dua
-- ekspresi CASE kini di-cast ke `transaction_status` dan `escrow_state`.
-- ============================================================================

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
