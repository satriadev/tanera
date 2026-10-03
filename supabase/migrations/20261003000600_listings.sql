-- ============================================================================
-- Listing panen dan fotonya.
--
-- Memenuhi MKT-01, MKT-02, MKT-14 (SPEC.md §2.2).
--
-- Dua constraint terpenting di berkas ini:
--   · harga wajib ada bila barang bisa dijual
--   · nilai acuan barter wajib ada bila barang bisa dibarter (BR-09)
-- Keduanya dipaksakan di database, bukan hanya di form.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.profiles (id) on delete cascade,

  title text not null,
  description text,
  category_id uuid not null references public.categories (id),

  unit public.listing_unit not null,
  quantity_available numeric(10, 2) not null default 0,
  -- Ditahan sejak kesepakatan locked, dilepas saat transaksi selesai atau
  -- dibatalkan (BR-08).
  quantity_reserved numeric(10, 2) not null default 0,

  trade_mode public.trade_mode not null,
  price_per_unit bigint,
  -- TIDAK pernah dikirim ke klien publik (BR-09). Dikecualikan di
  -- nearby_listings() dan di mapper aplikasi.
  barter_reference_value bigint,

  harvest_date date,
  status public.listing_status not null default 'draft',

  -- Disalin dari profil supplier oleh trigger; sudah ter-snap grid.
  approx_point geography (Point, 4326),
  area_label text,

  view_count integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint listings_title_length
    check (char_length(title) between 3 and 80),
  constraint listings_description_length
    check (description is null or char_length(description) <= 2000),

  -- MKT-02
  constraint listings_price_required_for_sale
    check (trade_mode = 'barter' or (price_per_unit is not null and price_per_unit > 0)),
  constraint listings_reference_required_for_barter
    check (trade_mode = 'sell' or (barter_reference_value is not null and barter_reference_value > 0)),

  constraint listings_quantity_non_negative
    check (quantity_available >= 0 and quantity_reserved >= 0),
  constraint listings_reserved_within_available
    check (quantity_reserved <= quantity_available),

  -- Listing aktif harus punya lokasi, kalau tidak ia tak bisa muncul di
  -- katalog berbasis radius.
  constraint listings_active_requires_point
    check (status <> 'active' or approx_point is not null)
);

comment on table public.listings is
  'Etalase panen. quantity_available dikurangi saat transaksi received, bukan saat kesepakatan ditandatangani (BR-08).';
comment on column public.listings.barter_reference_value is
  'Nilai acuan internal untuk perhitungan Fair-Trade Arbiter. JANGAN dikirim ke klien publik (BR-09).';
comment on column public.listings.quantity_reserved is
  'Bagian dari quantity_available yang sudah terikat kesepakatan locked dan tidak boleh dijual lagi.';

-- --- Indeks ------------------------------------------------------------------

-- Indeks GiST partial: kueri katalog selalu menyaring status = 'active',
-- jadi indeks hanya perlu memuat baris itu.
create index listings_approx_point_gist
  on public.listings using gist (approx_point)
  where status = 'active';

create index listings_supplier_status_idx on public.listings (supplier_id, status);
create index listings_category_status_idx on public.listings (category_id, status);
create index listings_trade_mode_idx on public.listings (trade_mode) where status = 'active';
create index listings_created_at_idx on public.listings (created_at desc) where status = 'active';

-- Pencarian nama barang yang toleran salah tulis.
create index listings_title_trgm_idx on public.listings using gin (title gin_trgm_ops);

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- --- Lokasi listing diturunkan dari profil supplier -------------------------

create or replace function public.listings_copy_approx_point()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.approx_point is null then
    select p.approx_point, p.area_label
      into new.approx_point, new.area_label
      from public.profiles p
     where p.id = new.supplier_id;
  end if;
  return new;
end;
$$;

comment on function public.listings_copy_approx_point is
  'Trigger: listing mewarisi titik ter-snap dan label area dari profil supplier. Supplier tidak memasukkan koordinat sendiri.';

create trigger listings_copy_approx_point
  before insert on public.listings
  for each row execute function public.listings_copy_approx_point();

-- --- Status sold_out otomatis ------------------------------------------------

create or replace function public.listings_sync_sold_out()
returns trigger
language plpgsql
as $$
begin
  -- MKT-14: habis → sold_out; terisi lagi → kembali aktif.
  if new.quantity_available <= 0 and new.status = 'active' then
    new.status := 'sold_out';
  elsif new.quantity_available > 0 and new.status = 'sold_out' then
    new.status := 'active';
  end if;
  return new;
end;
$$;

create trigger listings_sync_sold_out
  before update of quantity_available on public.listings
  for each row execute function public.listings_sync_sold_out();

-- --- RLS: listings -----------------------------------------------------------

alter table public.listings enable row level security;

-- Pengguna terautentikasi melihat listing aktif milik siapa pun, dan SEMUA
-- status milik dirinya sendiri (untuk halaman /panen).
create policy "listings_select_active_or_own"
  on public.listings for select
  to authenticated
  using (status = 'active' or supplier_id = auth.uid());

-- Pengunjung anonim hanya melihat listing aktif — dipakai profil publik.
create policy "listings_select_active_anon"
  on public.listings for select
  to anon
  using (status = 'active');

-- AUTH-02: membuat listing butuh email terverifikasi.
create policy "listings_insert_own_verified"
  on public.listings for insert
  to authenticated
  with check (
    supplier_id = auth.uid()
    and (auth.jwt() ->> 'email_verified')::boolean is true
  );

create policy "listings_update_own"
  on public.listings for update
  to authenticated
  using (supplier_id = auth.uid())
  with check (supplier_id = auth.uid());

create policy "listings_delete_own"
  on public.listings for delete
  to authenticated
  using (supplier_id = auth.uid());

-- --- listing_images ----------------------------------------------------------

create table public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null,
  sort_order smallint not null default 0,
  -- Hasil MKT-15 (opsional, non-blokir). Saran, bukan deskripsi final.
  ai_quality_note text,
  created_at timestamptz not null default now()
);

create index listing_images_listing_idx on public.listing_images (listing_id, sort_order);

-- MKT-01: maksimum 5 foto per listing.
--
-- SECURITY DEFINER agar hitungannya tidak difilter RLS — jumlah yang
-- terfilter akan membuat batas ini bisa dilewati.
create or replace function public.listing_images_enforce_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  select count(*) into v_count
    from public.listing_images
   where listing_id = new.listing_id;

  if v_count >= 5 then
    raise exception 'Maksimum lima foto per listing.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger listing_images_enforce_limit
  before insert on public.listing_images
  for each row execute function public.listing_images_enforce_limit();

alter table public.listing_images enable row level security;

create policy "listing_images_select_visible"
  on public.listing_images for select
  using (
    exists (
      select 1 from public.listings l
       where l.id = listing_id
         and (l.status = 'active' or l.supplier_id = auth.uid())
    )
  );

create policy "listing_images_write_own"
  on public.listing_images for all
  to authenticated
  using (
    exists (
      select 1 from public.listings l
       where l.id = listing_id and l.supplier_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.listings l
       where l.id = listing_id and l.supplier_id = auth.uid()
    )
  );
