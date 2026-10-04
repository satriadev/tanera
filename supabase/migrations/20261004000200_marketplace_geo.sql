-- ============================================================================
-- Katalog berbasis lokasi: titik pusat pengguna dan koordinat penanda peta.
--
-- Memperbaiki dua hal pada MKT-03/MKT-04:
--
--   1. Aplikasi tidak dapat membaca titik pengguna: PostgREST mengembalikan
--      kolom `geography` sebagai hex WKB, bukan GeoJSON. `my_search_origin()`
--      mengembalikan lat/lng yang sudah jadi angka.
--   2. `nearby_listings` tidak mengembalikan koordinat, sehingga semua
--      penanda peta jatuh di satu titik. Versi baru menambah `approx_lat`,
--      `approx_lng`, dan `total_count` (untuk paginasi).
--
-- Privasi (SPEC.md §9.9): keduanya hanya memakai `approx_point`, yang sudah
-- di-snap grid ±300 m oleh trigger. Titik presisi tidak disentuh.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS, lihat DATABASE.md §1.3

-- --- Titik pusat katalog -----------------------------------------------------

-- SECURITY INVOKER: hanya membaca baris profil pemanggil sendiri.
create or replace function public.my_search_origin()
returns table (lat double precision, lng double precision, radius_m integer)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  select
    st_y(p.approx_point::geometry),
    st_x(p.approx_point::geometry),
    p.search_radius_m
  from public.profiles p
  where p.id = auth.uid()
    and p.approx_point is not null;
$$;

comment on function public.my_search_origin is
  'Titik publik (ter-snap ±300 m) dan radius jelajah pengguna yang sedang masuk. Kosong bila belum onboarding.';

-- --- nearby_listings dengan koordinat ---------------------------------------

-- Tipe hasil berubah, jadi versi lama dihapus — bukan ditimpa.
drop function public.nearby_listings(
  double precision, double precision, integer, public.trade_mode, uuid, text,
  bigint, bigint, text, integer, integer
);

-- SECURITY INVOKER (bawaan): RLS `listings` yang menyaring status, sehingga
-- tidak ada kemungkinan fungsi ini membocorkan listing draft atau dijeda.
--
-- `barter_reference_value` SENGAJA tidak ada di daftar kolom hasil (BR-09).
create or replace function public.nearby_listings(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer default 5000,
  p_trade_mode public.trade_mode default null,
  p_category_id uuid default null,
  p_query text default null,
  p_min_price bigint default null,
  p_max_price bigint default null,
  p_sort text default 'nearest',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  title text,
  category_id uuid,
  category_name text,
  unit public.listing_unit,
  quantity_available numeric,
  trade_mode public.trade_mode,
  price_per_unit bigint,
  harvest_date date,
  area_label text,
  distance_m integer,
  image_path text,
  supplier_id uuid,
  supplier_username text,
  supplier_name text,
  supplier_trust_score smallint,
  created_at timestamptz,
  approx_lat double precision,
  approx_lng double precision,
  total_count bigint
)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  with origin as (
    select st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography as point
  )
  select
    l.id,
    l.title,
    l.category_id,
    c.name,
    l.unit,
    l.quantity_available - l.quantity_reserved,
    l.trade_mode,
    -- Listing `Hanya Barter` tidak menampilkan harga ke publik (BR-09).
    case when l.trade_mode = 'barter' then null else l.price_per_unit end,
    l.harvest_date,
    l.area_label,
    st_distance(l.approx_point, o.point)::integer,
    (
      select li.storage_path
        from public.listing_images li
       where li.listing_id = l.id
       order by li.sort_order
       limit 1
    ),
    p.id,
    p.username,
    p.full_name,
    p.trust_score,
    l.created_at,
    -- Sudah di-snap grid oleh trigger listing; aman untuk penanda peta.
    st_y(l.approx_point::geometry),
    st_x(l.approx_point::geometry),
    count(*) over ()
  from public.listings l
  cross join origin o
  join public.categories c on c.id = l.category_id
  join public.profiles p on p.id = l.supplier_id
  where l.status = 'active'
    and l.approx_point is not null
    and st_dwithin(l.approx_point, o.point, least(p_radius_m, 25000))
    and l.quantity_available > l.quantity_reserved
    -- `both` memenuhi filter `sell` maupun `barter`.
    and (
      p_trade_mode is null
      or l.trade_mode = p_trade_mode
      or l.trade_mode = 'both'
    )
    and (
      p_category_id is null
      or l.category_id = p_category_id
      or c.parent_id = p_category_id
    )
    and (p_query is null or l.title ilike '%' || p_query || '%')
    and (p_min_price is null or coalesce(l.price_per_unit, 0) >= p_min_price)
    and (p_max_price is null or coalesce(l.price_per_unit, 0) <= p_max_price)
  order by
    case when p_sort = 'cheapest' then l.price_per_unit end asc nulls last,
    case when p_sort = 'newest' then l.created_at end desc,
    case when p_sort = 'trust' then p.trust_score end desc,
    -- `nearest` adalah default, dan juga pemutus seri untuk pengurutan lain.
    st_distance(l.approx_point, o.point) asc
  limit least(p_limit, 50)
  offset greatest(p_offset, 0);
$$;

comment on function public.nearby_listings is
  'Katalog berbasis radius. Tidak pernah mengembalikan barter_reference_value (BR-09). Koordinat hasil sudah ter-snap. RLS listings tetap berlaku.';

-- --- Hak panggil -------------------------------------------------------------

grant execute on function
  public.my_search_origin(),
  public.nearby_listings(
    double precision, double precision, integer, public.trade_mode, uuid, text,
    bigint, bigint, text, integer, integer
  )
to authenticated;
