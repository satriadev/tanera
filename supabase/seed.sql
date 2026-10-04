-- ============================================================================
-- Data contoh untuk PENGEMBANGAN LOKAL.
--
-- Dijalankan otomatis oleh `npx supabase db reset`. JANGAN pernah dijalankan
-- terhadap project produksi.
--
-- Isi:
--   9 pengguna (8 warga + 1 moderator)
--   20 listing dengan ketiga tipe transaksi
--   15 barang inventaris
--   24 baris acuan harga pasar
--   7 transaksi pada tahap berbeda: negosiasi, menunggu tanda tangan,
--     dana ditahan, dalam perjalanan, dua selesai, dan barter berpenyeimbang
--   2 penawaran barter (satu seimbang, satu butuh uang penyeimbang)
--   5 pengantaran termasuk barter dua arah, dengan contoh saran logistik
--     bercuaca DAN contoh tanpa data cuaca (LOG-06)
--   5 ruang obrolan dengan 20 pesan
--   8 kiriman forum dengan 17 komentar (termasuk satu Jawaban AI) dan upvote
--   5 diagnosis Plant Doctor, termasuk satu berkeyakinan rendah
--   2 ulasan (hanya dari pembeli — BR-11), peristiwa Trust Score, notifikasi,
--     dan satu laporan moderasi
--
-- Tidak ada data sengketa: modul sengketa di luar lingkup pengembangan saat
-- ini, sehingga tidak ada transaksi `disputed` maupun pengembalian dana.
--
-- Semua pengguna adalah data contoh (email `@example.test`). Tidak ada nomor
-- telepon aktif, tidak ada angka statistik yang berpura-pura nyata.
--
-- Kata sandi semua pengguna: `tanera123`
--
-- Seed ini juga mengisi ulang data acuan yang biasanya ditanam migrasi
-- (kategori, lencana, feature flag) dan memulihkan profil pengguna auth yang
-- kehilangan barisnya. Tujuannya agar seed tetap jalan pada database yang
-- tabelnya pernah dikosongkan (`truncate`). Semuanya `on conflict do nothing`,
-- jadi tidak mengubah apa pun pada database hasil `db reset` biasa.
--
-- `villages` (82 ribu baris) TIDAK diisi di sini; terlalu besar untuk seed.
-- Pulihkan dari migrasi 20261004000600_villages.sql secara bertahap bila
-- tabelnya kosong.
-- ============================================================================

set search_path = public, extensions;  -- pgcrypto (gen_random_bytes, pgp_sym_encrypt) ada di `extensions`

-- Lokasi contoh berada di sekitar Tembalang, Semarang, agar kueri radius
-- menghasilkan jarak yang bervariasi tapi tetap dalam satu kota.

begin;

-- --- Kunci enkripsi lokasi untuk pengembangan -------------------------------
--
-- Dibuat acak setiap kali seed dijalankan. HANYA untuk lokal: data lokasi di
-- database pengembangan memang tidak perlu bertahan antar-reset.
do $$
declare
  v_has_vault boolean;
begin
  select exists (
    select 1 from pg_extension where extname = 'supabase_vault'
  ) into v_has_vault;

  if v_has_vault then
    if not exists (select 1 from vault.secrets where name = 'location_encryption_key') then
      perform vault.create_secret(
        encode(gen_random_bytes(32), 'hex'),
        'location_encryption_key',
        'Kunci enkripsi lokasi — dibuat oleh seed.sql, HANYA untuk pengembangan lokal.'
      );
    end if;
  else
    -- Cadangan: setting sesi. Cukup untuk menjalankan seed, tetapi hilang
    -- setelah sesi berakhir.
    perform set_config('app.location_encryption_key', encode(gen_random_bytes(32), 'hex'), false);
  end if;
end;
$$;

-- ============================================================================
-- 0. Data acuan dari migrasi
-- ============================================================================
--
-- Salinan data dari 20261003000400_profiles.sql (badges),
-- 20261003000500_categories.sql (categories), dan
-- 20261003001900_moderation.sql (feature_flags). Ubah sumbernya lewat migrasi
-- baru, lalu samakan salinan ini.

insert into public.badges (code, name, description, criteria, sort_order) values
  ('new_resident', 'Warga Baru',
   'Belum menyelesaikan transaksi pertama.',
   '{"max_completed_transactions": 0}'::jsonb, 10),
  ('trusted_neighbor', 'Tetangga Terpercaya',
   'Trust Score minimal 75 dengan sedikitnya 5 transaksi selesai.',
   '{"min_trust_score": 75, "min_completed_transactions": 5}'::jsonb, 20),
  ('community_pillar', 'Pilar Komunitas',
   'Trust Score minimal 88 dengan sedikitnya 20 transaksi selesai.',
   '{"min_trust_score": 88, "min_completed_transactions": 20}'::jsonb, 30),
  ('knowledge_keeper', 'Penjaga Ilmu',
   'Punya 15 jawaban forum yang dipilih sebagai jawaban terbaik.',
   '{"min_accepted_answers": 15}'::jsonb, 40),
  ('fair_barter_partner', 'Mitra Barter Adil',
   'Menyelesaikan 10 barter.',
   '{"min_completed_barters": 10}'::jsonb, 50)
on conflict (code) do nothing;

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
  ('olahan-rumahan', 'Olahan rumahan',      'buah',  18000,  120)
on conflict (slug) do nothing;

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
join public.categories p on p.slug = v.parent_slug
on conflict (slug) do nothing;

insert into public.feature_flags (key, enabled, note) values
  ('ai_plant_doctor',     true, 'Inti produk — dimatikan terakhir.'),
  ('ai_barter_arbiter',   true, 'Inti produk — dimatikan terakhir.'),
  ('ai_logistics_advice', true, 'Dimatikan pada 100% anggaran.'),
  ('ai_forum_assistant',  true, 'Dimatikan pada 100% anggaran.'),
  ('ai_listing_quality',  true, 'Prioritas P2 — dimatikan pertama.')
on conflict (key) do nothing;

-- ============================================================================
-- 1. Pengguna
-- ============================================================================

-- Dibuat langsung di auth.users karena Auth API tidak tersedia dari SQL.
-- Trigger handle_new_user() akan membuat baris profiles kosongnya.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  u.id,
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  u.email,
  crypt('tanera123', gen_salt('bf')),
  now() - interval '60 days',
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name),
  now() - interval '60 days',
  now() - interval '60 days',
  -- Kolom token harus string kosong, bukan NULL: Supabase Auth gagal
  -- membaca NULL di sini ("Database error querying schema") sehingga
  -- pengguna seed tidak bisa masuk.
  '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111101'::uuid, 'sri.contoh@example.test',   'Bu Sri'),
  ('11111111-1111-4111-8111-111111111102'::uuid, 'rizky.contoh@example.test', 'Rizky'),
  ('11111111-1111-4111-8111-111111111103'::uuid, 'dedi.contoh@example.test',  'Pak Dedi'),
  ('11111111-1111-4111-8111-111111111104'::uuid, 'maya.contoh@example.test',  'Maya'),
  ('11111111-1111-4111-8111-111111111105'::uuid, 'joko.contoh@example.test',  'Pak Joko'),
  ('11111111-1111-4111-8111-111111111106'::uuid, 'lina.contoh@example.test',  'Lina'),
  ('11111111-1111-4111-8111-111111111107'::uuid, 'bayu.contoh@example.test',  'Bayu'),
  ('11111111-1111-4111-8111-111111111108'::uuid, 'wati.contoh@example.test',  'Bu Wati'),
  ('11111111-1111-4111-8111-111111111109'::uuid, 'moderator@example.test',    'Moderator')
) as u (id, email, full_name)
on conflict (id) do nothing;

-- Identitas Supabase Auth, agar login email/password berfungsi.
insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, created_at, updated_at
)
select
  gen_random_uuid(),
  u.id,
  u.id::text,
  'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now() - interval '60 days',
  now() - interval '60 days'
from auth.users u
where u.email like '%@example.test'
on conflict do nothing;

-- Pulihkan profil pengguna auth yang barisnya hilang (mis. setelah `truncate`
-- tabel public). Meniru handle_new_user(); pengguna tersebut akan diminta
-- mengisi onboarding lagi karena username dan lokasinya ikut hilang.
insert into public.profiles (id, full_name, avatar_url)
select
  u.id,
  nullif(u.raw_user_meta_data ->> 'full_name', ''),
  nullif(u.raw_user_meta_data ->> 'avatar_url', '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

insert into public.user_badges (user_id, badge_code)
select p.id, 'new_resident'
from public.profiles p
where not exists (select 1 from public.user_badges b where b.user_id = p.id)
on conflict do nothing;

-- Lengkapi profil. Trigger handle_new_user sudah membuat barisnya.
--
-- Gerbang `app.allow_role_write` dibuka karena baris moderator mengubah
-- kolom `role`, yang ditolak trigger prevent_trust_score_tampering pada
-- pembaruan biasa. Lihat DATABASE.md §1.5.
select set_config('app.allow_role_write', 'on', true);

update public.profiles p
   set username = v.username,
       full_name = v.full_name,
       bio = v.bio,
       phone = v.phone,
       role = v.role::public.app_role,
       area_label = v.area_label,
       search_radius_m = v.radius,
       created_at = now() - interval '60 days'
       -- `onboarded_at` BELUM diisi di sini: constraint
       -- profiles_onboarded_requires_data menuntut approx_point sudah ada,
       -- dan titiknya baru ditulis setelah lokasi presisi dimasukkan.
  from (values
    ('11111111-1111-4111-8111-111111111101'::uuid, 'busri',     'Bu Sri',
     'Menanam cabai dan kangkung di 12 pot di gang depan rumah.', '0800-0000-0001', 'member', 'Tembalang, Semarang', 5000),
    ('11111111-1111-4111-8111-111111111102'::uuid, 'rizky',     'Rizky',
     'Pekerja kantor, cari sayur segar tanpa perantara.', '0800-0000-0002', 'member', 'Banyumanik, Semarang', 10000),
    ('11111111-1111-4111-8111-111111111103'::uuid, 'pakdedi',   'Pak Dedi',
     'Ketua RW. 20 tahun bertani. Senang menjawab pertanyaan warga.', '0800-0000-0003', 'member', 'Tembalang, Semarang', 10000),
    ('11111111-1111-4111-8111-111111111104'::uuid, 'maya',      'Maya',
     'Baru mulai hidroponik selada dan pakcoy.', '0800-0000-0004', 'member', 'Pedurungan, Semarang', 5000),
    ('11111111-1111-4111-8111-111111111105'::uuid, 'pakjoko',   'Pak Joko',
     'Ayam kampung dan telur bebek. Ada juga pupuk kandang.', '0800-0000-0005', 'member', 'Gunungpati, Semarang', 25000),
    ('11111111-1111-4111-8111-111111111106'::uuid, 'lina',      'Lina',
     'Kebun herbal di balkon: mint, kemangi, serai.', '0800-0000-0006', 'member', 'Candisari, Semarang', 3000),
    ('11111111-1111-4111-8111-111111111107'::uuid, 'bayu',      'Bayu',
     'Tukar-menukar hasil panen, jarang pakai uang.', '0800-0000-0007', 'member', 'Tembalang, Semarang', 5000),
    ('11111111-1111-4111-8111-111111111108'::uuid, 'buwati',    'Bu Wati',
     'Olahan rumahan dari hasil kebun sendiri.', '0800-0000-0008', 'member', 'Banyumanik, Semarang', 10000),
    ('11111111-1111-4111-8111-111111111109'::uuid, 'moderator', 'Moderator',
     'Akun moderasi untuk pengembangan.', null, 'moderator', 'Semarang', 25000)
  ) as v (id, username, full_name, bio, phone, role, area_label, radius)
 where p.id = v.id;

-- Lokasi presisi + approx_point. Ditulis langsung (bukan lewat
-- set_private_location) karena fungsi itu bergantung pada auth.uid().
insert into public.user_private_locations (user_id, precise_point_encrypted, address_detail_encrypted)
select
  v.id,
  pgp_sym_encrypt(
    st_asewkt(st_setsrid(st_makepoint(v.lng, v.lat), 4326)),
    public.location_encryption_key()
  ),
  pgp_sym_encrypt(v.address, public.location_encryption_key())
from (values
  ('11111111-1111-4111-8111-111111111101'::uuid, -7.05132, 110.44021, 'Jl. Contoh Melati No. 1, gang 3'),
  ('11111111-1111-4111-8111-111111111102'::uuid, -7.06488, 110.42715, 'Jl. Contoh Kenanga No. 12'),
  ('11111111-1111-4111-8111-111111111103'::uuid, -7.04977, 110.43812, 'Jl. Contoh Melati No. 24'),
  ('11111111-1111-4111-8111-111111111104'::uuid, -6.99241, 110.46330, 'Jl. Contoh Dahlia No. 8'),
  ('11111111-1111-4111-8111-111111111105'::uuid, -7.07915, 110.37644, 'Jl. Contoh Bougenville No. 3'),
  ('11111111-1111-4111-8111-111111111106'::uuid, -7.02388, 110.42106, 'Jl. Contoh Anggrek No. 17, lantai 2'),
  ('11111111-1111-4111-8111-111111111107'::uuid, -7.05410, 110.44388, 'Jl. Contoh Melati No. 40'),
  ('11111111-1111-4111-8111-111111111108'::uuid, -7.06102, 110.42990, 'Jl. Contoh Kenanga No. 5'),
  ('11111111-1111-4111-8111-111111111109'::uuid, -7.00500, 110.43800, 'Kantor contoh')
) as v (id, lat, lng, address)
on conflict (user_id) do nothing;

-- approx_point diturunkan dari titik presisi; trigger snap yang membulatkannya.
--
-- `onboarded_at` ikut diisi di sini, bukan di UPDATE sebelumnya: baru pada
-- titik inilah username, full_name, dan approx_point lengkap, yaitu syarat
-- constraint profiles_onboarded_requires_data.
update public.profiles p
   set approx_point = st_setsrid(st_makepoint(v.lng, v.lat), 4326)::geography,
       onboarded_at = now() - interval '55 days'
  from (values
    ('11111111-1111-4111-8111-111111111101'::uuid, -7.05132, 110.44021),
    ('11111111-1111-4111-8111-111111111102'::uuid, -7.06488, 110.42715),
    ('11111111-1111-4111-8111-111111111103'::uuid, -7.04977, 110.43812),
    ('11111111-1111-4111-8111-111111111104'::uuid, -6.99241, 110.46330),
    ('11111111-1111-4111-8111-111111111105'::uuid, -7.07915, 110.37644),
    ('11111111-1111-4111-8111-111111111106'::uuid, -7.02388, 110.42106),
    ('11111111-1111-4111-8111-111111111107'::uuid, -7.05410, 110.44388),
    ('11111111-1111-4111-8111-111111111108'::uuid, -7.06102, 110.42990),
    ('11111111-1111-4111-8111-111111111109'::uuid, -7.00500, 110.43800)
  ) as v (id, lat, lng)
 where p.id = v.id;

select set_config('app.allow_role_write', 'off', true);

insert into public.notification_preferences (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

-- ============================================================================
-- 2. Acuan harga pasar
-- ============================================================================

-- Data ASLI: PIHPS Nasional, Bank Indonesia — rata-rata nasional pasar
-- tradisional, potret 1 Oktober 2026 pukul 11.15 WIB (dikutip Liputan6,
-- "Harga Pangan 1 Oktober 2026: Cabai Rawit Merah Tembus Rp 105.450 per Kg").
-- Panel Harga Badan Pangan sedang dalam pemeliharaan saat seed ini ditulis.
--
-- PIHPS hanya memantau komoditas strategis, jadi hanya tiga kategori yang
-- punya baris di sini. Kategori lain SENGAJA tidak diisi: get_price_range()
-- jatuh ke categories.reference_price_per_unit dan menandainya
-- `acuan_internal`, bukan berpura-pura punya data pasar.
--
-- Satu kategori Tanera mencakup beberapa varietas PIHPS; rentangnya adalah
-- varietas termurah s/d termahal, rata-ratanya nilai tengah keduanya:
--   cabai-rawit : rawit hijau 65.450 · rawit merah 105.450
--   cabai-merah : merah besar 56.750 · merah keriting 81.150
--   telur-ayam  : telur ayam ras segar 29.250
insert into public.price_references (
  category_id, region_code, source, price_min, price_max, price_avg, unit, observed_at
)
select c.id, 'nasional', 'pihps_bi', v.price_min, v.price_max, v.price_avg, 'kg'::public.listing_unit,
       timestamptz '2026-10-01 11:15:00+07'
from (
  values
    ('cabai-rawit', 65450, 105450, 85450),
    ('cabai-merah', 56750,  81150, 68950),
    ('telur-ayam',  29250,  29250, 29250)
) as v (slug, price_min, price_max, price_avg)
join public.categories c on c.slug = v.slug
on conflict do nothing;

-- ============================================================================
-- 3. Listing
-- ============================================================================

insert into public.listings (
  id, supplier_id, title, description, category_id, unit,
  quantity_available, trade_mode, price_per_unit, barter_reference_value,
  harvest_date, status, created_at
)
select
  v.id,
  v.supplier,
  v.title,
  v.description,
  c.id,
  v.unit::public.listing_unit,
  v.qty,
  v.mode::public.trade_mode,
  v.price,
  v.barter_value,
  current_date - v.harvest_days_ago,
  v.status::public.listing_status,
  now() - (interval '1 day' * v.created_days_ago)
from (values
  -- Bu Sri — cabai & sayur daun, campuran jual dan barter
  ('22222222-2222-4222-8222-000000000001'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'Cabai rawit merah petik pagi', 'Dipetik pagi ini dari 12 pot di gang depan rumah. Pedas, kulit masih kencang.',
   'cabai-rawit', 'kg', 3.5, 'both', 105000, 105000, 0, 2, 'active'),
  ('22222222-2222-4222-8222-000000000002'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'Kangkung cabut segar', 'Satu ikat sekitar 250 gram. Belum dicuci supaya tahan lebih lama.',
   'kangkung', 'ikat', 24, 'sell', 3500, null, 0, 1, 'active'),
  ('22222222-2222-4222-8222-000000000003'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'Cabai merah besar', 'Panen kemarin. Cocok untuk sambal goreng.',
   'cabai-merah', 'kg', 2, 'barter', null, 57000, 1, 3, 'active'),

  -- Pak Dedi — bumbu dapur & umbi, pemasok paling aktif
  ('22222222-2222-4222-8222-000000000004'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'Jahe emprit', 'Jahe kecil, lebih pedas dari jahe gajah. Sudah dibersihkan.',
   'jahe', 'kg', 6, 'both', 32000, 32000, 2, 5, 'active'),
  ('22222222-2222-4222-8222-000000000005'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'Kunyit segar', 'Untuk jamu atau bumbu. Warna kuning pekat.',
   'kunyit', 'kg', 4.5, 'sell', 24000, null, 2, 5, 'active'),
  ('22222222-2222-4222-8222-000000000006'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'Ubi jalar madu', 'Ukuran sedang, kulit mulus. Manis setelah dikukus.',
   'ubi-jalar', 'kg', 12, 'sell', 13000, null, 3, 6, 'active'),
  ('22222222-2222-4222-8222-000000000007'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'Serai wangi', 'Satu ikat 5 batang. Potong pangkal sebelum dipakai.',
   'serai', 'ikat', 18, 'both', 5000, 5000, 1, 4, 'active'),

  -- Maya — hidroponik
  ('22222222-2222-4222-8222-000000000008'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'Selada keriting hidroponik', 'Panen hari ini, akar masih utuh supaya tahan sampai 5 hari di kulkas.',
   'selada', 'ikat', 15, 'sell', 7000, null, 0, 1, 'active'),
  ('22222222-2222-4222-8222-000000000009'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'Pakcoy hidroponik', 'Batang tebal, daun tidak berlubang.',
   'pakcoy', 'ikat', 20, 'both', 5500, 5500, 0, 1, 'active'),

  -- Pak Joko — telur & pupuk
  ('22222222-2222-4222-8222-00000000000a'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   'Telur ayam kampung', 'Dari 30 ayam kampung yang diumbar. Ukuran tidak seragam.',
   'telur-ayam', 'kg', 10, 'both', 32000, 32000, 1, 7, 'active'),
  ('22222222-2222-4222-8222-00000000000b'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   'Telur bebek untuk asin', 'Kulit bersih, cocok dijadikan telur asin.',
   'telur-bebek', 'kg', 6, 'sell', 38000, null, 1, 7, 'active'),
  ('22222222-2222-4222-8222-00000000000c'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   'Pupuk kandang matang', 'Sudah difermentasi 2 bulan, tidak berbau menyengat.',
   'pupuk-media', 'kg', 50, 'both', 7000, 7000, null, 10, 'active'),

  -- Lina — herbal
  ('22222222-2222-4222-8222-00000000000d'::uuid, '11111111-1111-4111-8111-111111111106'::uuid,
   'Mint dalam pot', 'Pot diameter 15 cm, tanaman sudah rimbun. Siap dipetik.',
   'mint', 'pot', 8, 'both', 18000, 18000, null, 8, 'active'),
  ('22222222-2222-4222-8222-00000000000e'::uuid, '11111111-1111-4111-8111-111111111106'::uuid,
   'Kemangi segar', 'Dipetik sore, daun masih tegak.',
   'kemangi', 'ikat', 12, 'sell', 3000, null, 0, 2, 'active'),

  -- Bayu — hanya barter
  ('22222222-2222-4222-8222-00000000000f'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'Pepaya california', 'Dua pohon di belakang rumah sedang berbuah serempak.',
   'pepaya', 'kg', 15, 'barter', null, 12000, 0, 3, 'active'),
  ('22222222-2222-4222-8222-000000000010'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'Pisang kepok sesisir', 'Masih mentah, matang 3-4 hari lagi.',
   'pisang', 'kg', 8, 'barter', null, 18000, 1, 3, 'active'),

  -- Bu Wati — olahan & buah
  ('22222222-2222-4222-8222-000000000011'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'Jeruk nipis', 'Dari pohon sendiri, kulit tipis dan berair banyak.',
   'jeruk-nipis', 'kg', 5, 'both', 26000, 26000, 1, 4, 'active'),
  ('22222222-2222-4222-8222-000000000012'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'Terong ungu', 'Panjang sekitar 20 cm, belum berbiji keras.',
   'terong', 'kg', 7, 'sell', 12000, null, 0, 2, 'active'),

  -- Status non-aktif, untuk menguji tab di halaman /panen
  ('22222222-2222-4222-8222-000000000013'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'Tomat cherry (stok habis)', 'Panen berikutnya sekitar dua minggu lagi.',
   'tomat', 'kg', 0, 'sell', 26000, null, 14, 20, 'sold_out'),
  ('22222222-2222-4222-8222-000000000014'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'Bayam merah (dijeda)', 'Sedang dipakai sendiri dulu.',
   'bayam', 'ikat', 10, 'sell', 4500, null, 2, 9, 'paused')
) as v (
  id, supplier, title, description, slug, unit, qty, mode, price, barter_value,
  harvest_days_ago, created_days_ago, status
)
join public.categories c on c.slug = v.slug
on conflict (id) do nothing;

-- Foto listing. Path mengikuti konvensi <user_id>/<berkas>; berkasnya sendiri
-- tidak ada di storage lokal, jadi UI akan menampilkan keadaan tanpa gambar.
insert into public.listing_images (listing_id, storage_path, sort_order)
select
  l.id,
  l.supplier_id::text || '/contoh-' || substr(l.id::text, 1, 8) || '-' || g.n || '.jpg',
  g.n
from public.listings l
cross join generate_series(0, 1) as g (n)
where l.status = 'active'
on conflict do nothing;

-- ============================================================================
-- 4. Inventaris pribadi (sumber penawaran barter)
-- ============================================================================

insert into public.inventory_items (
  id, owner_id, name, category_id, unit, quantity,
  reference_value_per_unit, note, linked_listing_id
)
select
  v.id, v.owner, v.name, c.id, v.unit::public.listing_unit, v.qty,
  v.ref_value, v.note, v.linked
from (values
  -- Rizky: pembeli yang juga punya sesuatu untuk ditukar
  ('33333333-3333-4333-8333-000000000001'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'Telur ayam negeri', 'telur-ayam', 'kg', 4, 29000, 'Beli grosir, kelebihan.', null),
  ('33333333-3333-4333-8333-000000000002'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'Beras pandan wangi', 'olahan-rumahan', 'kg', 10, 16000, 'Dari kiriman keluarga.', null),

  -- Bayu: pelaku barter paling aktif
  ('33333333-3333-4333-8333-000000000003'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'Pepaya california', 'pepaya', 'kg', 15, 12000, null, '22222222-2222-4222-8222-00000000000f'::uuid),
  ('33333333-3333-4333-8333-000000000004'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'Pisang kepok', 'pisang', 'kg', 8, 18000, null, '22222222-2222-4222-8222-000000000010'::uuid),
  ('33333333-3333-4333-8333-000000000005'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'Daun pandan', 'rempah-kering', 'gram', 500, 60, 'Tumbuh liar di pekarangan.', null),

  -- Maya
  ('33333333-3333-4333-8333-000000000006'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'Selada keriting', 'selada', 'ikat', 15, 7000, null, '22222222-2222-4222-8222-000000000008'::uuid),
  ('33333333-3333-4333-8333-000000000007'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'Rockwool bekas pakai', 'pupuk-media', 'kg', 3, 5000, 'Masih bisa dipakai 1-2 siklus.', null),

  -- Bu Sri
  ('33333333-3333-4333-8333-000000000008'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'Cabai rawit merah', 'cabai-rawit', 'kg', 3.5, 105000, null, '22222222-2222-4222-8222-000000000001'::uuid),
  ('33333333-3333-4333-8333-000000000009'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'Cabai merah besar', 'cabai-merah', 'kg', 2, 57000, null, '22222222-2222-4222-8222-000000000003'::uuid),

  -- Pak Joko
  ('33333333-3333-4333-8333-00000000000a'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   'Telur ayam kampung', 'telur-ayam', 'kg', 10, 32000, null, '22222222-2222-4222-8222-00000000000a'::uuid),
  ('33333333-3333-4333-8333-00000000000b'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   'Pupuk kandang matang', 'pupuk-media', 'kg', 50, 7000, null, '22222222-2222-4222-8222-00000000000c'::uuid),

  -- Pak Dedi
  ('33333333-3333-4333-8333-00000000000c'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'Jahe emprit', 'jahe', 'kg', 6, 32000, null, '22222222-2222-4222-8222-000000000004'::uuid),
  ('33333333-3333-4333-8333-00000000000d'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'Bibit cabai siap tanam', 'bibit-benih', 'buah', 40, 3000, 'Umur 3 minggu, tinggi 10 cm.', null),

  -- Lina
  ('33333333-3333-4333-8333-00000000000e'::uuid, '11111111-1111-4111-8111-111111111106'::uuid,
   'Mint dalam pot', 'mint', 'pot', 8, 18000, null, '22222222-2222-4222-8222-00000000000d'::uuid),

  -- Bu Wati
  ('33333333-3333-4333-8333-00000000000f'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'Jeruk nipis', 'jeruk-nipis', 'kg', 5, 26000, null, '22222222-2222-4222-8222-000000000011'::uuid)
) as v (id, owner, name, slug, unit, qty, ref_value, note, linked)
join public.categories c on c.slug = v.slug
on conflict (id) do nothing;

-- ============================================================================
-- 5. Transaksi
--
-- Dibuat langsung pada tahapnya masing-masing. Trigger transisi hanya
-- memvalidasi UPDATE, jadi INSERT boleh berada di tahap mana pun — lihat
-- catatan di 20261003000900_transactions.sql.
-- ============================================================================

insert into public.transactions (
  id, type, status, listing_id, supplier_id, buyer_id,
  quantity, unit_price, total_amount, service_fee, escrow_state,
  created_at, completed_at
) values
  -- (A) Jual-beli yang masih negosiasi
  ('44444444-4444-4444-8444-00000000000a'::uuid, 'sale', 'negotiating',
   '22222222-2222-4222-8222-000000000008'::uuid,
   '11111111-1111-4111-8111-111111111104'::uuid,
   '11111111-1111-4111-8111-111111111102'::uuid,
   3, 7000, 21000, 420, 'none', now() - interval '4 hours', null),

  -- (B) Menunggu tanda tangan kedua
  ('44444444-4444-4444-8444-00000000000b'::uuid, 'sale', 'agreement_pending',
   '22222222-2222-4222-8222-000000000004'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid,
   '11111111-1111-4111-8111-111111111108'::uuid,
   2, 32000, 64000, 1280, 'none', now() - interval '1 day', null),

  -- (C) Dana sudah ditahan, supplier sedang memproses
  ('44444444-4444-4444-8444-00000000000c'::uuid, 'sale', 'preparing',
   '22222222-2222-4222-8222-000000000001'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid,
   '11111111-1111-4111-8111-111111111102'::uuid,
   1, 105000, 105000, 2100, 'held', now() - interval '2 days', null),

  -- (D) Dalam perjalanan
  ('44444444-4444-4444-8444-00000000000d'::uuid, 'sale', 'in_transit',
   '22222222-2222-4222-8222-00000000000a'::uuid,
   '11111111-1111-4111-8111-111111111105'::uuid,
   '11111111-1111-4111-8111-111111111104'::uuid,
   2, 32000, 64000, 1280, 'held', now() - interval '3 days', null),

  -- (E) Selesai — dasar ulasan dan Trust Score
  ('44444444-4444-4444-8444-00000000000e'::uuid, 'sale', 'completed',
   '22222222-2222-4222-8222-000000000006'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid,
   '11111111-1111-4111-8111-111111111102'::uuid,
   3, 13000, 39000, 780, 'released', now() - interval '20 days', now() - interval '17 days'),

  -- (F) Selesai, barter tanpa uang penyeimbang
  ('44444444-4444-4444-8444-00000000000f'::uuid, 'barter', 'completed',
   '22222222-2222-4222-8222-00000000000f'::uuid,
   '11111111-1111-4111-8111-111111111107'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid,
   null, null, 0, 0, 'none', now() - interval '15 days', now() - interval '13 days'),

  -- (G) Barter berjalan, butuh uang penyeimbang
  ('44444444-4444-4444-8444-000000000010'::uuid, 'barter', 'agreement_pending',
   '22222222-2222-4222-8222-00000000000a'::uuid,
   '11111111-1111-4111-8111-111111111105'::uuid,
   '11111111-1111-4111-8111-111111111107'::uuid,
   null, null, 6000, 0, 'none', now() - interval '6 hours', null)
on conflict (id) do nothing;

-- --- Kesepakatan -------------------------------------------------------------

insert into public.agreements (
  id, transaction_id, version, state, terms, delivery_method, scheduled_at,
  created_by, locked_at, created_at
) values
  -- (B) menunggu tanda tangan
  ('55555555-5555-4555-8555-00000000000b'::uuid, '44444444-4444-4444-8444-00000000000b'::uuid,
   1, 'pending_signatures',
   '{"itemName": "Jahe emprit", "quantity": 2, "unit": "kg", "unitPrice": 32000, "totalAmount": 64000, "serviceFee": 1280}'::jsonb,
   'seller_delivery', now() + interval '1 day',
   '11111111-1111-4111-8111-111111111108'::uuid, null, now() - interval '20 hours'),

  -- (C) terkunci
  ('55555555-5555-4555-8555-00000000000c'::uuid, '44444444-4444-4444-8444-00000000000c'::uuid,
   1, 'locked',
   '{"itemName": "Cabai rawit merah petik pagi", "quantity": 1, "unit": "kg", "unitPrice": 105000, "totalAmount": 105000, "serviceFee": 2100}'::jsonb,
   'seller_delivery', now() + interval '6 hours',
   '11111111-1111-4111-8111-111111111102'::uuid, now() - interval '2 days', now() - interval '2 days'),

  -- (D) terkunci
  ('55555555-5555-4555-8555-00000000000d'::uuid, '44444444-4444-4444-8444-00000000000d'::uuid,
   1, 'locked',
   '{"itemName": "Telur ayam kampung", "quantity": 2, "unit": "kg", "unitPrice": 32000, "totalAmount": 64000, "serviceFee": 1280}'::jsonb,
   'seller_delivery', now() - interval '2 hours',
   '11111111-1111-4111-8111-111111111104'::uuid, now() - interval '3 days', now() - interval '3 days'),

  -- (E) terkunci, transaksi selesai
  ('55555555-5555-4555-8555-00000000000e'::uuid, '44444444-4444-4444-8444-00000000000e'::uuid,
   1, 'locked',
   '{"itemName": "Ubi jalar madu", "quantity": 3, "unit": "kg", "unitPrice": 13000, "totalAmount": 39000, "serviceFee": 780}'::jsonb,
   'buyer_pickup', now() - interval '19 days',
   '11111111-1111-4111-8111-111111111102'::uuid, now() - interval '19 days', now() - interval '20 days'),

  -- (F) barter selesai
  ('55555555-5555-4555-8555-00000000000f'::uuid, '44444444-4444-4444-8444-00000000000f'::uuid,
   1, 'locked',
   '{"supplierSide": [{"name": "Pepaya california", "quantity": 5, "unit": "kg", "value": 60000}],
     "buyerSide": [{"name": "Cabai rawit merah", "quantity": 0.6, "unit": "kg", "value": 63000}],
     "balancePayment": null}'::jsonb,
   'seller_delivery', now() - interval '14 days',
   '11111111-1111-4111-8111-111111111101'::uuid, now() - interval '14 days', now() - interval '15 days'),

  -- (G) barter, versi 2 setelah revisi — menunjukkan riwayat versi
  ('55555555-5555-4555-8555-000000000010'::uuid, '44444444-4444-4444-8444-000000000010'::uuid,
   1, 'superseded',
   '{"supplierSide": [{"name": "Telur ayam kampung", "quantity": 2, "unit": "kg", "value": 64000}],
     "buyerSide": [{"name": "Pisang kepok", "quantity": 3, "unit": "kg", "value": 54000}],
     "balancePayment": null}'::jsonb,
   'seller_delivery', now() + interval '2 days',
   '11111111-1111-4111-8111-111111111107'::uuid, null, now() - interval '5 hours'),
  ('55555555-5555-4555-8555-000000000011'::uuid, '44444444-4444-4444-8444-000000000010'::uuid,
   2, 'pending_signatures',
   '{"supplierSide": [{"name": "Telur ayam kampung", "quantity": 2, "unit": "kg", "value": 64000}],
     "buyerSide": [{"name": "Pisang kepok", "quantity": 3, "unit": "kg", "value": 54000}],
     "balancePayment": {"amount": 6000, "payerId": "11111111-1111-4111-8111-111111111107"}}'::jsonb,
   'seller_delivery', now() + interval '2 days',
   '11111111-1111-4111-8111-111111111107'::uuid, null, now() - interval '2 hours')
on conflict (id) do nothing;

update public.agreements set superseded_by = '55555555-5555-4555-8555-000000000011'::uuid
 where id = '55555555-5555-4555-8555-000000000010'::uuid;

update public.transactions t
   set current_agreement_id = v.agreement_id
  from (values
    ('44444444-4444-4444-8444-00000000000b'::uuid, '55555555-5555-4555-8555-00000000000b'::uuid),
    ('44444444-4444-4444-8444-00000000000c'::uuid, '55555555-5555-4555-8555-00000000000c'::uuid),
    ('44444444-4444-4444-8444-00000000000d'::uuid, '55555555-5555-4555-8555-00000000000d'::uuid),
    ('44444444-4444-4444-8444-00000000000e'::uuid, '55555555-5555-4555-8555-00000000000e'::uuid),
    ('44444444-4444-4444-8444-00000000000f'::uuid, '55555555-5555-4555-8555-00000000000f'::uuid),
    ('44444444-4444-4444-8444-000000000010'::uuid, '55555555-5555-4555-8555-000000000011'::uuid)
  ) as v (tx_id, agreement_id)
 where t.id = v.tx_id;

-- Tanda tangan. INSERT diizinkan; yang ditolak trigger hanya UPDATE/DELETE.
insert into public.agreement_signatures (agreement_id, signer_id, signed_at, ip_hash) values
  -- (B) baru satu pihak: inilah keadaan "menunggu persetujuan <nama>"
  ('55555555-5555-4555-8555-00000000000b'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   now() - interval '20 hours', 'contoh-hash-01'),

  ('55555555-5555-4555-8555-00000000000c'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   now() - interval '2 days', 'contoh-hash-02'),
  ('55555555-5555-4555-8555-00000000000c'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   now() - interval '2 days', 'contoh-hash-03'),

  ('55555555-5555-4555-8555-00000000000d'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   now() - interval '3 days', 'contoh-hash-04'),
  ('55555555-5555-4555-8555-00000000000d'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   now() - interval '3 days', 'contoh-hash-05'),

  ('55555555-5555-4555-8555-00000000000e'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   now() - interval '19 days', 'contoh-hash-06'),
  ('55555555-5555-4555-8555-00000000000e'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   now() - interval '19 days', 'contoh-hash-07'),

  ('55555555-5555-4555-8555-00000000000f'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   now() - interval '14 days', 'contoh-hash-08'),
  ('55555555-5555-4555-8555-00000000000f'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   now() - interval '14 days', 'contoh-hash-09')
on conflict do nothing;

-- --- Penawaran barter --------------------------------------------------------

insert into public.barter_offers (
  id, transaction_id, requested_quantity, offered_value_total, requested_value_total,
  gap_amount, gap_percent, verdict, recommendation_kind, recommendation,
  balance_payment_amount, balance_payer_id, warning_acknowledged, arbiter_model, created_at
) values
  -- (F) seimbang: selisih 3.000 dari 63.000 = 4,8%
  ('66666666-6666-4666-8666-000000000001'::uuid, '44444444-4444-4444-8444-00000000000f'::uuid,
   5, 63000, 60000, -3000, 4.76, 'balanced', 'none',
   '{"kind": "none", "reason": "Selisih nilai hanya 5% — sudah cukup seimbang untuk ditukar langsung."}'::jsonb,
   0, null, false, 'gemini-3.1-flash-lite', now() - interval '15 days'),

  -- (G) condong ke supplier: 54.000 vs 64.000 = 15,6% → saran uang penyeimbang
  ('66666666-6666-4666-8666-000000000002'::uuid, '44444444-4444-4444-8444-000000000010'::uuid,
   2, 54000, 64000, 10000, 15.63, 'favors_supplier', 'balance_payment',
   '{"kind": "balance_payment", "amount": 6000, "payer": "buyer",
     "reason": "Telur ayam kampung bernilai lebih tinggi per kilogram. Menambah Rp 6.000 membuat kedua sisi hampir setara tanpa mengubah jumlah barang."}'::jsonb,
   6000, '11111111-1111-4111-8111-111111111107'::uuid, false, 'gemini-3.1-flash-lite', now() - interval '5 hours')
on conflict (id) do nothing;

insert into public.barter_offer_items (
  offer_id, inventory_item_id, item_name_snapshot, unit_snapshot, quantity,
  reference_value_per_unit_snapshot
) values
  ('66666666-6666-4666-8666-000000000001'::uuid, '33333333-3333-4333-8333-000000000008'::uuid,
   'Cabai rawit merah', 'kg', 0.6, 105000),
  ('66666666-6666-4666-8666-000000000002'::uuid, '33333333-3333-4333-8333-000000000004'::uuid,
   'Pisang kepok', 'kg', 3, 18000)
on conflict do nothing;

-- --- Pembayaran & buku besar escrow -----------------------------------------

insert into public.payments (
  id, transaction_id, provider, provider_order_id, provider_transaction_id,
  amount, status, method, paid_at, created_at
) values
  ('77777777-7777-4777-8777-000000000001'::uuid, '44444444-4444-4444-8444-00000000000c'::uuid,
   'midtrans', 'TNR-CONTOH-0001', 'mt-contoh-0001', 105000, 'paid', 'qris',
   now() - interval '2 days', now() - interval '2 days'),
  ('77777777-7777-4777-8777-000000000002'::uuid, '44444444-4444-4444-8444-00000000000d'::uuid,
   'midtrans', 'TNR-CONTOH-0002', 'mt-contoh-0002', 64000, 'paid', 'bank_transfer',
   now() - interval '3 days', now() - interval '3 days'),
  ('77777777-7777-4777-8777-000000000003'::uuid, '44444444-4444-4444-8444-00000000000e'::uuid,
   'midtrans', 'TNR-CONTOH-0003', 'mt-contoh-0003', 39000, 'paid', 'gopay',
   now() - interval '19 days', now() - interval '19 days'),
  -- Pembayaran kedaluwarsa, untuk menguji rekonsiliasi
  ('77777777-7777-4777-8777-000000000005'::uuid, '44444444-4444-4444-8444-00000000000b'::uuid,
   'midtrans', 'TNR-CONTOH-0005', null, 64000, 'expired', 'bank_transfer',
   null, now() - interval '18 hours')
on conflict (id) do nothing;

insert into public.escrow_ledger (
  transaction_id, kind, amount, actor_id, reason, payment_id, created_at
) values
  -- (C) ditahan
  ('44444444-4444-4444-8444-00000000000c'::uuid, 'hold', 105000, null,
   'Dana ditahan dari pembayaran TNR-CONTOH-0001',
   '77777777-7777-4777-8777-000000000001'::uuid, now() - interval '2 days'),

  -- (D) ditahan
  ('44444444-4444-4444-8444-00000000000d'::uuid, 'hold', 64000, null,
   'Dana ditahan dari pembayaran TNR-CONTOH-0002',
   '77777777-7777-4777-8777-000000000002'::uuid, now() - interval '3 days'),

  -- (E) ditahan lalu dilepas: biaya layanan dulu, sisanya ke penjual
  ('44444444-4444-4444-8444-00000000000e'::uuid, 'hold', 39000, null,
   'Dana ditahan dari pembayaran TNR-CONTOH-0003',
   '77777777-7777-4777-8777-000000000003'::uuid, now() - interval '19 days'),
  ('44444444-4444-4444-8444-00000000000e'::uuid, 'fee', 780,
   '11111111-1111-4111-8111-111111111102'::uuid, 'Biaya layanan Tanera',
   null, now() - interval '17 days'),
  ('44444444-4444-4444-8444-00000000000e'::uuid, 'release', 38220,
   null, 'Semua pihak mengonfirmasi penerimaan barang',
   null, now() - interval '17 days');

-- ============================================================================
-- 6. Pengantaran, cuaca, dan saran logistik
-- ============================================================================

insert into public.deliveries (
  id, transaction_id, direction, method, status, distance_m,
  scheduled_at, received_at, created_at
) values
  ('99999999-9999-4999-8999-00000000000c'::uuid, '44444444-4444-4444-8444-00000000000c'::uuid,
   'supplier_to_buyer', 'seller_delivery', 'preparing', 1820,
   now() + interval '6 hours', null, now() - interval '2 days'),
  ('99999999-9999-4999-8999-00000000000d'::uuid, '44444444-4444-4444-8444-00000000000d'::uuid,
   'supplier_to_buyer', 'seller_delivery', 'in_transit', 12400,
   now() - interval '2 hours', null, now() - interval '3 days'),
  ('99999999-9999-4999-8999-00000000000e'::uuid, '44444444-4444-4444-8444-00000000000e'::uuid,
   'supplier_to_buyer', 'buyer_pickup', 'received', 2150,
   now() - interval '19 days', now() - interval '17 days', now() - interval '19 days'),
  -- (F) barter: dua arah, keduanya selesai
  ('99999999-9999-4999-8999-00000000000f'::uuid, '44444444-4444-4444-8444-00000000000f'::uuid,
   'supplier_to_buyer', 'seller_delivery', 'received', 410,
   now() - interval '14 days', now() - interval '13 days', now() - interval '14 days'),
  ('99999999-9999-4999-8999-000000000010'::uuid, '44444444-4444-4444-8444-00000000000f'::uuid,
   'buyer_to_supplier', 'seller_delivery', 'received', 410,
   now() - interval '14 days', now() - interval '13 days', now() - interval '14 days')
on conflict (id) do nothing;

insert into public.delivery_events (delivery_id, status, actor_id, note, created_at) values
  ('99999999-9999-4999-8999-00000000000c'::uuid, 'awaiting_confirmation', null, null, now() - interval '2 days'),
  ('99999999-9999-4999-8999-00000000000c'::uuid, 'preparing',
   '11111111-1111-4111-8111-111111111101'::uuid, 'Dipetik dan ditimbang', now() - interval '20 hours'),

  ('99999999-9999-4999-8999-00000000000d'::uuid, 'awaiting_confirmation', null, null, now() - interval '3 days'),
  ('99999999-9999-4999-8999-00000000000d'::uuid, 'preparing',
   '11111111-1111-4111-8111-111111111105'::uuid, null, now() - interval '2 days'),
  ('99999999-9999-4999-8999-00000000000d'::uuid, 'in_transit',
   '11111111-1111-4111-8111-111111111105'::uuid, 'Dibawa sendiri pakai motor', now() - interval '3 hours'),

  ('99999999-9999-4999-8999-00000000000e'::uuid, 'awaiting_confirmation', null, null, now() - interval '19 days'),
  ('99999999-9999-4999-8999-00000000000e'::uuid, 'preparing',
   '11111111-1111-4111-8111-111111111103'::uuid, null, now() - interval '18 days'),
  ('99999999-9999-4999-8999-00000000000e'::uuid, 'arrived',
   '11111111-1111-4111-8111-111111111103'::uuid, 'Siap diambil kapan saja', now() - interval '18 days'),
  ('99999999-9999-4999-8999-00000000000e'::uuid, 'received',
   '11111111-1111-4111-8111-111111111102'::uuid, 'Penerimaan dikonfirmasi penerima', now() - interval '17 days'),

  ('99999999-9999-4999-8999-00000000000f'::uuid, 'received',
   '11111111-1111-4111-8111-111111111101'::uuid, 'Pepaya diterima', now() - interval '13 days'),
  ('99999999-9999-4999-8999-000000000010'::uuid, 'received',
   '11111111-1111-4111-8111-111111111107'::uuid, 'Cabai diterima', now() - interval '13 days');

insert into public.weather_snapshots (
  id, delivery_id, grid_cell, provider, forecast, valid_from, valid_to, fetched_at
) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001'::uuid, '99999999-9999-4999-8999-00000000000c'::uuid,
   '-7.0513:110.4402:300', 'bmkg',
   '{"origin": {"condition": "hujan ringan", "rainProbability": 0.72, "temperatureC": 26, "humidity": 88, "windKph": 11},
     "destination": {"condition": "berawan", "rainProbability": 0.45, "temperatureC": 28, "humidity": 80, "windKph": 9}}'::jsonb,
   now(), now() + interval '6 hours', now() - interval '20 minutes'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000002'::uuid, '99999999-9999-4999-8999-00000000000d'::uuid,
   '-7.0792:110.3764:300', 'open_meteo',
   '{"origin": {"condition": "cerah berawan", "rainProbability": 0.15, "temperatureC": 32, "humidity": 65, "windKph": 7},
     "destination": {"condition": "cerah", "rainProbability": 0.08, "temperatureC": 33, "humidity": 60, "windKph": 6}}'::jsonb,
   now() - interval '4 hours', now() + interval '2 hours', now() - interval '4 hours')
on conflict (id) do nothing;

insert into public.logistics_advices (
  delivery_id, severity, summary, tips, weather_snapshot_id, model, shown_at, created_at
) values
  ('99999999-9999-4999-8999-00000000000c'::uuid, 'high',
   'Peluang hujan di titik Anda 72%. Cabai tidak tahan lembap — kemasannya perlu disiapkan.',
   '[{"action": "Bungkus cabai dengan kertas penyerap dulu, baru masukkan plastik, lalu beri 3-4 lubang udara kecil.",
      "reason": "Cabai yang basah dan tertutup rapat cepat berjamur."},
     {"action": "Masukkan bungkusan ke tas atau kantong plastik kedua yang tahan air.",
      "reason": "Lapisan luar menahan air hujan tanpa mengurungkan uap air di dalam."},
     {"action": "Bila hujan sedang turun lebat, tunda 30-60 menit dan kabari pembeli lewat obrolan.",
      "reason": "Jarak 1,8 km tidak perlu dipaksakan saat hujan deras."}]'::jsonb,
   'aaaaaaaa-aaaa-4aaa-8aaa-000000000001'::uuid, 'gemini-3.1-flash-lite',
   now() - interval '19 hours', now() - interval '20 hours'),

  ('99999999-9999-4999-8999-00000000000d'::uuid, 'caution',
   'Suhu di rute mencapai 33 derajat. Telur aman, tapi jangan sampai terkena matahari langsung terlalu lama.',
   '[{"action": "Taruh telur di bagian paling bawah tas, dilapisi kain atau kertas.",
      "reason": "Mengurangi benturan sekaligus menahan panas."},
     {"action": "Hindari menaruh tas di bagasi motor yang terkena matahari saat berhenti.",
      "reason": "Suhu bagasi tertutup bisa jauh di atas suhu udara."}]'::jsonb,
   'aaaaaaaa-aaaa-4aaa-8aaa-000000000002'::uuid, 'gemini-3.1-flash-lite',
   now() - interval '3 hours', now() - interval '4 hours'),

  -- Contoh saran TANPA data cuaca (LOG-06): weather_snapshot_id NULL memaksa
  -- severity = 'none', dan UI wajib menampilkan penandanya.
  ('99999999-9999-4999-8999-000000000010'::uuid, 'none',
   'Saran umum tanpa data cuaca terkini.',
   '[{"action": "Bungkus cabai dengan kertas penyerap, jangan langsung ke plastik rapat.",
      "reason": "Uap air yang terkurung membuat cabai berjamur dalam sehari."}]'::jsonb,
   null, 'gemini-3.1-flash-lite', now() - interval '14 days', now() - interval '14 days');

-- ============================================================================
-- 7. Obrolan
-- ============================================================================

insert into public.chat_threads (
  id, listing_id, supplier_id, buyer_id, transaction_id, last_message_at, created_at
) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, '22222222-2222-4222-8222-000000000008'::uuid,
   '11111111-1111-4111-8111-111111111104'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   '44444444-4444-4444-8444-00000000000a'::uuid, now() - interval '2 hours', now() - interval '4 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, '22222222-2222-4222-8222-000000000004'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   '44444444-4444-4444-8444-00000000000b'::uuid, now() - interval '20 hours', now() - interval '1 day'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, '22222222-2222-4222-8222-000000000001'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   '44444444-4444-4444-8444-00000000000c'::uuid, now() - interval '19 hours', now() - interval '2 days'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid, '22222222-2222-4222-8222-00000000000a'::uuid,
   '11111111-1111-4111-8111-111111111105'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   '44444444-4444-4444-8444-000000000010'::uuid, now() - interval '2 hours', now() - interval '6 hours'),
  -- Ruang tanpa transaksi: baru bertanya
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000006'::uuid, '22222222-2222-4222-8222-00000000000d'::uuid,
   '11111111-1111-4111-8111-111111111106'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   null, now() - interval '30 minutes', now() - interval '1 hour')
on conflict (id) do nothing;

insert into public.chat_messages (thread_id, sender_id, kind, body, agreement_id, created_at) values
  -- (A) negosiasi selada
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'text', 'Selamat siang, selada keriting masih ada? Saya mau 3 ikat.', null, now() - interval '4 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'text', 'Masih ada, panen pagi ini. 3 ikat Rp 21.000 ya.', null, now() - interval '3 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'text', 'Boleh. Saya ambil sendiri sore ini bisa?', null, now() - interval '3 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'text', 'Bisa, saya di rumah sampai jam 7. Nanti saya buat kesepakatannya dulu.', null, now() - interval '2 hours'),

  -- (B) menunggu tanda tangan jahe
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'text', 'Pak, jahe emprit 2 kg saya ambil ya. Buat stok jamu.', null, now() - interval '1 day'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'text', 'Siap Bu. Sudah saya bersihkan, tinggal ditimbang.', null, now() - interval '23 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'agreement', null, '55555555-5555-4555-8555-00000000000b'::uuid, now() - interval '20 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, null,
   'system', 'Bu Wati menyetujui kesepakatan. Menunggu persetujuan Pak Dedi.',
   null, now() - interval '20 hours'),

  -- (C) cabai, sudah dibayar
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'text', 'Bu, cabai rawit 1 kg masih ada?', null, now() - interval '2 days'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'text', 'Ada, baru dipetik pagi. Saya antarkan saja ya, dekat kok.', null, now() - interval '2 days'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'agreement', null, '55555555-5555-4555-8555-00000000000c'::uuid, now() - interval '2 days'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, null,
   'system', 'Kesepakatan disetujui kedua pihak. Pembayaran ditahan Tanera sampai barang diterima.',
   null, now() - interval '2 days'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'text', 'Sedang hujan di sini, saya bungkus dobel dulu biar tidak lembap.', null, now() - interval '19 hours'),

  -- (G) negosiasi barter telur-pisang
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'text', 'Pak Joko, saya ada pisang kepok. Mau tukar telur ayam kampung 2 kg?', null, now() - interval '6 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid, null,
   'system', 'Penawaran barter dikirim: 3 kg Pisang kepok untuk 2 kg Telur ayam kampung.',
   null, now() - interval '5 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid, '11111111-1111-4111-8111-111111111105'::uuid,
   'text', 'Boleh, tapi menurut hitungan di aplikasi masih selisih Rp 10.000.', null, now() - interval '4 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'text', 'Saya tambah Rp 6.000 seperti saran aplikasi, bagaimana?', null, now() - interval '3 hours'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'agreement', null, '55555555-5555-4555-8555-000000000011'::uuid, now() - interval '2 hours'),

  -- Pertanyaan tanpa transaksi
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000006'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'text', 'Mint-nya dalam pot ukuran berapa ya? Mau ditaruh di balkon.', null, now() - interval '1 hour'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000006'::uuid, '11111111-1111-4111-8111-111111111106'::uuid,
   'text', 'Diameter 15 cm. Kalau balkonnya kena matahari pagi saja, cocok sekali.',
   null, now() - interval '30 minutes');

-- ============================================================================
-- 8. Forum
-- ============================================================================

insert into public.forum_posts (
  id, author_id, kind, title, body, category_id, state,
  ai_answered_at, created_at
)
select
  v.id, v.author, v.kind::public.forum_post_kind, v.title, v.body,
  c.id, v.state::public.forum_post_state, v.ai_answered, now() - (interval '1 hour' * v.hours_ago)
from (values
  ('cccccccc-cccc-4ccc-8ccc-000000000001'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'question', 'Daun selada hidroponik menguning dari pinggir, kenapa ya?',
   'Umur tanam 3 minggu, media rockwool, nutrisi AB mix 800 ppm. Daun tua menguning mulai dari tepi lalu mengering. Yang muda masih hijau. Apakah kurang nutrisi atau kebanyakan?',
   'selada', 'answered_by_community', null::timestamptz, 30),

  ('cccccccc-cccc-4ccc-8ccc-000000000002'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'question', 'Cabai rawit banyak kutu putih di bawah daun',
   'Dua minggu ini muncul kutu putih menempel di bawah daun, lengket. Ada semut juga naik turun. Sudah saya semprot air biasa tapi balik lagi. Enaknya diapakan?',
   'cabai-rawit', 'answered_by_community', null::timestamptz, 54),

  ('cccccccc-cccc-4ccc-8ccc-000000000003'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   'tip', 'Cara bikin pupuk cair dari kulit bawang dan air cucian beras',
   'Sudah 3 tahun saya pakai ini untuk sayur daun. Kulit bawang merah segenggam, rendam di 2 liter air cucian beras, tutup longgar, diamkan 5 hari sambil diaduk sekali sehari. Encerkan 1 banding 5 sebelum dipakai. Siram seminggu sekali di pangkal, jangan ke daun.',
   'pupuk-media', 'open', null::timestamptz, 96),

  ('cccccccc-cccc-4ccc-8ccc-000000000004'::uuid, '11111111-1111-4111-8111-111111111106'::uuid,
   'tip', 'Mint di balkon: jangan disatukan dengan tanaman lain',
   'Akar mint menjalar dan merebut ruang. Saya pernah tanam bareng kemangi di satu pot panjang, dua bulan kemudian kemanginya kalah dan mati. Sejak itu mint selalu saya pisah di potnya sendiri.',
   'mint', 'open', null::timestamptz, 120),

  ('cccccccc-cccc-4ccc-8ccc-000000000005'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'question', 'Pepaya berbuah banyak tapi kecil-kecil semua',
   'Pohon umur 1,5 tahun, buahnya banyak tapi ukurannya cuma segenggam. Tetangga sebelah buahnya besar-besar. Tanah saya agak padat dan jarang dipupuk, mungkin itu?',
   'pepaya', 'answered_by_ai', null::timestamptz, 2),

  ('cccccccc-cccc-4ccc-8ccc-000000000006'::uuid, '11111111-1111-4111-8111-111111111102'::uuid,
   'question', 'Kangkung cepat sekali layu setelah dibeli',
   'Baru sehari di kulkas sudah lemas. Apa cara menyimpannya supaya tahan lebih lama?',
   'kangkung', 'answered_by_community', null::timestamptz, 10),

  -- Pertanyaan yang baru dibuat: calon antrean cron forum-assistant
  ('cccccccc-cccc-4ccc-8ccc-000000000007'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'question', 'Terong berbunga banyak tapi gugur sebelum jadi buah',
   'Bunganya lebat tapi rontok terus. Media tanam polybag, disiram pagi dan sore. Kira-kira apa yang salah?',
   'terong', 'open', null::timestamptz, 1),

  -- Dua pertanyaan hama sejenis di area yang sama: memicu sinyal wabah (FRM-09)
  ('cccccccc-cccc-4ccc-8ccc-000000000008'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'question', 'Kutu putih juga menyerang cabai saya di gang sebelah',
   'Sepertinya menyebar. Punya Bu Sri kena, punya saya juga mulai muncul di tiga pot. Apakah perlu dipindahkan dulu?',
   'cabai-rawit', 'open', null::timestamptz, 20)
) as v (id, author, kind, title, body, slug, state, ai_answered, hours_ago)
join public.categories c on c.slug = v.slug
on conflict (id) do nothing;

-- Pertanyaan pepaya sudah dijawab AI.
update public.forum_posts
   set ai_answered_at = now() - interval '90 minutes', ai_attempts = 1
 where id = 'cccccccc-cccc-4ccc-8ccc-000000000005'::uuid;

insert into public.forum_comments (
  id, post_id, author_id, parent_id, body, is_ai, ai_model, created_at
) values
  -- Selada menguning
  ('dddddddd-dddd-4ddd-8ddd-000000000001'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000001'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid, null,
   'Daun tua menguning dari tepi lalu mengering biasanya kekurangan kalium, bukan kelebihan. Coba cek pH airnya dulu — kalau di atas 6,5 kalium jadi sulit diserap meski ppm-nya cukup. Turunkan ke 5,8-6,2.',
   false, null, now() - interval '28 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000002'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000001'::uuid,
   '11111111-1111-4111-8111-111111111104'::uuid, 'dddddddd-dddd-4ddd-8ddd-000000000001'::uuid,
   'Baru saya ukur, pH 7,1. Terima kasih Pak, saya turunkan dulu.',
   false, null, now() - interval '26 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000003'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000001'::uuid,
   '11111111-1111-4111-8111-111111111106'::uuid, null,
   'Selain pH, pastikan rockwool tidak terus-terusan basah penuh. Akar yang tergenang juga bikin daun bawah menguning.',
   false, null, now() - interval '24 hours'),

  -- Kutu putih cabai
  ('dddddddd-dddd-4ddd-8ddd-000000000004'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000002'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid, null,
   'Itu kutu putih, dan semutnya yang menyebarkan. Tiga hal: potong daun yang paling parah dan buang jauh (jangan dikompos), semprot larutan sabun cuci piring 1 sendok teh per liter khusus ke bawah daun, lalu putus jalur semut dengan mengoles pangkal pot pakai kapur sirih. Ulangi penyemprotan 3 hari sekali selama 2 minggu.',
   false, null, now() - interval '52 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000005'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000002'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid, 'dddddddd-dddd-4ddd-8ddd-000000000004'::uuid,
   'Sudah saya coba 4 hari, kutunya jauh berkurang. Semutnya juga tidak naik lagi.',
   false, null, now() - interval '20 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000006'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000002'::uuid,
   '11111111-1111-4111-8111-111111111107'::uuid, null,
   'Saya tambahkan: jangan menyemprot saat matahari terik, daunnya bisa terbakar. Sore setelah jam 4 lebih aman.',
   false, null, now() - interval '18 hours'),

  -- Tips pupuk cair
  ('dddddddd-dddd-4ddd-8ddd-000000000007'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000003'::uuid,
   '11111111-1111-4111-8111-111111111104'::uuid, null,
   'Sudah saya coba 2 minggu di selada, daunnya jelas lebih tebal. Terima kasih resepnya.',
   false, null, now() - interval '72 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000008'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000003'::uuid,
   '11111111-1111-4111-8111-111111111108'::uuid, null,
   'Kalau air cucian berasnya yang pertama atau kedua, Pak? Saya biasanya buang yang pertama.',
   false, null, now() - interval '60 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000009'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000003'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid, 'dddddddd-dddd-4ddd-8ddd-000000000008'::uuid,
   'Yang kedua Bu, yang pertama biasanya masih ada kotoran. Yang kedua sudah cukup keruh.',
   false, null, now() - interval '58 hours'),

  -- Tips mint
  ('dddddddd-dddd-4ddd-8ddd-00000000000a'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000004'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid, null,
   'Betul. Punya saya juga pernah menghabisi seledri di pot yang sama.',
   false, null, now() - interval '100 hours'),
  ('dddddddd-dddd-4ddd-8ddd-00000000000b'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000004'::uuid,
   '11111111-1111-4111-8111-111111111102'::uuid, null,
   'Kalau mau tetap satu wadah, mint-nya ditanam dalam pot kecil lalu pot itu dibenamkan. Akarnya jadi tertahan.',
   false, null, now() - interval '90 hours'),

  -- Pepaya: JAWABAN AI (BR-07 — tidak menghasilkan Trust Score)
  ('dddddddd-dddd-4ddd-8ddd-00000000000c'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000005'::uuid,
   null, null,
   'Buah pepaya yang banyak tapi kecil memang sering disebabkan tanah yang padat dan kurang hara, seperti yang Anda duga. Akar pepaya butuh ruang dan udara; di tanah padat ia tidak mampu menyerap cukup untuk membesarkan semua buah sekaligus.' || chr(10) || chr(10) ||
   'Yang bisa dicoba: gemburkan tanah di lingkar luar tajuk sedalam sekitar 20 cm tanpa melukai akar utama, lalu benamkan kompos atau pupuk kandang matang. Setelah itu, kurangi jumlah buah dengan membuang yang paling kecil dan cacat, sisakan sekitar dua pertiga — sisa buah akan mendapat bagian hara yang lebih besar. Jaga penyiraman tetap merata, karena air yang naik-turun membuat buah berhenti tumbuh lalu berlanjut lagi, dan hasilnya ukuran tidak seragam.' || chr(10) || chr(10) ||
   'Perlu dicatat bahwa ukuran buah juga dipengaruhi jenis bibit. Bila tetangga memakai varietas yang berbeda, perbandingannya tidak sepenuhnya setara.',
   true, 'gemini-3.1-flash-lite', now() - interval '90 minutes'),

  -- Kangkung layu
  ('dddddddd-dddd-4ddd-8ddd-00000000000d'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000006'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid, null,
   'Jangan dicuci dulu sebelum disimpan. Bungkus pangkalnya dengan tisu atau kain lembap, masukkan ke kantong plastik yang dilubangi, baru taruh di rak bawah kulkas. Bisa tahan 4-5 hari.',
   false, null, now() - interval '8 hours'),
  ('dddddddd-dddd-4ddd-8ddd-00000000000e'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000006'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid, null,
   'Cara lain: potong pangkalnya sedikit lalu tegakkan di gelas berisi air 2 cm, seperti bunga. Taruh di tempat sejuk, tidak perlu kulkas.',
   false, null, now() - interval '7 hours'),
  ('dddddddd-dddd-4ddd-8ddd-00000000000f'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000006'::uuid,
   '11111111-1111-4111-8111-111111111102'::uuid, 'dddddddd-dddd-4ddd-8ddd-00000000000d'::uuid,
   'Berhasil, terima kasih. Sekarang sudah hari ketiga masih segar.',
   false, null, now() - interval '3 hours'),

  -- Kutu putih menyebar
  ('dddddddd-dddd-4ddd-8ddd-000000000010'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000008'::uuid,
   '11111111-1111-4111-8111-111111111103'::uuid, null,
   'Pisahkan dulu pot yang kena, minimal 2 meter dari yang sehat. Lalu ikuti langkah yang sama seperti di kiriman Bu Sri.',
   false, null, now() - interval '16 hours'),
  ('dddddddd-dddd-4ddd-8ddd-000000000011'::uuid, 'cccccccc-cccc-4ccc-8ccc-000000000008'::uuid,
   '11111111-1111-4111-8111-111111111106'::uuid, null,
   'Punya saya di Candisari juga mulai ada. Sepertinya memang sedang musimnya.',
   false, null, now() - interval '12 hours')
on conflict (id) do nothing;

-- Jawaban terpilih (hanya komentar warga — invarian F3)
update public.forum_posts set accepted_comment_id = 'dddddddd-dddd-4ddd-8ddd-000000000001'::uuid
 where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'::uuid;
update public.forum_posts set accepted_comment_id = 'dddddddd-dddd-4ddd-8ddd-000000000004'::uuid
 where id = 'cccccccc-cccc-4ccc-8ccc-000000000002'::uuid;
update public.forum_posts set accepted_comment_id = 'dddddddd-dddd-4ddd-8ddd-00000000000d'::uuid
 where id = 'cccccccc-cccc-4ccc-8ccc-000000000006'::uuid;

-- Upvote. Trigger memelihara upvote_count, jadi tidak diisi manual.
insert into public.forum_votes (target_type, target_id, user_id, created_at)
select
  'post'::public.vote_target,
  v.post_id,
  p.id,
  now() - (interval '1 day' * (random() * 5)::int)
from (values
  ('cccccccc-cccc-4ccc-8ccc-000000000001'::uuid, 4),
  ('cccccccc-cccc-4ccc-8ccc-000000000002'::uuid, 7),
  ('cccccccc-cccc-4ccc-8ccc-000000000003'::uuid, 8),
  ('cccccccc-cccc-4ccc-8ccc-000000000004'::uuid, 5),
  ('cccccccc-cccc-4ccc-8ccc-000000000005'::uuid, 2),
  ('cccccccc-cccc-4ccc-8ccc-000000000006'::uuid, 6),
  ('cccccccc-cccc-4ccc-8ccc-000000000008'::uuid, 3)
) as v (post_id, voters)
join lateral (
  select id from public.profiles
   where role = 'member'
     and id in (select id from auth.users where email like '%@example.test')
   order by id
   limit v.voters
) p on true
on conflict do nothing;

insert into public.forum_votes (target_type, target_id, user_id, created_at)
select
  'comment'::public.vote_target,
  v.comment_id,
  p.id,
  now() - (interval '1 day' * (random() * 4)::int)
from (values
  ('dddddddd-dddd-4ddd-8ddd-000000000001'::uuid, 6),
  ('dddddddd-dddd-4ddd-8ddd-000000000003'::uuid, 3),
  ('dddddddd-dddd-4ddd-8ddd-000000000004'::uuid, 8),
  ('dddddddd-dddd-4ddd-8ddd-000000000006'::uuid, 4),
  ('dddddddd-dddd-4ddd-8ddd-000000000009'::uuid, 3),
  ('dddddddd-dddd-4ddd-8ddd-00000000000b'::uuid, 5),
  ('dddddddd-dddd-4ddd-8ddd-00000000000d'::uuid, 7),
  ('dddddddd-dddd-4ddd-8ddd-00000000000e'::uuid, 4),
  ('dddddddd-dddd-4ddd-8ddd-000000000010'::uuid, 3)
) as v (comment_id, voters)
join lateral (
  select id from public.profiles
   where role = 'member'
     and id in (select id from auth.users where email like '%@example.test')
   order by id desc
   limit v.voters
) p on true
on conflict do nothing;

-- ============================================================================
-- 9. Plant Doctor
-- ============================================================================

insert into public.plant_diagnoses (
  id, user_id, mode, image_path, image_hash, context_input,
  condition_name, confidence, cause_summary, steps, prevention,
  sellability, shelf_life_days, observations, handling_notes,
  low_confidence, model, marked_helpful, created_at
) values
  ('eeeeeeee-eeee-4eee-8eee-000000000001'::uuid, '11111111-1111-4111-8111-111111111104'::uuid,
   'disease',
   '11111111-1111-4111-8111-111111111104/contoh-selada-01.jpg', 'contohhash0001',
   '{"plantType": "Selada keriting", "ageWeeks": 3, "growingMedium": "hidroponik", "symptoms": "daun tua menguning dari tepi"}'::jsonb,
   'Kekurangan kalium (gejala awal)', 0.780,
   'Pola menguning yang dimulai dari tepi daun tua dan merambat ke tengah umumnya mengarah pada kalium yang tidak terserap. Pada hidroponik, penyebab tersering bukan kadar nutrisinya kurang, melainkan pH larutan terlalu tinggi sehingga kalium sulit diambil akar.',
   '[{"order": 1, "action": "Ukur pH larutan nutrisi, lalu turunkan ke kisaran 5,8-6,2 bila lebih tinggi.", "materials": ["alat ukur pH", "cairan penurun pH"], "timing": "Hari ini"},
     {"order": 2, "action": "Buang dan ganti larutan nutrisi dengan yang baru pada kisaran 800-900 ppm.", "materials": ["nutrisi AB mix", "air bersih"], "timing": "Hari ini, setelah pH disetel"},
     {"order": 3, "action": "Potong daun yang sudah mengering lebih dari separuh di pangkalnya.", "materials": ["gunting bersih"], "timing": "Besok, setelah tanaman pulih sehari"}]'::jsonb,
   'Periksa pH setiap kali mengganti larutan, dan catat angkanya. Pergeseran pH biasanya bertahap, jadi akan terlihat sebelum menimbulkan gejala.',
   null, null, null, null,
   false, 'gemini-3.1-flash-lite', true, now() - interval '30 hours'),

  ('eeeeeeee-eeee-4eee-8eee-000000000002'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'disease',
   '11111111-1111-4111-8111-111111111101/contoh-cabai-01.jpg', 'contohhash0002',
   '{"plantType": "Cabai rawit", "ageWeeks": 14, "growingMedium": "pot", "symptoms": "kutu putih di bawah daun, ada semut"}'::jsonb,
   'Serangan kutu kebul (Bemisia tabaci)', 0.860,
   'Kumpulan serangga putih kecil di bawah daun disertai lapisan lengket dan lalu-lalang semut adalah tanda kutu kebul. Semut tidak merusak tanaman, tetapi melindungi kutu dari pemangsa alaminya sehingga populasinya cepat naik.',
   '[{"order": 1, "action": "Potong dan buang jauh daun yang paling padat kutunya. Jangan dimasukkan ke kompos.", "materials": ["gunting", "kantong tertutup"], "timing": "Hari ini"},
     {"order": 2, "action": "Semprot larutan sabun cuci piring 1 sendok teh per 1 liter air, khusus ke permukaan bawah daun.", "materials": ["sabun cuci piring", "air", "sprayer"], "timing": "Sore ini setelah jam 4"},
     {"order": 3, "action": "Oles pangkal pot dengan kapur sirih untuk memutus jalur semut.", "materials": ["kapur sirih"], "timing": "Hari ini"}]'::jsonb,
   'Ulangi penyemprotan setiap 3 hari selama 2 minggu, dan periksa bawah daun sekali seminggu. Kutu kebul paling mudah ditangani saat populasinya masih sedikit.',
   null, null, null, null,
   false, 'gemini-3.1-flash-lite', true, now() - interval '55 hours'),

  -- Keyakinan rendah: TIDAK ADA diagnosis (DOC-05, invarian D1)
  ('eeeeeeee-eeee-4eee-8eee-000000000003'::uuid, '11111111-1111-4111-8111-111111111108'::uuid,
   'disease',
   '11111111-1111-4111-8111-111111111108/contoh-terong-01.jpg', 'contohhash0003',
   '{"plantType": "Terong", "growingMedium": "polybag", "symptoms": "bunga rontok"}'::jsonb,
   null, 0.410, null, null, null,
   null, null, null, null,
   true, 'gemini-3.1-flash-lite', null, now() - interval '70 minutes'),

  ('eeeeeeee-eeee-4eee-8eee-000000000004'::uuid, '11111111-1111-4111-8111-111111111101'::uuid,
   'harvest_quality',
   '11111111-1111-4111-8111-111111111101/contoh-panen-cabai.jpg', 'contohhash0004',
   '{"plantType": "Cabai rawit"}'::jsonb,
   null, 0.910, null, null, null,
   'layak_jual', 7,
   '["Warna merah merata, tidak ada bercak hitam.", "Tangkai masih hijau dan menempel kuat.", "Kulit kencang, tidak ada bagian yang mengkerut.", "Tidak terlihat lubang bekas serangga."]'::jsonb,
   '["Simpan tanpa dicuci di wadah berlubang, jangan di plastik tertutup.", "Pisahkan buah yang tangkainya sudah lepas; itu yang paling cepat rusak."]'::jsonb,
   false, 'gemini-3.1-flash-lite', true, now() - interval '2 days'),

  ('eeeeeeee-eeee-4eee-8eee-000000000005'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   'harvest_quality',
   '11111111-1111-4111-8111-111111111107/contoh-pepaya-01.jpg', 'contohhash0005',
   null,
   null, 0.720, null, null, null,
   'layak_dengan_catatan', 4,
   '["Sebagian kulit sudah menguning lebih dari separuh — matang lebih cepat dari sisanya.", "Ada satu memar sebesar koin di sisi bawah.", "Ukuran tidak seragam antar-buah."]'::jsonb,
   '["Jual yang sudah menguning lebih dulu, jangan dicampur dalam satu kemasan.", "Sebutkan memar itu di deskripsi supaya pembeli tidak kecewa."]'::jsonb,
   false, 'gemini-3.1-flash-lite', null, now() - interval '4 days')
on conflict (id) do nothing;

-- Kiriman forum yang dibuat dari diagnosis (DOC-07)
update public.forum_posts
   set diagnosis_id = 'eeeeeeee-eeee-4eee-8eee-000000000003'::uuid
 where id = 'cccccccc-cccc-4ccc-8ccc-000000000007'::uuid;

-- ============================================================================
-- 10. Ulasan & reputasi
-- ============================================================================

-- Trigger reviews_check_eligibility memeriksa status transaksi; keduanya
-- sudah `completed`, jadi lolos.
insert into public.reviews (
  transaction_id, reviewer_id, reviewee_id, honesty_rating, quality_rating,
  body, ai_advice_helpful, created_at
) values
  -- (E) ubi jalar
  ('44444444-4444-4444-8444-00000000000e'::uuid,
   '11111111-1111-4111-8111-111111111102'::uuid, '11111111-1111-4111-8111-111111111103'::uuid,
   5, 5, 'Ubinya manis dan ukurannya seperti di foto. Pak Dedi juga sabar menunggu saya ambil.',
   null, now() - interval '16 days'),
  -- (F) barter pepaya-cabai
  ('44444444-4444-4444-8444-00000000000f'::uuid,
   '11111111-1111-4111-8111-111111111101'::uuid, '11111111-1111-4111-8111-111111111107'::uuid,
   5, 4, 'Pepayanya bagus, satu buah agak terlalu matang tapi masih layak. Barternya lancar.',
   true, now() - interval '12 days')
on conflict do nothing;

-- Peristiwa Trust Score tambahan, untuk menunjukkan riwayat yang bervariasi.
insert into public.trust_score_events (
  user_id, source, component, delta, reason, ref_type, ref_id, created_at
) values
  -- (E) ubi jalar: Pak Dedi (penjual) dan Rizky (pembeli)
  ('11111111-1111-4111-8111-111111111103'::uuid, 'transaction_completed', 'honesty', 2,
   'Transaksi selesai dengan baik', 'transaction',
   '44444444-4444-4444-8444-00000000000e'::uuid, now() - interval '17 days'),
  ('11111111-1111-4111-8111-111111111102'::uuid, 'transaction_completed', 'honesty', 2,
   'Transaksi selesai dengan baik', 'transaction',
   '44444444-4444-4444-8444-00000000000e'::uuid, now() - interval '17 days'),
  -- (F) barter pepaya-cabai: Bayu (penjual) dan Bu Sri (pembeli)
  ('11111111-1111-4111-8111-111111111101'::uuid, 'transaction_completed', 'honesty', 2,
   'Transaksi selesai dengan baik', 'transaction',
   '44444444-4444-4444-8444-00000000000f'::uuid, now() - interval '13 days'),
  ('11111111-1111-4111-8111-111111111107'::uuid, 'transaction_completed', 'honesty', 2,
   'Transaksi selesai dengan baik', 'transaction',
   '44444444-4444-4444-8444-00000000000f'::uuid, now() - interval '13 days'),
  -- Contoh penalti keterlambatan: pengantaran (D) sudah melewati jadwalnya
  -- dan masih berstatus `in_transit`.
  ('11111111-1111-4111-8111-111111111105'::uuid, 'late_delivery', 'honesty', -5,
   'Pengantaran melewati jadwal yang disepakati', 'transaction',
   '44444444-4444-4444-8444-00000000000d'::uuid, now() - interval '1 hour'),
  -- Jawaban terpilih Pak Dedi
  ('11111111-1111-4111-8111-111111111103'::uuid, 'forum_accepted_answer', 'education', 4,
   'Jawaban ditandai sebagai jawaban terpilih', 'forum_comment',
   'dddddddd-dddd-4ddd-8ddd-000000000001'::uuid, now() - interval '27 hours'),
  ('11111111-1111-4111-8111-111111111103'::uuid, 'forum_accepted_answer', 'education', 4,
   'Jawaban ditandai sebagai jawaban terpilih', 'forum_comment',
   'dddddddd-dddd-4ddd-8ddd-000000000004'::uuid, now() - interval '50 hours'),
  ('11111111-1111-4111-8111-111111111101'::uuid, 'forum_accepted_answer', 'education', 4,
   'Jawaban ditandai sebagai jawaban terpilih', 'forum_comment',
   'dddddddd-dddd-4ddd-8ddd-00000000000d'::uuid, now() - interval '6 hours');

-- ============================================================================
-- 11. Notifikasi & moderasi
-- ============================================================================

insert into public.notifications (user_id, kind, title, body, link_path, read_at, created_at) values
  ('11111111-1111-4111-8111-111111111103'::uuid, 'transaction_action',
   'Kesepakatan menunggu persetujuan Anda', 'Bu Wati sudah menyetujui. Tinggal persetujuan Anda.',
   '/transaksi/44444444-4444-4444-8444-00000000000b', null, now() - interval '20 hours'),
  ('11111111-1111-4111-8111-111111111101'::uuid, 'payment_received',
   'Pembayaran diterima dan ditahan Tanera', 'Dana diteruskan setelah pembeli mengonfirmasi penerimaan.',
   '/transaksi/44444444-4444-4444-8444-00000000000c', now() - interval '1 day', now() - interval '2 days'),
  ('11111111-1111-4111-8111-111111111101'::uuid, 'weather_alert',
   'Hujan terdeteksi di rute pengantaran', 'Ada saran pengemasan untuk pengantaran Anda hari ini.',
   '/transaksi/44444444-4444-4444-8444-00000000000c', null, now() - interval '20 hours'),
  ('11111111-1111-4111-8111-111111111104'::uuid, 'delivery_update',
   'Pesanan Anda sedang dalam perjalanan', null,
   '/transaksi/44444444-4444-4444-8444-00000000000d', null, now() - interval '3 hours'),
  ('11111111-1111-4111-8111-111111111105'::uuid, 'barter_offer',
   'Penawaran barter baru dari Bayu', '3 kg Pisang kepok untuk 2 kg Telur ayam kampung.',
   '/transaksi/44444444-4444-4444-8444-000000000010', now() - interval '4 hours', now() - interval '5 hours'),
  ('11111111-1111-4111-8111-111111111107'::uuid, 'forum_reply',
   'Ada balasan baru di kiriman Anda', 'Pak Dedi menjawab pertanyaan Anda tentang pepaya.',
   '/forum/cccccccc-cccc-4ccc-8ccc-000000000005', null, now() - interval '90 minutes'),
  ('11111111-1111-4111-8111-111111111107'::uuid, 'forum_ai_answer',
   'Pertanyaan Anda mendapat jawaban awal dari AI', 'Warga lain masih dipersilakan melengkapi.',
   '/forum/cccccccc-cccc-4ccc-8ccc-000000000005', null, now() - interval '90 minutes'),
  ('11111111-1111-4111-8111-111111111103'::uuid, 'forum_reply',
   'Jawaban Anda dipilih sebagai jawaban terbaik', 'Pada kiriman tentang kutu putih di cabai.',
   '/forum/cccccccc-cccc-4ccc-8ccc-000000000002', now() - interval '1 day', now() - interval '50 hours'),
  ('11111111-1111-4111-8111-111111111102'::uuid, 'new_message',
   'Pesan baru dari Maya', 'Bisa, saya di rumah sampai jam 7.',
   '/obrolan/bbbbbbbb-bbbb-4bbb-8bbb-000000000001', null, now() - interval '2 hours');

insert into public.reports (
  reporter_id, target_type, target_id, reason, status, created_at
) values
  ('11111111-1111-4111-8111-111111111106'::uuid, 'forum_comment',
   'dddddddd-dddd-4ddd-8ddd-000000000011'::uuid,
   'Bukan laporan serius — baris ini hanya untuk mengisi antrean moderasi di pengembangan.',
   'open', now() - interval '6 hours')
on conflict do nothing;

-- ============================================================================
-- 12. Pemakaian AI
-- ============================================================================

insert into public.ai_usage_logs (
  user_id, feature, model, input_tokens, output_tokens, latency_ms,
  estimated_cost_idr, ok, error_code, created_at
)
select
  v.user_id,
  v.feature,
  'gemini-3.1-flash-lite',
  v.input_tokens,
  v.output_tokens,
  v.latency,
  v.cost,
  v.ok,
  v.error_code,
  now() - (interval '1 hour' * g.n * 6)
from (values
  ('11111111-1111-4111-8111-111111111104'::uuid, 'plant_doctor',     1420, 380, 6200, 42, true,  null),
  ('11111111-1111-4111-8111-111111111101'::uuid, 'plant_doctor',     1380, 410, 5800, 41, true,  null),
  ('11111111-1111-4111-8111-111111111108'::uuid, 'plant_doctor',     1450, 120, 5100, 36, true,  null),
  ('11111111-1111-4111-8111-111111111107'::uuid, 'barter_arbiter',    620, 180, 2400, 14, true,  null),
  ('11111111-1111-4111-8111-111111111101'::uuid, 'barter_arbiter',    590, 165, 2200, 13, true,  null),
  (null,                                          'logistics_advice',  740, 210, 3100, 17, true,  null),
  (null,                                          'forum_assistant',  1180, 520, 7400, 48, true,  null),
  ('11111111-1111-4111-8111-111111111105'::uuid, 'listing_quality',  1320, 260, 4600, 35, true,  null),
  -- Contoh kegagalan validasi skema
  ('11111111-1111-4111-8111-111111111108'::uuid, 'plant_doctor',     1400, 290, 6900, 39, false, 'SCHEMA_INVALID'),
  -- Contoh permintaan yang ditolak pembatasan laju
  ('11111111-1111-4111-8111-111111111104'::uuid, 'plant_doctor',        0,   0,   12,  0, false, 'RATE_LIMITED')
) as v (user_id, feature, input_tokens, output_tokens, latency, cost, ok, error_code)
cross join generate_series(0, 2) as g (n);

-- ============================================================================
-- 12b. Stok ditahan untuk transaksi terkunci yang belum diterima (BR-08)
-- ============================================================================

-- sign_agreement() menahan stok saat kesepakatan terkunci. Transaksi seed
-- dibuat langsung tanpa fungsi itu, jadi penahanannya disusulkan di sini.
update public.listings l
   set quantity_reserved = l.quantity_reserved + held.qty
  from (
    select t.listing_id, sum(t.quantity) as qty
      from public.transactions t
     where t.quantity is not null
       and t.status in ('agreement_signed', 'awaiting_payment', 'paid_in_escrow',
                        'preparing', 'in_transit', 'arrived')
     group by t.listing_id
  ) held
 where l.id = held.listing_id;

-- ============================================================================
-- 13. Hitung ulang turunan
-- ============================================================================

-- Trust Score, lencana, dan jumlah transaksi diturunkan dari data di atas.
select public.recompute_trust_score(id) from public.profiles;

-- Weekly Hits dihitung dari forum_votes.
select public.refresh_forum_weekly_hits();

commit;

-- ============================================================================
-- Ringkasan
-- ============================================================================

do $$
declare
  v record;
begin
  select
    (select count(*) from public.profiles) as profiles,
    (select count(*) from public.categories) as categories,
    (select count(*) from public.listings) as listings,
    (select count(*) from public.inventory_items) as inventory,
    (select count(*) from public.transactions) as transactions,
    (select count(*) from public.agreements) as agreements,
    (select count(*) from public.escrow_ledger) as ledger_entries,
    (select count(*) from public.deliveries) as deliveries,
    (select count(*) from public.chat_messages) as messages,
    (select count(*) from public.forum_posts) as posts,
    (select count(*) from public.forum_comments) as comments,
    (select count(*) from public.forum_votes) as votes,
    (select count(*) from public.plant_diagnoses) as diagnoses,
    (select count(*) from public.reviews) as reviews,
    (select count(*) from public.notifications) as notifications
  into v;

  raise notice '';
  raise notice 'Seed Tanera selesai.';
  raise notice '  profil=%  kategori=%  listing=%  inventaris=%', v.profiles, v.categories, v.listings, v.inventory;
  raise notice '  transaksi=%  kesepakatan=%  entri buku besar=%  pengantaran=%', v.transactions, v.agreements, v.ledger_entries, v.deliveries;
  raise notice '  pesan=%  kiriman forum=%  komentar=%  upvote=%', v.messages, v.posts, v.comments, v.votes;
  raise notice '  diagnosis=%  ulasan=%  notifikasi=%', v.diagnoses, v.reviews, v.notifications;
  raise notice '';
  raise notice 'Masuk dengan salah satu email berikut, kata sandi: tanera123';
  raise notice '  sri.contoh@example.test     supplier cabai, transaksi aktif + saran cuaca';
  raise notice '  rizky.contoh@example.test   pembeli, punya transaksi selesai dan ulasan';
  raise notice '  dedi.contoh@example.test    Trust Score tertinggi, aktif di forum';
  raise notice '  bayu.contoh@example.test    pelaku barter';
  raise notice '  maya.contoh@example.test    hidroponik, punya diagnosis Plant Doctor';
  raise notice '  moderator@example.test      moderator, ada 1 laporan terbuka';
  raise notice '';
end;
$$;
