-- ============================================================================
-- confirm_receipt: penjual tidak lagi diminta memberi ulasan (BR-11).
--
-- Notifikasi `Transaksi selesai — beri ulasan` dikirim ke penjual DAN
-- pembeli, padahal hanya pembeli yang dapat mengulas; penjual diarahkan ke
-- halaman yang menolaknya. Penjual kini menerima `Transaksi selesai` dengan
-- tautan ke detail transaksi.
--
-- Isi fungsi sama dengan 20261004001700_barter_stock_br08.sql, kecuali
-- notifikasi penjual. Tidak ada perubahan logika escrow maupun stok.
-- ============================================================================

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

  -- BR-11: hanya pembeli yang mengulas — penjual tidak diarahkan ke ulasan.
  perform public.create_notification(
    v_tx.supplier_id, 'transaction_action', 'Transaksi selesai',
    '/transaksi/' || p_transaction_id
  );
  perform public.create_notification(
    v_tx.buyer_id, 'transaction_action', 'Transaksi selesai — beri ulasan',
    '/transaksi/' || p_transaction_id || '/ulasan'
  );

  return 'completed'::public.transaction_status;
end;
$$;
