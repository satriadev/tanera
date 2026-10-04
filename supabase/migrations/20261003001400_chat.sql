-- ============================================================================
-- Ruang negosiasi dan pesannya.
--
-- Memenuhi DEAL-01, DEAL-02.
--
-- Satu pasang pengguna + satu listing = satu ruang. Unique index di bawah
-- yang menjaminnya, bukan kesepakatan di sisi aplikasi.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,

  supplier_id uuid not null references public.profiles (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,

  -- Terisi setelah negosiasi menghasilkan transaksi.
  transaction_id uuid references public.transactions (id) on delete set null,

  last_message_at timestamptz,
  supplier_last_read_at timestamptz,
  buyer_last_read_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chat_threads_no_self check (supplier_id <> buyer_id),

  -- DEAL-01: satu ruang per pasangan pengguna per listing.
  unique (listing_id, buyer_id)
);

comment on table public.chat_threads is
  'Ruang negosiasi tertutup, terikat satu produk. Unique (listing_id, buyer_id) menjamin satu ruang per pasangan.';

create index chat_threads_supplier_idx
  on public.chat_threads (supplier_id, last_message_at desc nulls last);
create index chat_threads_buyer_idx
  on public.chat_threads (buyer_id, last_message_at desc nulls last);
create index chat_threads_transaction_idx on public.chat_threads (transaction_id);

create trigger chat_threads_set_updated_at
  before update on public.chat_threads
  for each row execute function public.set_updated_at();

-- --- Pembantu RLS ------------------------------------------------------------

create or replace function public.is_thread_party(
  p_thread_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.chat_threads th
     where th.id = p_thread_id
       and p_user_id in (th.supplier_id, th.buyer_id)
  );
$$;

-- --- chat_messages -----------------------------------------------------------

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads (id) on delete cascade,

  -- NULL berarti pesan sistem (mis. "Penawaran barter dikirim").
  sender_id uuid references public.profiles (id) on delete set null,
  kind public.chat_message_kind not null default 'text',

  body text,
  attachment_path text,
  -- Kartu kesepakatan tertanam di aliran pesan.
  agreement_id uuid references public.agreements (id) on delete set null,

  created_at timestamptz not null default now(),

  -- Setiap jenis pesan punya isi wajibnya sendiri.
  constraint chat_messages_payload_matches_kind
    check (
      case kind
        when 'text' then body is not null and char_length(trim(body)) > 0
        when 'image' then attachment_path is not null
        when 'system' then body is not null
        when 'agreement' then agreement_id is not null
      end
    ),
  constraint chat_messages_system_has_no_sender
    check (kind <> 'system' or sender_id is null)
);

create index chat_messages_thread_idx
  on public.chat_messages (thread_id, created_at desc);

-- --- last_message_at selalu akurat ------------------------------------------

create or replace function public.chat_messages_touch_thread()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.chat_threads
     set last_message_at = new.created_at
   where id = new.thread_id;
  return new;
end;
$$;

create trigger chat_messages_touch_thread
  after insert on public.chat_messages
  for each row execute function public.chat_messages_touch_thread();

-- --- RLS ---------------------------------------------------------------------

alter table public.chat_threads enable row level security;

create policy "chat_threads_select_party"
  on public.chat_threads for select
  to authenticated
  using (auth.uid() in (supplier_id, buyer_id));

-- Ruang dibuka pembeli saat ia menekan Beli / Ajukan Barter / Tanya Supplier.
create policy "chat_threads_insert_buyer"
  on public.chat_threads for insert
  to authenticated
  with check (buyer_id = auth.uid() and supplier_id <> auth.uid());

-- Dipakai untuk memperbarui penanda sudah-dibaca.
create policy "chat_threads_update_party"
  on public.chat_threads for update
  to authenticated
  using (auth.uid() in (supplier_id, buyer_id))
  with check (auth.uid() in (supplier_id, buyer_id));

alter table public.chat_messages enable row level security;

create policy "chat_messages_select_party"
  on public.chat_messages for select
  to authenticated
  using (public.is_thread_party(thread_id));

create policy "chat_messages_insert_party"
  on public.chat_messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and kind <> 'system'
    and public.is_thread_party(thread_id)
  );

-- Pesan tidak dapat diedit atau dihapus: riwayat negosiasi adalah bukti saat
-- sengketa. Tidak ada kebijakan UPDATE/DELETE.

-- --- Realtime ----------------------------------------------------------------

-- RLS tetap berlaku pada langganan Realtime, jadi menambahkan tabel ke
-- publikasi tidak membocorkan apa pun.
--
-- Dibungkus DO karena publikasi `supabase_realtime` hanya ada di Supabase.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
    alter publication supabase_realtime add table public.chat_threads;
    alter publication supabase_realtime add table public.transactions;
  else
    raise notice 'Publikasi supabase_realtime tidak ada; langganan real-time dilewati.';
  end if;
end;
$$;
