-- ============================================================================
-- Akun uji untuk pengembangan di project Supabase ter hosting.
--
-- BUKAN bagian dari jalur `npm run db:reset`. Berkas ini sengaja tidak
-- terdaftar di supabase/config.toml sebagai seed, supaya tidak ikut
-- ter-reset dan tidak pernah ikut ter-push ke project lain.
--
-- CARA MEMAKAI
--
--   1. Daftar DUA akun lebih dulu lewat UI (/auth/daftar). Pastikan
--      "Confirm email" sudah dimatikan di Authentication → Sign In /
--      Providers, kalau tidak pendaftaran tidak akan pernah selesai.
--   2. Ganti kedua email di bagian KONFIGURASI di bawah.
--   3. Buka Supabase Dashboard → SQL Editor → New query.
--   4. Tempel seluruh berkas ini, lalu Run.
--
-- Aman diulang: profil memakai UPDATE, listing dan inventaris memakai
-- `where not exists`. Menjalankannya dua kali tidak menggandakan data.
--
-- YANG SENGAJA TIDAK DISENTUH
--
--   transactions, agreements, escrow_ledger, deliveries
--
-- Mengisi tabel-tabel itu dengan tangan menghasilkan transaksi yang tidak
-- pernah melewati tahap yang wajar, dan escrow adalah bagian paling halus
-- di Tanera (BR-01, BR-02). Transaksi harus lahir dari alur UI. Kalau
-- perlu data transaksi untuk menguji, jalankan supabase/seed.sql di stack
-- lokal — bukan di sini.
--
-- Catatan yang sama berlaku untuk user_private_locations: koordinat presisi
-- hanya boleh masuk lewat set_private_location() supaya terenkripsi. Skrip
-- ini hanya mengisi approx_point yang sudah ter-snap ke grid 300 m, karena
-- itulah yang dibaca publik dan yang dipakai katalog.
-- ============================================================================

begin;


-- ───────────────────────────────────────────────────────────────────────────
-- KONFIGURASI — ganti kedua email ini
--
--   warga@example.test
--   moderator@example.test
-- ───────────────────────────────────────────────────────────────────────────


-- ───────────────────────────────────────────────────────────────────────────
-- Pemeriksaan awal: berhenti dengan pesan yang jelas, bukan dengan error
-- constraint yang sulit ditelusuri.
-- ───────────────────────────────────────────────────────────────────────────

do $$
declare
  v_warga uuid;
  v_mod   uuid;
  v_kurang text;
begin
  select id into v_warga from auth.users where email = 'warga@example.test';
  select id into v_mod   from auth.users where email = 'moderator@example.test';

  v_kurang :=
    case when v_warga is null then 'warga@example.test' else '' end
    || case when v_mod is null then 'moderator@example.test' else '' end;

  if v_kurang <> '' then
    raise exception
      'Akun belum terdaftar: %. Daftar dulu lewat UI (/auth/daftar), lalu jalankan ulang skrip ini.',
      v_kurang;
  end if;
end $$;


-- ───────────────────────────────────────────────────────────────────────────
-- 1. Profil
--
-- approx_point ditulis langsung, bukan lewat set_private_location(),
-- karena fungsi itu membaca auth.uid() dan hanya bisa dipanggil dengan
-- sesi pengguna. Titik publik inilah yang dipakai katalog, dan trigger
-- profiles_snap_approx_point akan mem-snap-nya ke grid 300 m.
--
-- onboarded_at bisa diisi karena tiga kolom wajibnya sudah terisi —
-- tanpa itu, penjaga requireOnboardedPage() akan menahan pengguna.
-- ───────────────────────────────────────────────────────────────────────────

update public.profiles
   set username        = 'warga_uji',
       full_name       = 'Warga Uji',
       bio             = 'Akun uji untuk pengembangan. Kebun kecil di Cisadap.',
       area_label      = 'Cisadap, Bandung',
       approx_point    = st_setsrid(st_makepoint(107.6100, -6.8900), 4326)::geography,
       search_radius_m = 10000,
       onboarded_at    = now(),
       updated_at      = now()
 where id = (select id from auth.users where email = 'warga@example.test');

update public.profiles
   set username        = 'moderator_uji',
       full_name       = 'Moderator Uji',
       bio             = 'Akun moderator uji untuk memeriksa peran moderasi.',
       area_label      = 'Dago, Bandung',
       approx_point    = st_setsrid(st_makepoint(107.6150, -6.8850), 4326)::geography,
       search_radius_m = 25000,
       onboarded_at    = now(),
       updated_at      = now()
 where id = (select id from auth.users where email = 'moderator@example.test');


-- ───────────────────────────────────────────────────────────────────────────
-- 2. Promosi moderator
--
-- profiles.role ditolak trigger pada UPDATE biasa, jadi gerbang
-- app.allow_role_write dibuka di dalam blok yang sama — pola dari
-- DATABASE.md §1.5. set_config(.., true) bersifat lokal-transaksi,
-- jadi gerbangnya menutup sendiri begitu blok ini selesai.
-- ───────────────────────────────────────────────────────────────────────────

do $$
begin
  perform set_config('app.allow_role_write', 'on', true);

  update public.profiles
     set role = 'moderator'
   where id = (select id from auth.users where email = 'moderator@example.test');
end $$;


-- ───────────────────────────────────────────────────────────────────────────
-- 3. Listing
--
-- approx_point listing disalin dari profil supplier oleh trigger
-- listings_copy_approx_point — jadi profil harus terisi lebih dulu, dan
-- listing berstatus `active` wajib punya approx_point (constraint
-- listings_active_requires_point).
--
-- Ketiga mode sengaja diuji: `sell`, `barter`, `both`. Kuantitas tidak
-- nol, karena trigger listings_sync_sold_out memindahkan status ke
-- `sold_out` begitu quantity_available mencapai 0.
-- ───────────────────────────────────────────────────────────────────────────

insert into public.listings (
  supplier_id, title, description, category_id, unit,
  quantity_available, trade_mode, price_per_unit, barter_reference_value,
  harvest_date, status
)
select
  p.id,
  v.title,
  v.description,
  c.id,
  v.unit::public.listing_unit,
  v.quantity_available,
  v.trade_mode::public.trade_mode,
  v.price_per_unit,
  v.barter_reference_value,
  current_date - v.harvest_lag,
  'active'
from (values
  ('warga@example.test',
   'Cabai rawit merah panen pertama',
   'Panen pagi, masih segar. Dipetik langsung dari kebun.',
   'cabai-rawit', 'kg', 12.00, 'sell',  18000, null,   0),
  ('warga@example.test',
   'Tomat cherry untuk keranjang',
   'Tomat kecil manis, siap dimasak atau dimakan langsung sebagai camilan.',
   'tomat', 'kg', 8.00, 'both', 22000, 20000, 1),
  ('moderator@example.test',
   'Bayam segar untuk tumis',
   'Bayam dipanen sore, sudah dicuci. Sebaiknya dipakai dalam dua hari.',
   'bayam', 'ikat', 20.00, 'barter', null, 3000, 0),
  ('moderator@example.test',
   'Kunyit untuk bumbu',
   'Rimpang kunyit besar, cocok untuk bumbu kuning.',
   'kunyit', 'kg', 4.00, 'sell', 35000, null, 3)
) as v(owner_email, title, description, category_slug, unit, quantity_available,
       trade_mode, price_per_unit, barter_reference_value, harvest_lag)
join auth.users u on u.email = v.owner_email
join public.profiles p on p.id = u.id
join public.categories c on c.slug = v.category_slug
where not exists (
  select 1 from public.listings l where l.supplier_id = p.id and l.title = v.title
);


-- ───────────────────────────────────────────────────────────────────────────
-- 4. Inventaris
--
-- reference_value_per_unit wajib ada di semua baris — itulah dasar
-- perhitungan Fair-Trade Arbiter saat barter. Nilai di sini placeholder
-- yang masuk akal untuk menguji alur barter, bukan data harga sebenarnya.
-- ───────────────────────────────────────────────────────────────────────────

insert into public.inventory_items (
  owner_id, name, category_id, unit, quantity, reference_value_per_unit, note
)
select
  p.id,
  v.name,
  c.id,
  v.unit::public.listing_unit,
  v.quantity,
  v.reference_value_per_unit,
  v.note
from (values
  ('warga@example.test',     'Tomat cherry', 'tomat',      'kg',    8.00, 20000, 'Panen minggu ini.'),
  ('warga@example.test',     'Kemangi',      'kemangi',   'ikat', 15.00,  1500, 'Untuk tumis.'),
  ('warga@example.test',     'Telur ayam',   'telur-ayam','butir',30.00,  2500, 'Dari kandang tetangga.'),
  ('moderator@example.test', 'Bayam segar',  'bayam',     'ikat', 20.00,  3000, 'Segar, dipanen sore.'),
  ('moderator@example.test', 'Kunyit',       'kunyit',    'kg',    4.00, 35000, 'Untuk bumbu kuning.')
) as v(owner_email, name, category_slug, unit, quantity, reference_value_per_unit, note)
join auth.users u on u.email = v.owner_email
join public.profiles p on p.id = u.id
join public.categories c on c.slug = v.category_slug
where not exists (
  select 1 from public.inventory_items i where i.owner_id = p.id and i.name = v.name
);


-- ───────────────────────────────────────────────────────────────────────────
-- 5. Trust score
--
-- Skor adalah kolom turunan — recompute_trust_score() satu-satunya jalan
-- yang sah, menulisnya langsung ditolak trigger. Dua akun ini belum punya
-- transaksi, jadi angkanya tetap minimal; fungsinya dipanggil agar
-- alurnya teruji.
-- ───────────────────────────────────────────────────────────────────────────

select public.recompute_trust_score(id)
  from public.profiles
 where id in (
   select id from auth.users
    where email in ('warga@example.test', 'moderator@example.test')
 );

commit;


-- ───────────────────────────────────────────────────────────────────────────
-- Ringkasan — harusnya dua baris, tanpa nilai kosong
-- ───────────────────────────────────────────────────────────────────────────

select
  p.username,
  p.full_name,
  p.role,
  p.onboarded_at is not null as onboarded,
  p.area_label,
  round(p.trust_score) as trust_score,
  (select count(*) from public.listings l where l.supplier_id = p.id) as listing,
  (select count(*) from public.inventory_items i where i.owner_id = p.id) as inventaris,
  p.approx_point is not null as ada_lokasi
from public.profiles p
where p.id in (
  select id from auth.users
   where email in ('warga@example.test', 'moderator@example.test')
)
order by p.username;
