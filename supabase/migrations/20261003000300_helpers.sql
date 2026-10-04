-- ============================================================================
-- Fungsi pembantu lintas tabel.
--
-- Berkas ini hanya memuat hal yang dibutuhkan tabel-tabel setelahnya:
-- trigger `updated_at`, penjaga tabel hanya-tambah, snap lokasi, dan
-- pembantu RLS. Fungsi domain (escrow, kesepakatan, dsb.) ada di migrasi
-- terakhir, setelah semua tabel terbentuk.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- --- updated_at --------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at is
  'Trigger: memelihara kolom updated_at. Dipasang di setiap tabel yang memilikinya.';

-- --- Tabel hanya-tambah ------------------------------------------------------

-- Dipakai `escrow_ledger`, `transaction_events`, `trust_score_events`, dan
-- `agreement_signatures`.
--
-- RLS saja tidak cukup: peran `postgres` dan `service_role` di Supabase
-- memiliki BYPASSRLS, jadi kebijakan RLS tidak akan menghentikan mereka.
-- Trigger ini menghentikan SEMUA peran, tanpa kecuali — itulah yang dimaksud
-- "hanya-tambah" di SPEC.md §9.3.
create or replace function public.forbid_update_delete()
returns trigger
language plpgsql
as $$
begin
  raise exception
    'Tabel %.% bersifat hanya-tambah. Operasi % ditolak.',
    tg_table_schema, tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;

comment on function public.forbid_update_delete is
  'Trigger: menolak UPDATE dan DELETE pada tabel hanya-tambah, termasuk untuk service_role.';

-- --- Privasi lokasi ----------------------------------------------------------

-- Versi SQL dari `snapToGrid` di lib/geo.ts. Keduanya harus menghasilkan
-- titik yang sama; bila salah satu diubah, ubah keduanya.
--
-- Ukuran sel pada sumbu bujur menyusut mengikuti lintang, sehingga lebar sel
-- dalam meter tetap seragam di seluruh wilayah Indonesia.
create or replace function public.snap_point_to_grid(
  p_point geography,
  p_meters integer default 300
)
returns geography
language plpgsql
immutable
set search_path = public, extensions, pg_temp
as $$
declare
  v_lat double precision := st_y(p_point::geometry);
  v_lng double precision := st_x(p_point::geometry);
  v_lat_step double precision := (p_meters::double precision / 6371000.0) * 180.0 / pi();
  v_cos_lat double precision;
  v_lng_step double precision;
begin
  -- Mendekati kutub, cos(lat) menuju nol dan langkah bujur meledak. Tidak
  -- relevan untuk Indonesia, tetapi dibatasi agar data aneh tidak
  -- menghasilkan nilai tak hingga.
  v_cos_lat := greatest(abs(cos(radians(v_lat))), 0.01);
  v_lng_step := v_lat_step / v_cos_lat;

  return st_setsrid(
    st_makepoint(
      (floor(v_lng / v_lng_step) + 0.5) * v_lng_step,
      (floor(v_lat / v_lat_step) + 0.5) * v_lat_step
    ),
    4326
  )::geography;
end;
$$;

comment on function public.snap_point_to_grid is
  'Menggeser titik ke pusat sel grid (default 300 m). Hasilnya aman dibaca publik — lihat SPEC.md §9.9.';

-- --- Kunci enkripsi lokasi ---------------------------------------------------

-- Kunci diambil dari Supabase Vault. Untuk Postgres tanpa Vault (atau skrip
-- pemeliharaan), tersedia cadangan lewat setting sesi
-- `app.location_encryption_key`.
--
-- Fungsi ini sengaja melempar error yang jelas bila kunci tidak ada, bukan
-- mengembalikan NULL — menyimpan lokasi presisi tanpa enkripsi adalah
-- kegagalan, bukan kondisi yang boleh dilewati diam-diam.
create or replace function public.location_encryption_key()
returns text
language plpgsql
stable
security definer
set search_path = public, vault, pg_temp
as $$
declare
  v_key text;
begin
  begin
    select decrypted_secret
      into v_key
      from vault.decrypted_secrets
     where name = 'location_encryption_key'
     limit 1;
  exception
    when undefined_table or insufficient_privilege then
      v_key := null;
  end;

  if v_key is null then
    v_key := nullif(current_setting('app.location_encryption_key', true), '');
  end if;

  if v_key is null then
    raise exception
      'Kunci enkripsi lokasi belum tersedia. Buat secret "location_encryption_key" di Supabase Vault. Lihat DATABASE.md.'
      using errcode = 'config_file_error';
  end if;

  return v_key;
end;
$$;

revoke all on function public.location_encryption_key() from public, anon, authenticated;

-- --- Catatan tentang pembantu RLS -------------------------------------------
--
-- Pembantu seperti `current_app_role()` dan `is_transaction_party()` TIDAK
-- ada di berkas ini. Fungsi `language sql` divalidasi Postgres saat dibuat,
-- jadi fungsi yang merujuk sebuah tabel harus dibuat setelah tabel itu ada.
-- Masing-masing dibuat di migrasi tabelnya:
--
--   current_app_role, has_app_role  → 20261003000400_profiles.sql
--   is_transaction_party            → 20261003000900_transactions.sql
--   is_agreement_party              → 20261003001000_agreements.sql
--   is_thread_party                 → 20261003001400_chat.sql
