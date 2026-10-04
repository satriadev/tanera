-- ============================================================================
-- Bucket Storage dan kebijakannya.
--
-- Konvensi path: <bucket>/<user_id>/<nama-berkas>
-- Segmen pertama path SELALU uuid pemiliknya — itulah yang dipakai kebijakan
-- di bawah untuk menentukan hak tulis.
--
-- Batas unggahan, hanya JPEG/PNG/WebP:
--
--   avatar          1 MB   ditampilkan 32-64 px; 512 px terkompresi ≈ 80 KB
--   foto lainnya    2 MB   1600 px JPEG q0.8 ≈ 250-600 KB, puncaknya ~1,2 MB
--
-- Pertahanan sebenarnya adalah kompresi di klien ke sisi terpanjang 1600 px
-- (`IMAGE_MAX_DIMENSION_PX` di lib/config/constants.ts). Batas bucket di sini
-- adalah jaring terakhir: menangkap kekeliruan dan menutup penyalahgunaan,
-- tanpa menolak foto wajar dari kamera ponsel yang kompresinya kurang efisien.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars',           'avatars',           true,  1048576, array['image/jpeg','image/png','image/webp']),
  ('listing-images',    'listing-images',    true,  2097152, array['image/jpeg','image/png','image/webp']),
  ('forum-images',      'forum-images',      true,  2097152, array['image/jpeg','image/png','image/webp']),
  ('inventory-images',  'inventory-images',  false, 2097152, array['image/jpeg','image/png','image/webp']),
  ('plant-scans',       'plant-scans',       false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- --- Pembantu ----------------------------------------------------------------

-- Segmen pertama path harus sama dengan uuid pengguna.
create or replace function public.storage_owns_path(p_name text)
returns boolean
language sql
stable
as $$
  select auth.uid()::text = split_part(p_name, '/', 1);
$$;

-- --- Bucket publik: avatars, listing-images, forum-images -------------------

create policy "avatars_read_all"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars_write_own"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'avatars' and public.storage_owns_path(name))
  with check (bucket_id = 'avatars' and public.storage_owns_path(name));

create policy "listing_images_read_all"
  on storage.objects for select
  using (bucket_id = 'listing-images');

create policy "listing_images_write_own"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'listing-images' and public.storage_owns_path(name))
  with check (bucket_id = 'listing-images' and public.storage_owns_path(name));

-- Gambar forum dibaca pengguna terautentikasi saja: forum bukan halaman
-- publik yang dapat diindeks.
create policy "forum_images_read_authenticated"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'forum-images');

create policy "forum_images_write_own"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'forum-images' and public.storage_owns_path(name))
  with check (bucket_id = 'forum-images' and public.storage_owns_path(name));

-- --- Bucket privat -----------------------------------------------------------

-- Inventaris: hanya pemilik. Mitra barter melihat foto lewat URL bertanda
-- tangan berdurasi pendek yang dibuat di server, bukan lewat kebijakan ini.
create policy "inventory_images_own"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'inventory-images' and public.storage_owns_path(name))
  with check (bucket_id = 'inventory-images' and public.storage_owns_path(name));

-- D5: foto diagnosis tidak pernah dapat diakses publik. Foto pekarangan
-- seseorang beserta masalah yang dialaminya adalah data pribadi.
create policy "plant_scans_own"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'plant-scans' and public.storage_owns_path(name))
  with check (bucket_id = 'plant-scans' and public.storage_owns_path(name));


