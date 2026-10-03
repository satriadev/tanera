-- ============================================================================
-- Pembayaran, buku besar escrow, dan sengketa.
--
-- Memenuhi DEAL-07 … DEAL-12 dan menegakkan BR-02.
--
-- BACA SPEC.md §5 (keputusan escrow) SEBELUM MENGUBAH APA PUN DI SINI.
-- Escrow adalah logika domain Tanera, bukan fitur payment gateway: dana
-- masuk ke akun platform, dan penahanan/pelepasannya dicatat di sini.
--
-- Konsekuensinya: `escrow_ledger` wajib hanya-tambah dan dapat diaudit.
-- Bila ada sengketa tentang ke mana dana pergi, tabel ini adalah jawabannya.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- --- payments ----------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,

  provider text not null default 'midtrans',
  -- Kunci idempotensi webhook (E5): satu order id, satu kali ditahan.
  provider_order_id text not null unique,
  provider_transaction_id text,

  amount bigint not null,
  status public.payment_status not null default 'pending',
  method text,

  paid_at timestamptz,
  -- Isi notifikasi terakhir, untuk rekonsiliasi saat webhook tidak sampai.
  raw_notification jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint payments_amount_positive check (amount > 0),
  constraint payments_paid_requires_time
    check (status <> 'paid' or paid_at is not null)
);

comment on column public.payments.provider_order_id is
  'Kunci idempotensi: mencegah webhook berulang menahan dana dua kali (invarian E5).';

create index payments_transaction_idx on public.payments (transaction_id);
create index payments_pending_idx
  on public.payments (created_at)
  where status = 'pending';

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

alter table public.payments enable row level security;

create policy "payments_select_party"
  on public.payments for select
  to authenticated
  using (public.is_transaction_party(transaction_id));

-- Tidak ada kebijakan tulis: pembayaran hanya dibuat dan diperbarui oleh
-- route handler pembayaran dan webhook, yang memakai service_role.

-- --- escrow_ledger (hanya-tambah, tanpa kecuali) ----------------------------

create table public.escrow_ledger (
  -- bigserial, bukan uuid: urutan kronologisnya harus terbaca langsung.
  id bigserial primary key,
  transaction_id uuid not null references public.transactions (id) on delete restrict,

  kind public.ledger_entry_kind not null,
  -- Selalu positif. Arah pergerakan dana ditentukan `kind`, bukan tanda.
  amount bigint not null,

  -- NULL berarti sistem (cron pelepasan otomatis atau webhook).
  actor_id uuid references public.profiles (id) on delete set null,
  reason text not null,
  payment_id uuid references public.payments (id) on delete set null,

  created_at timestamptz not null default now(),

  constraint escrow_ledger_amount_positive check (amount > 0),
  constraint escrow_ledger_reason_not_blank check (char_length(trim(reason)) > 0)
);

comment on table public.escrow_ledger is
  'Buku besar escrow. HANYA-TAMBAH untuk semua peran, termasuk service_role — dijaga trigger, bukan hanya RLS.';

create index escrow_ledger_transaction_idx
  on public.escrow_ledger (transaction_id, id);

-- E5: satu entri `hold` per pembayaran.
create unique index escrow_ledger_one_hold_per_payment
  on public.escrow_ledger (payment_id)
  where kind in ('hold', 'balance_hold') and payment_id is not null;

create trigger escrow_ledger_append_only
  before update or delete on public.escrow_ledger
  for each row execute function public.forbid_update_delete();

alter table public.escrow_ledger enable row level security;

create policy "escrow_ledger_select_party"
  on public.escrow_ledger for select
  to authenticated
  using (public.is_transaction_party(transaction_id));

-- Tidak ada kebijakan INSERT: entri hanya ditulis fungsi escrow
-- (SECURITY DEFINER) di migrasi 20261003002000.

-- --- Invarian buku besar -----------------------------------------------------

create or replace function public.escrow_balance(p_transaction_id uuid)
returns table (
  total_held bigint,
  total_released bigint,
  total_fee bigint,
  remaining bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with sums as (
    select
      coalesce(sum(amount) filter (where kind in ('hold', 'balance_hold')), 0) as held,
      coalesce(sum(amount) filter (where kind in ('release', 'balance_release')), 0) as released,
      coalesce(sum(amount) filter (where kind = 'fee'), 0) as fee
    from public.escrow_ledger
    where transaction_id = p_transaction_id
  )
  select held, released, fee, held - released - fee
  from sums;
$$;

comment on function public.escrow_balance is
  'Ringkasan buku besar satu transaksi. escrow_state pada transactions adalah turunan dari sini.';

-- Invarian E3: sum(release) + sum(fee) <= sum(hold).
--
-- Tanpa modul sengketa, tidak ada jenis entri `refund`, jadi formulanya lebih
-- sederhana daripada versi di SPEC.md §9.3. Bila modul sengketa ditambahkan,
-- tambahkan kembali sukunya di sini DAN di SPEC.
-- Dipanggil di akhir setiap fungsi escrow.
create or replace function public.assert_escrow_balanced(p_transaction_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_remaining bigint;
begin
  select remaining into v_remaining
    from public.escrow_balance(p_transaction_id);

  if v_remaining < 0 then
    raise exception
      'Buku besar escrow transaksi % tidak seimbang: pelepasan melebihi penahanan (sisa %).',
      p_transaction_id, v_remaining
      using errcode = 'check_violation';
  end if;
end;
$$;


