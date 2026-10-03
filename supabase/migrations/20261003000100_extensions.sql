-- ============================================================================
-- Ekstensi Postgres yang dibutuhkan Tanera.
--
-- Supabase menempatkan ekstensi di skema `extensions` dan menyetel
-- search_path database menjadi `"$user", public, extensions`, sehingga tipe
-- seperti `geography` tetap dapat ditulis tanpa prefiks skema.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- gen_random_uuid(), pgp_sym_encrypt/decrypt, crypt(), gen_random_bytes()
create extension if not exists "pgcrypto" with schema extensions;

-- geography(Point,4326), ST_DWithin, ST_Distance — kueri katalog berbasis radius
create extension if not exists "postgis" with schema extensions;

-- Pencarian nama barang yang toleran salah tulis ("cabe" vs "cabai")
create extension if not exists "pg_trgm" with schema extensions;

-- Penyimpanan kunci enkripsi lokasi presisi.
--
-- Dibungkus DO karena skema `vault` hanya ada di Supabase. Pada Postgres
-- biasa, migrasi tetap lanjut; `location_encryption_key()` lalu memakai
-- cadangan lewat setting sesi `app.location_encryption_key`.
do $$
begin
  create extension if not exists "supabase_vault" with schema vault;
exception
  when others then
    raise notice
      'Ekstensi supabase_vault tidak tersedia; kunci enkripsi lokasi akan dibaca dari setting sesi. Lihat DATABASE.md.';
end;
$$;
