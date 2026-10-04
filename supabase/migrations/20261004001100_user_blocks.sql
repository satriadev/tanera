-- ============================================================================
-- Blokir pengguna — AUTH-10.
--
-- "Blokir pengguna lain (tidak bisa chat / ajukan barter)." Blokir berlaku
-- dua arah: bila A memblokir B, keduanya tidak dapat membuka ruang obrolan,
-- memulai transaksi (beli maupun barter), atau mengirim pesan satu sama lain.
--
-- Pengecualian yang disengaja: transaksi yang sudah melewati kesepakatan
-- terkunci (`agreement_signed` … `received`) tetap dapat berkomunikasi di
-- ruangnya. Memutus obrolan di tengah pengantaran atau saat dana ditahan
-- hanya membuat transaksi macet; pembatalan tetap lewat alur biasa.
-- Pesan sistem (`sender_id` NULL) tidak pernah diblokir.
--
-- Penegakan lewat trigger, bukan hanya di aplikasi, sehingga fungsi
-- `open_thread`, `start_purchase`, dan `submit_barter_offer` ikut tertahan.
-- SQLSTATE `TB403` dipetakan aplikasi ke `USER_BLOCKED`.
-- ============================================================================

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

comment on table public.user_blocks is
  'AUTH-10: blokir dua arah untuk obrolan dan transaksi baru. Hanya pemblokir yang melihat barisnya.';

create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;

create policy "user_blocks_select_own"
  on public.user_blocks for select
  to authenticated
  using (blocker_id = auth.uid());

create policy "user_blocks_insert_own"
  on public.user_blocks for insert
  to authenticated
  with check (blocker_id = auth.uid());

create policy "user_blocks_delete_own"
  on public.user_blocks for delete
  to authenticated
  using (blocker_id = auth.uid());

grant select, insert, delete on public.user_blocks to authenticated;
grant all on public.user_blocks to service_role;

-- Dua arah. Security definer: pihak yang diblokir tidak dapat membaca baris
-- pemblokir lewat RLS, tetapi tetap harus tertahan.
create or replace function public.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_blocks
     where (blocker_id = p_a and blocked_id = p_b)
        or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

revoke all on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated, service_role;

-- --- Ruang obrolan & transaksi baru ------------------------------------------

create or replace function public.reject_blocked_pair()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if public.is_blocked_between(new.supplier_id, new.buyer_id) then
    raise exception 'Anda tidak dapat berinteraksi dengan pengguna ini.'
      using errcode = 'TB403';
  end if;
  return new;
end;
$$;

create trigger chat_threads_reject_blocked
  before insert on public.chat_threads
  for each row execute function public.reject_blocked_pair();

create trigger transactions_reject_blocked
  before insert on public.transactions
  for each row execute function public.reject_blocked_pair();

-- Ruang lama dipakai ulang untuk transaksi baru (`transaction_id` diganti).
create trigger chat_threads_reject_blocked_reuse
  before update of transaction_id on public.chat_threads
  for each row
  when (new.transaction_id is distinct from old.transaction_id)
  execute function public.reject_blocked_pair();

-- --- Pesan ---------------------------------------------------------------------

create or replace function public.chat_messages_reject_blocked()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_thread public.chat_threads;
  v_status public.transaction_status;
begin
  if new.sender_id is null then
    return new;
  end if;

  select * into v_thread from public.chat_threads where id = new.thread_id;
  if not found or not public.is_blocked_between(v_thread.supplier_id, v_thread.buyer_id) then
    return new;
  end if;

  select t.status into v_status from public.transactions t where t.id = v_thread.transaction_id;
  if v_status in ('agreement_signed', 'awaiting_payment', 'paid_in_escrow',
                  'preparing', 'in_transit', 'arrived', 'received') then
    return new;
  end if;

  raise exception 'Anda tidak dapat mengirim pesan kepada pengguna ini.'
    using errcode = 'TB403';
end;
$$;

create trigger chat_messages_reject_blocked
  before insert on public.chat_messages
  for each row execute function public.chat_messages_reject_blocked();
