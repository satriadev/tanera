-- ============================================================================
-- Perbaikan hold_escrow dan release_escrow: CASE ke kolom enum.
--
-- `case when v_tx.type = 'barter' then 'balance_hold' else 'hold' end` bertipe
-- `text`; INSERT ke `escrow_ledger.kind` (enum `ledger_entry_kind`) gagal
-- dengan 42804. Akibatnya:
--   - pembayaran sukses tidak pernah tercatat `held` (hold_escrow), dan
--   - konfirmasi penerimaan maupun cron 72 jam tidak pernah melepas dana
--     (release_escrow, dipanggil confirm_receipt dan escrow-autorelease).
--
-- Isi fungsi sama persis dengan 20261003002000_functions.sql, kecuali
-- ekspresi CASE kini di-cast ke `ledger_entry_kind`. Tidak ada perubahan
-- logika escrow.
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
    (case when v_tx.type = 'barter' then 'balance_release' else 'release' end)::public.ledger_entry_kind,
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
