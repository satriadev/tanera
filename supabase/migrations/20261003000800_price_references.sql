-- ============================================================================
-- Cache harga pasar lokal (MKT-05).
--
-- Diisi cron `/api/cron/price-index-refresh` dari API penyedia. Bila semua
-- penyedia gagal, aplikasi jatuh ke `categories.reference_price_per_unit`
-- dan menandai angkanya sebagai nilai acuan internal (SPEC.md §9.10).
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.price_references (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,

  -- Kode wilayah penyedia (mis. kode kabupaten/kota).
  region_code text not null,
  source text not null,

  price_min bigint not null,
  price_max bigint not null,
  price_avg bigint not null,
  unit public.listing_unit not null,

  -- Waktu data berlaku menurut penyedia, bukan waktu kita mengambilnya.
  observed_at timestamptz not null,
  fetched_at timestamptz not null default now(),

  constraint price_references_range_sane
    check (price_min > 0 and price_max >= price_min and price_avg between price_min and price_max),

  unique (category_id, region_code, source, observed_at)
);

comment on column public.price_references.observed_at is
  'Waktu data berlaku menurut penyedia. Dipakai untuk label "data per <tanggal>" saat cache kedaluwarsa.';

create index price_references_lookup_idx
  on public.price_references (category_id, region_code, observed_at desc);

alter table public.price_references enable row level security;

create policy "price_references_select_authenticated"
  on public.price_references for select
  to authenticated
  using (true);

-- Tidak ada kebijakan tulis: hanya cron (service_role) yang mengisi tabel ini.

-- --- Rentang harga wajar -----------------------------------------------------

-- Satu titik masuk untuk panel estimasi harga di form listing dan detail
-- produk. Mengembalikan sumber apa adanya, sehingga UI bisa menandai data
-- yang sudah tua atau yang berasal dari nilai acuan internal.
create or replace function public.get_price_range(
  p_category_id uuid,
  p_region_code text default null
)
returns table (
  price_min bigint,
  price_max bigint,
  price_avg bigint,
  unit public.listing_unit,
  source text,
  observed_at timestamptz,
  is_internal_fallback boolean
)
language sql
stable
set search_path = public, pg_temp
as $$
  with market as (
    select
      pr.price_min,
      pr.price_max,
      pr.price_avg,
      pr.unit,
      pr.source,
      pr.observed_at,
      false as is_internal_fallback
    from public.price_references pr
    where pr.category_id = p_category_id
      and (p_region_code is null or pr.region_code = p_region_code)
    order by pr.observed_at desc
    limit 1
  ),
  internal as (
    select
      -- Rentang ±20% di sekitar nilai acuan: cukup untuk memandu supplier
      -- tanpa berpura-pura punya data pasar yang sebenarnya tidak ada.
      (c.reference_price_per_unit * 0.8)::bigint as price_min,
      (c.reference_price_per_unit * 1.2)::bigint as price_max,
      c.reference_price_per_unit as price_avg,
      c.default_unit as unit,
      'acuan_internal'::text as source,
      c.updated_at as observed_at,
      true as is_internal_fallback
    from public.categories c
    where c.id = p_category_id
  )
  select * from market
  union all
  select * from internal where not exists (select 1 from market);
$$;

comment on function public.get_price_range is
  'Rentang harga wajar untuk satu kategori. Jatuh ke nilai acuan internal bila cache pasar kosong; is_internal_fallback menandainya.';
