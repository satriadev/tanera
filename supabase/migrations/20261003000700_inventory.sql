-- ============================================================================
-- Inventaris pribadi — sumber barang untuk penawaran barter (MKT-10).
--
-- Berbeda dari listing: inventaris tidak selalu dipublikasikan. Satu barang
-- bisa ada di keduanya; `linked_listing_id` menautkannya.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,

  name text not null,
  category_id uuid not null references public.categories (id),
  unit public.listing_unit not null,
  quantity numeric(10, 2) not null default 0,

  -- Dasar perhitungan Fair-Trade Arbiter. Wajib ada.
  reference_value_per_unit bigint not null,

  image_path text,
  note text,

  -- Terisi bila barang ini juga dipublikasikan sebagai listing barter.
  linked_listing_id uuid references public.listings (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint inventory_name_length check (char_length(name) between 2 and 80),
  constraint inventory_quantity_non_negative check (quantity >= 0),
  constraint inventory_reference_positive check (reference_value_per_unit > 0)
);

comment on table public.inventory_items is
  'Barang milik pengguna yang dapat ditawarkan dalam barter. RLS hanya pemilik — mitra barter melihat isinya lewat barter_offer_items.';

create index inventory_owner_idx on public.inventory_items (owner_id);
create index inventory_category_idx on public.inventory_items (category_id);
create unique index inventory_linked_listing_idx
  on public.inventory_items (linked_listing_id)
  where linked_listing_id is not null;

create trigger inventory_set_updated_at
  before update on public.inventory_items
  for each row execute function public.set_updated_at();

-- --- RLS ---------------------------------------------------------------------

alter table public.inventory_items enable row level security;

-- Hanya pemilik, untuk semua operasi. Isi penawaran barter terlihat mitra
-- lewat `barter_offer_items` yang menyimpan salinannya — bukan lewat tabel ini.
create policy "inventory_all_own"
  on public.inventory_items for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
