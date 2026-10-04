-- ============================================================================
-- Perbaikan hold_escrow: transaksi berbayar macet di `paid_in_escrow`.
--
-- hold_escrow langsung menjadikan pengantaran `preparing`, padahal transaksi
-- tetap `paid_in_escrow`. Tombol `Mulai Proses` (satu-satunya pemicu sah
-- paid_in_escrow → preparing) jadi tidak pernah muncul, dan advance_delivery
-- berikutnya mencoba paid_in_escrow → in_transit/arrived yang ditolak
-- `transaction_transition_allowed` — diam-diam dilewati. Akibatnya status
-- transaksi tidak pernah `arrived`, sehingga konfirmasi penerimaan dan
-- pelepasan otomatis 72 jam tidak pernah terjadi untuk transaksi berbayar.
--
-- Isi fungsi sama dengan 20261004001500, kecuali UPDATE deliveries dihapus.
-- Tidak ada perubahan pada ledger.
-- ============================================================================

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
    (case when v_tx.type = 'barter' then 'balance_hold' else 'hold' end)::public.ledger_entry_kind,
    v_payment.amount,
    format('Dana ditahan dari pembayaran %s', v_payment.provider_order_id),
    p_payment_id
  );

  update public.transactions
     set escrow_state = 'held',
         status = 'paid_in_escrow'
   where id = p_transaction_id;

  -- Pengantaran sengaja TETAP `awaiting_confirmation`: penjual menekan
  -- `Mulai Proses` (paid_in_escrow → preparing, SPEC.md §9.1), yang juga
  -- memicu Saran Logistik AI.

  perform public.assert_escrow_balanced(p_transaction_id);

  perform public.create_notification(
    v_tx.supplier_id, 'payment_received',
    'Pembayaran diterima dan ditahan Tanera',
    '/transaksi/' || p_transaction_id
  );
end;
$$;
