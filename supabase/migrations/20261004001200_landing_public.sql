-- ============================================================================
-- Data publik untuk halaman landing — `Panen terkini` dan `Sebaran`.
--
-- Menggantikan isi contoh di `lib/content/sampleListings.ts` dan
-- `coverageAreas` (CLAUDE.md: angka statistik harus dari database).
--
-- Keduanya SECURITY INVOKER: RLS `listings_select_active_anon` yang menyaring
-- status, jadi pengunjung anonim tidak pernah melihat draft atau listing yang
-- dijeda. `barter_reference_value` tidak ada di kolom hasil (BR-09), dan
-- koordinat yang keluar adalah rata-rata titik yang sudah ter-snap grid
-- (SPEC.md §9.9) — tidak ada titik presisi.
-- ============================================================================

-- --- Panen terkini -----------------------------------------------------------

create or replace function public.latest_public_listings(p_limit integer default 6)
returns table (
  id uuid,
  title text,
  category_name text,
  unit public.listing_unit,
  quantity_available numeric,
  trade_mode public.trade_mode,
  price_per_unit bigint,
  area_label text,
  image_path text,
  supplier_name text,
  supplier_trust_score smallint
)
language sql
stable
set search_path = public, pg_temp
as $$
  select
    l.id,
    l.title,
    c.name,
    l.unit,
    l.quantity_available - l.quantity_reserved,
    l.trade_mode,
    case when l.trade_mode = 'barter' then null else l.price_per_unit end,
    l.area_label,
    (
      select li.storage_path
        from public.listing_images li
       where li.listing_id = l.id
       order by li.sort_order
       limit 1
    ),
    p.full_name,
    p.trust_score
  from public.listings l
  join public.categories c on c.id = l.category_id
  join public.profiles p on p.id = l.supplier_id
  where l.status = 'active'
    and l.quantity_available > l.quantity_reserved
  order by l.created_at desc
  limit least(greatest(p_limit, 1), 12);
$$;

comment on function public.latest_public_listings is
  'Listing aktif terbaru untuk landing. Tanpa jarak (pengunjung tidak punya titik), tanpa barter_reference_value (BR-09).';

-- --- Sebaran -----------------------------------------------------------------

create or replace function public.coverage_areas(p_limit integer default 8)
returns table (
  area_label text,
  approx_lat double precision,
  approx_lng double precision,
  listing_count integer
)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  select
    l.area_label,
    avg(st_y(l.approx_point::geometry)),
    avg(st_x(l.approx_point::geometry)),
    count(*)::integer
  from public.listings l
  where l.status = 'active'
    and l.approx_point is not null
    and l.area_label is not null
    and l.quantity_available > l.quantity_reserved
  group by l.area_label
  order by count(*) desc, l.area_label
  limit least(greatest(p_limit, 1), 20);
$$;

comment on function public.coverage_areas is
  'Jumlah listing aktif per label area + titik tengah dari koordinat ter-snap. Untuk peta sebaran landing.';

grant execute on function public.latest_public_listings(integer) to anon, authenticated;
grant execute on function public.coverage_areas(integer) to anon, authenticated;
