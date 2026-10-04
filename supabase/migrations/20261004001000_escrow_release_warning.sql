-- ============================================================================
-- Peringatan sebelum pelepasan dana otomatis — DEAL-08, SPEC.md §9.3.
--
-- "Peringatan dikirim ke buyer pada jam ke-48 agar tidak terasa diam-diam."
-- Penerima yang belum menekan `Konfirmasi Penerimaan` diberi tahu sekali,
-- setelah `p_warn_hours` dan sebelum `p_release_hours`. Penanda di tabel
-- tersendiri (bukan di `notifications`, yang dapat dihapus pengguna) menjamin
-- satu peringatan per transaksi walau cron berjalan berkali-kali.
--
-- Hanya service role (`app/api/cron/escrow-autorelease`).
-- ============================================================================

create table public.escrow_release_warnings (
  transaction_id uuid primary key references public.transactions (id) on delete cascade,
  warned_at timestamptz not null default now()
);

alter table public.escrow_release_warnings enable row level security;
-- Tanpa kebijakan: hanya fungsi di bawah dan service role.

create or replace function public.escrow_autorelease_warnings(
  p_warn_hours integer default 48,
  p_release_hours integer default 72
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx record;
  v_receiver uuid;
  v_count integer := 0;
begin
  for v_tx in
    select t.id, t.supplier_id, t.buyer_id, arrived.at as arrived_at
      from public.transactions t
      cross join lateral (
        select max(e.created_at) as at
          from public.delivery_events e
          join public.deliveries d on d.id = e.delivery_id
         where d.transaction_id = t.id and e.status = 'arrived' and e.kind = 'status'
      ) arrived
     where t.status = 'arrived'
       and t.escrow_state = 'held'
       and arrived.at < now() - make_interval(hours => p_warn_hours)
       and arrived.at > now() - make_interval(hours => p_release_hours)
       and not exists (
         select 1 from public.escrow_release_warnings w where w.transaction_id = t.id
       )
  loop
    insert into public.escrow_release_warnings (transaction_id) values (v_tx.id)
    on conflict do nothing;
    if not found then
      continue;
    end if;

    -- Yang diperingatkan: setiap penerima yang arah pengantarannya sudah
    -- `arrived` tetapi belum dikonfirmasi.
    for v_receiver in
      select case when d.direction = 'supplier_to_buyer' then v_tx.buyer_id else v_tx.supplier_id end
        from public.deliveries d
       where d.transaction_id = v_tx.id and d.status = 'arrived'
    loop
      perform public.create_notification(
        v_receiver,
        'transaction_action',
        'Konfirmasi penerimaan sebelum dana diteruskan otomatis',
        '/transaksi/' || v_tx.id || '/pengantaran',
        format(
          'Dana diteruskan otomatis %s jam setelah barang tiba. Bila ada masalah, bahas dengan mitra lewat obrolan sebelum %s.',
          p_release_hours,
          to_char((v_tx.arrived_at + make_interval(hours => p_release_hours)) at time zone 'Asia/Jakarta', 'DD/MM HH24:MI "WIB"')
        )
      );
    end loop;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.escrow_autorelease_warnings(integer, integer)
  from public, anon, authenticated;
grant execute on function public.escrow_autorelease_warnings(integer, integer) to service_role;
grant all on public.escrow_release_warnings to service_role;
