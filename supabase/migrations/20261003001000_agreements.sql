-- ============================================================================
-- Dokumen kesepakatan digital dan tanda tangannya.
--
-- Memenuhi DEAL-03 … DEAL-06, dan menegakkan BR-01 (dua tanda tangan) serta
-- BR-06 (harga dibekukan). Mesin statusnya di SPEC.md §9.2.
--
-- Invarian yang dipaksakan di berkas ini:
--   A1 maksimum satu kesepakatan `locked` per transaksi
--   A3 isi kesepakatan `locked` tidak pernah berubah
--   A5 satu pengguna tidak dapat menandatangani dua kali
--   A7 `terms` berisi SALINAN nilai, bukan referensi ke listing
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.agreements (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,

  version integer not null default 1,
  state public.agreement_state not null default 'pending_signatures',

  -- Salinan seluruh detail yang disepakati. Bentuknya berbeda antara `sale`
  -- dan `barter` — lihat SPEC.md §8.2.
  terms jsonb not null,

  delivery_method public.delivery_method not null,
  scheduled_at timestamptz,
  note text,

  created_by uuid not null references public.profiles (id) on delete restrict,
  locked_at timestamptz,
  superseded_by uuid references public.agreements (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint agreements_version_positive check (version >= 1),
  -- A2: locked_at terisi jika dan hanya jika state = 'locked'.
  constraint agreements_locked_consistency
    check ((state = 'locked') = (locked_at is not null)),

  unique (transaction_id, version)
);

comment on table public.agreements is
  'Dokumen kesepakatan. Revisi membuat versi baru; baris locked tidak pernah diedit (A3).';
comment on column public.agreements.terms is
  'Salinan nilai yang disepakati, bukan referensi ke listing. Inilah yang membekukan harga (BR-06).';

-- A1: hanya satu kesepakatan `locked` per transaksi.
create unique index agreements_one_locked_per_transaction
  on public.agreements (transaction_id)
  where state = 'locked';

create index agreements_transaction_idx
  on public.agreements (transaction_id, version desc);

create trigger agreements_set_updated_at
  before update on public.agreements
  for each row execute function public.set_updated_at();

-- Melengkapi tautan dua arah: transactions.current_agreement_id.
alter table public.transactions
  add constraint transactions_current_agreement_fk
  foreign key (current_agreement_id)
  references public.agreements (id)
  on delete set null;

-- --- A3: isi kesepakatan terkunci tidak pernah berubah ----------------------

create or replace function public.agreements_protect_locked()
returns trigger
language plpgsql
as $$
begin
  if old.state = 'locked' then
    -- Satu-satunya perubahan yang diizinkan: menandai bahwa ia digantikan
    -- versi lain. Isinya tetap utuh untuk audit.
    if new.terms is distinct from old.terms
       or new.delivery_method is distinct from old.delivery_method
       or new.scheduled_at is distinct from old.scheduled_at
       or new.version is distinct from old.version
       or new.locked_at is distinct from old.locked_at
    then
      raise exception
        'Kesepakatan yang sudah disetujui kedua pihak tidak dapat diubah. Buat versi baru lewat revise_agreement().'
        using errcode = 'restrict_violation';
    end if;
  end if;

  return new;
end;
$$;

create trigger agreements_protect_locked
  before update on public.agreements
  for each row execute function public.agreements_protect_locked();

-- --- agreement_signatures (hanya-tambah) ------------------------------------

create table public.agreement_signatures (
  agreement_id uuid not null references public.agreements (id) on delete cascade,
  signer_id uuid not null references public.profiles (id) on delete cascade,
  signed_at timestamptz not null default now(),
  -- Hash, bukan IP mentah (DEAL-06).
  ip_hash text,
  primary key (agreement_id, signer_id)
);

comment on table public.agreement_signatures is
  'Tanda tangan digital. Hanya-tambah: membatalkan tanda tangan dilakukan dengan membuat versi kesepakatan baru, bukan menghapus baris.';

create index agreement_signatures_signer_idx on public.agreement_signatures (signer_id);

-- A5 dijamin PK gabungan. UPDATE/DELETE ditolak sepenuhnya, kecuali oleh
-- revise_agreement() yang menyatakan diri lewat setting sesi.
create or replace function public.agreement_signatures_append_only()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.allow_signature_reset', true) = 'on' then
    return coalesce(new, old);
  end if;

  raise exception
    'Tanda tangan tidak dapat diubah atau dihapus. Untuk mengubah isi kesepakatan, pakai revise_agreement().'
    using errcode = 'restrict_violation';
end;
$$;

create trigger agreement_signatures_append_only
  before update or delete on public.agreement_signatures
  for each row execute function public.agreement_signatures_append_only();

-- --- Pembantu RLS ------------------------------------------------------------

create or replace function public.is_agreement_party(
  p_agreement_id uuid,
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
      from public.agreements a
      join public.transactions t on t.id = a.transaction_id
     where a.id = p_agreement_id
       and p_user_id in (t.supplier_id, t.buyer_id)
  );
$$;

-- --- RLS ---------------------------------------------------------------------

alter table public.agreements enable row level security;

create policy "agreements_select_party"
  on public.agreements for select
  to authenticated
  using (public.is_transaction_party(transaction_id));

create policy "agreements_insert_party"
  on public.agreements for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.is_transaction_party(transaction_id)
  );

create policy "agreements_update_party"
  on public.agreements for update
  to authenticated
  using (public.is_transaction_party(transaction_id))
  with check (public.is_transaction_party(transaction_id));

alter table public.agreement_signatures enable row level security;

create policy "agreement_signatures_select_party"
  on public.agreement_signatures for select
  to authenticated
  using (public.is_agreement_party(agreement_id));

-- Pengguna hanya dapat menandatangani untuk dirinya sendiri, dan hanya bila
-- ia pihak dalam transaksi (A6). Penyisipan normal tetap lewat
-- sign_agreement(), yang juga memajukan status transaksi.
create policy "agreement_signatures_insert_self"
  on public.agreement_signatures for insert
  to authenticated
  with check (
    signer_id = auth.uid()
    and public.is_agreement_party(agreement_id)
  );
