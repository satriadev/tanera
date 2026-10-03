-- ============================================================================
-- Kategori barang.
--
-- Ini DATA ACUAN, bukan data pengguna — karena itu isinya ada di migrasi,
-- bukan di seed.sql. Produksi butuh baris-baris ini untuk berfungsi;
-- seed.sql hanya untuk data contoh di pengembangan lokal.
--
-- `reference_price_per_unit` adalah jaring terakhir saat API harga pasar
-- gagal (SPEC.md §9.10) dan dasar perhitungan Fair-Trade Arbiter untuk
-- barang yang belum punya acuan pasar.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  parent_id uuid references public.categories (id) on delete set null,
  default_unit public.listing_unit not null,
  reference_price_per_unit bigint not null,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint categories_reference_price_positive
    check (reference_price_per_unit > 0)
);

comment on column public.categories.reference_price_per_unit is
  'Nilai acuan internal dalam rupiah utuh per default_unit. Dipakai bila price_references kosong.';

create index categories_parent_idx on public.categories (parent_id);
create index categories_sort_idx on public.categories (sort_order, name);

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy "categories_select_all"
  on public.categories for select
  using (true);

-- Tidak ada kebijakan tulis: kategori dikelola lewat migrasi.

-- --- Data acuan --------------------------------------------------------------

insert into public.categories (slug, name, default_unit, reference_price_per_unit, sort_order) values
  ('sayur-daun',     'Sayur daun',          'ikat',  4000,   10),
  ('sayur-buah',     'Sayur buah',          'kg',    16000,  20),
  ('cabai',          'Cabai',               'kg',    48000,  30),
  ('bumbu-dapur',    'Bumbu dapur',         'kg',    28000,  40),
  ('buah',           'Buah',                'kg',    22000,  50),
  ('umbi',           'Umbi & akar',         'kg',    14000,  60),
  ('telur',          'Telur',               'kg',    29000,  70),
  ('rempah-kering',  'Rempah kering',       'gram',  120,    80),
  ('tanaman-herbal', 'Tanaman herbal',      'pot',   15000,  90),
  ('bibit-benih',    'Bibit & benih',       'buah',  3000,   100),
  ('pupuk-media',    'Pupuk & media tanam', 'kg',    7000,   110),
  ('olahan-rumahan', 'Olahan rumahan',      'buah',  18000,  120);

-- Subkategori: hanya untuk kategori yang benar-benar perlu dipecah saat
-- memfilter katalog. Jangan menambah tingkat ketiga.
insert into public.categories (slug, name, parent_id, default_unit, reference_price_per_unit, sort_order)
select
  v.slug, v.name, p.id, v.unit::public.listing_unit, v.price, v.sort_order
from (
  values
    ('kangkung',     'Kangkung',      'sayur-daun', 'ikat', 3500,  11),
    ('bayam',        'Bayam',         'sayur-daun', 'ikat', 4000,  12),
    ('selada',       'Selada',        'sayur-daun', 'ikat', 7000,  13),
    ('pakcoy',       'Pakcoy',        'sayur-daun', 'ikat', 5500,  14),
    ('tomat',        'Tomat',         'sayur-buah', 'kg',   14000, 21),
    ('terong',       'Terong',        'sayur-buah', 'kg',   12000, 22),
    ('timun',        'Timun',         'sayur-buah', 'kg',   10000, 23),
    ('cabai-rawit',  'Cabai rawit',   'cabai',      'kg',   62000, 31),
    ('cabai-merah',  'Cabai merah',   'cabai',      'kg',   45000, 32),
    ('jahe',         'Jahe',          'bumbu-dapur','kg',   32000, 41),
    ('kunyit',       'Kunyit',        'bumbu-dapur','kg',   24000, 42),
    ('serai',        'Serai',         'bumbu-dapur','ikat', 5000,  43),
    ('pepaya',       'Pepaya',        'buah',       'kg',   12000, 51),
    ('pisang',       'Pisang',        'buah',       'kg',   18000, 52),
    ('jeruk-nipis',  'Jeruk nipis',   'buah',       'kg',   26000, 53),
    ('ubi-jalar',    'Ubi jalar',     'umbi',       'kg',   13000, 61),
    ('talas',        'Talas',         'umbi',       'kg',   15000, 62),
    ('telur-ayam',   'Telur ayam',    'telur',      'kg',   29000, 71),
    ('telur-bebek',  'Telur bebek',   'telur',      'kg',   38000, 72),
    ('mint',         'Mint',          'tanaman-herbal', 'pot', 18000, 91),
    ('kemangi',      'Kemangi',       'tanaman-herbal', 'ikat', 3000, 92)
) as v (slug, name, parent_slug, unit, price, sort_order)
join public.categories p on p.slug = v.parent_slug;
