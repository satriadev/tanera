-- ============================================================================
-- Transaksi — entitas pusat yang menghubungkan kesepakatan, escrow,
-- pengantaran, dan barter.
--
-- Mesin statusnya ada di SPEC.md §9.1. Tabel transisi di bawah adalah
-- satu-satunya sumber kebenarannya; trigger menolak apa pun di luar daftar.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.transactions (
  id uuid primary key default gen_random_uuid(),

  type public.transaction_type not null,
  status public.transaction_status not null default 'negotiating',

  listing_id uuid not null references public.listings (id) on delete restrict,
  supplier_id uuid not null references public.profiles (id) on delete restrict,
  buyer_id uuid not null references public.profiles (id) on delete restrict,

  -- Untuk `sale`. Dibekukan saat kesepakatan locked (BR-06).
  quantity numeric(10, 2),
  unit_price bigint,
  -- Nominal jual-beli, atau nominal uang penyeimbang pada barter.
  total_amount bigint not null default 0,
  service_fee bigint not null default 0,

  escrow_state public.escrow_state not null default 'none',
  current_agreement_id uuid,

  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text,

  completed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- BR-03: tidak dapat bertransaksi dengan diri sendiri.
  constraint transactions_no_self check (supplier_id <> buyer_id),

  constraint transactions_amounts_non_negative
    check (total_amount >= 0 and service_fee >= 0),
  constraint transactions_quantity_positive
    check (quantity is null or quantity > 0),

  -- Pembatalan selalu tercatat siapa dan mengapa (BR-10).
  constraint transactions_cancel_requires_actor
    check (status <> 'cancelled' or cancelled_by is not null)
);

comment on table public.transactions is
  'Satu baris per kesepakatan jual-beli atau barter. escrow_state adalah turunan escrow_ledger, bukan sumber kebenaran.';
comment on column public.transactions.unit_price is
  'Harga satuan yang dibekukan saat kesepakatan locked. Tidak berubah meski listing diubah (BR-06).';
comment on column public.transactions.total_amount is
  'Nominal yang masuk escrow: total jual-beli, atau uang penyeimbang pada barter.';

create index transactions_buyer_idx
  on public.transactions (buyer_id, status, created_at desc);
create index transactions_supplier_idx
  on public.transactions (supplier_id, status, created_at desc);
create index transactions_listing_idx on public.transactions (listing_id);
create index transactions_escrow_idx
  on public.transactions (escrow_state)
  where escrow_state = 'held';

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- --- Pembantu RLS ------------------------------------------------------------

create or replace function public.is_transaction_party(
  p_transaction_id uuid,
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
      from public.transactions t
     where t.id = p_transaction_id
       and p_user_id in (t.supplier_id, t.buyer_id)
  );
$$;

comment on function public.is_transaction_party is
  'SECURITY DEFINER agar kebijakan RLS tabel anak tidak memicu RLS transactions secara rekursif.';

-- --- transaction_events (hanya-tambah) --------------------------------------

create table public.transaction_events (
  id bigserial primary key,
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  from_status public.transaction_status,
  to_status public.transaction_status not null,
  -- NULL berarti sistem (cron atau trigger), bukan pengguna.
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

comment on table public.transaction_events is
  'Jejak audit setiap perubahan status. Hanya-tambah — dijaga trigger, bukan hanya RLS.';

create index transaction_events_transaction_idx
  on public.transaction_events (transaction_id, created_at);

create trigger transaction_events_append_only
  before update or delete on public.transaction_events
  for each row execute function public.forbid_update_delete();

-- --- Transisi status yang sah ------------------------------------------------

-- Daftar ini adalah terjemahan langsung dari tabel di SPEC.md §9.1.
-- Mengubahnya tanpa memperbarui SPEC (dan sebaliknya) membuat dokumen dan
-- kode berbeda — itu dilarang.
create or replace function public.transaction_transition_allowed(
  p_from public.transaction_status,
  p_to public.transaction_status
)
returns boolean
language sql
immutable
as $$
  select (p_from, p_to) in (
    -- negosiasi → kesepakatan
    ('negotiating',        'agreement_pending'),
    ('negotiating',        'cancelled'),

    -- kesepakatan; revisi membuat versi baru tanpa mengubah status
    ('agreement_pending',  'agreement_pending'),
    ('agreement_pending',  'agreement_signed'),
    ('agreement_pending',  'cancelled'),

    -- setelah dua tanda tangan
    ('agreement_signed',   'awaiting_payment'),
    ('agreement_signed',   'preparing'),
    ('agreement_signed',   'cancelled'),

    -- pembayaran
    ('awaiting_payment',   'paid_in_escrow'),
    ('awaiting_payment',   'cancelled'),

    -- pengantaran
    ('paid_in_escrow',     'preparing'),
    ('preparing',          'in_transit'),
    ('preparing',          'arrived'),
    ('in_transit',         'arrived'),
    ('arrived',            'received'),

    -- penyelesaian
    ('received',           'completed')
  );
$$;

-- Catatan lingkup: tidak ada transisi ke `disputed` atau `refunded` karena
-- modul sengketa belum dikerjakan. Akibatnya, begitu dana ditahan, satu-satunya
-- jalan keluar adalah pelepasan ke penjual — lewat konfirmasi pembeli atau
-- pelepasan otomatis 72 jam. Risiko ini dicatat di SPEC.md §3.

comment on function public.transaction_transition_allowed is
  'Tabel transisi status transaksi. Terjemahan langsung dari SPEC.md §9.1.';

create or replace function public.enforce_transaction_transition()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if not public.transaction_transition_allowed(old.status, new.status) then
    raise exception
      'Transisi status transaksi tidak sah: % → %. Lihat SPEC.md §9.1.',
      old.status, new.status
      using errcode = 'restrict_violation';
  end if;

  -- Status akhir tidak punya jalan keluar. Diperiksa terpisah agar pesannya
  -- lebih jelas daripada "transisi tidak sah".
  if old.status in ('completed', 'cancelled') then
    raise exception 'Transaksi berstatus % sudah final dan tidak dapat diubah.', old.status
      using errcode = 'restrict_violation';
  end if;

  if new.status = 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  end if;

  return new;
end;
$$;

create trigger transactions_enforce_transition
  before update of status on public.transactions
  for each row execute function public.enforce_transaction_transition();

-- Catatan: trigger di atas hanya memvalidasi UPDATE. INSERT tidak dibatasi,
-- karena status awal bukan sebuah "transisi" — dan seed.sql perlu membuat
-- transaksi pada berbagai tahap untuk data contoh yang realistis.
-- Aturan sisi aplikasi tetap berlaku: Server Action SELALU membuat transaksi
-- dengan status 'negotiating'.

-- --- Pencatatan peristiwa otomatis -------------------------------------------

-- SECURITY DEFINER: trigger berjalan sebagai pemanggil, dan
-- `transaction_events` sengaja tidak punya kebijakan INSERT. Tanpa definer,
-- setiap perubahan status akan ditolak RLS.
create or replace function public.log_transaction_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.transaction_events (transaction_id, from_status, to_status, actor_id)
    values (new.id, null, new.status, new.buyer_id);
  elsif new.status is distinct from old.status then
    insert into public.transaction_events (transaction_id, from_status, to_status, actor_id, note)
    values (
      new.id,
      old.status,
      new.status,
      -- Pelaku diambil dari setting sesi yang di-set fungsi domain; NULL
      -- berarti perubahan dilakukan sistem.
      nullif(current_setting('app.actor_id', true), '')::uuid,
      new.cancel_reason
    );
  end if;

  return new;
end;
$$;

create trigger transactions_log_event
  after insert or update of status on public.transactions
  for each row execute function public.log_transaction_event();

-- --- RLS ---------------------------------------------------------------------

alter table public.transactions enable row level security;

create policy "transactions_select_party"
  on public.transactions for select
  to authenticated
  using (auth.uid() in (supplier_id, buyer_id));

-- Sengketa perlu dibaca admin.
-- Tidak ada kebijakan baca untuk peran admin: modul sengketa di luar lingkup
-- saat ini, jadi tidak ada peran yang berkepentingan membaca transaksi orang
-- lain. Tambahkan bersama modul sengketa, bukan sebelumnya.

-- Hanya pembeli yang memulai transaksi, dan hanya dengan email terverifikasi.
create policy "transactions_insert_buyer"
  on public.transactions for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and supplier_id <> auth.uid()
    and (auth.jwt() ->> 'email_verified')::boolean is true
  );

create policy "transactions_update_party"
  on public.transactions for update
  to authenticated
  using (auth.uid() in (supplier_id, buyer_id))
  with check (auth.uid() in (supplier_id, buyer_id));

alter table public.transaction_events enable row level security;

create policy "transaction_events_select_party"
  on public.transaction_events for select
  to authenticated
  using (public.is_transaction_party(transaction_id));

-- Tidak ada kebijakan INSERT: peristiwa hanya ditulis trigger (yang berjalan
-- dengan hak pemilik tabel dan tidak melewati RLS pemanggil).
