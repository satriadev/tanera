-- ============================================================================
-- Hak akses peran Data API: anon, authenticated, service_role.
--
-- Migration ini TIDAK menambah tabel, kolom, atau kebijakan RLS. Isinya
-- hanya memberi hak akses tabel yang sudah ada — jadi tidak ada permukaan
-- baru yang terbuka tanpa izin RLS.
--
-- MENGAPA MIGRASI INI PERLU
--
-- Sampai migrasi ini, tidak satu pun dari 21 migrasi sebelumnya memuat
-- satu pun `grant`. RLS selalu menyala di setiap tabel, tetapi RLS hanya
-- satu lapis: tanpa hak akses tabel, Postgres menjawab
--
--     42501 permission denied for table categories
--     hint: Grant the required privileges ... GRANT SELECT ON public.categories TO anon;
--
-- Artinya kebijakan RLS tidak pernah sempat dievaluasi. Di project Supabase
-- yang dikonfigurasi normal, hal ini tidak terjadi karena peran `postgres`
-- membawa default privilege yang otomatis memberi akses ke `anon`,
-- `authenticated`, dan `service_role` — itulah yang dikendalikan oleh
-- `auto_expose_new_tables` di supabase/config.toml. Di project ini default
-- itu tidak berlaku, kemungkinan besar karena migrasi masuk lewat
-- connection pooler dengan identitas `postgres.<project-ref>`, bukan
-- peran `postgres`.
--
-- Akibatnya bukan hanya tampilan yang rusak: peran `service_role` pun
-- ditolak, sehingga `lib/supabase/admin.ts` pada app/api/cron/* dan
-- app/api/webhooks/* akan gagal total — termasuk cron pelepasan escrow
-- 72 jam, yang karena itu tidak boleh bocor.
--
-- PRINSIP YANG DIPAKAI
--
-- 1. Hak akses TIDAK PERNAH lebih longgar dari RLS. Tabel tanpa kebijakan
--    yang cocok tetap tidak dapat diakses — RLS menolak, bukan grant.
-- 2. `anon` hanya `SELECT`. Tidak ada satu pun INSERT/UPDATE/DELETE untuk
--    peran tanpa sesi.
-- 3. Tabel yang hanya punya policy `for select` hanya dapat `SELECT`.
--    Tahapannya harus naik lewat fungsi Postgres, bukan lewat UPDATE.
-- 4. `user_private_locations` sengaja TIDAK dapat `SELECT`. Koordinat presisi
--    hanya keluar lewat `get_own_location()`, supaya tidak pernah bocor
--    ke klien.
-- 5. Hak akses fungsi sudah diatur di 20261003002000_functions.sql.
--    Yang ditambahkan di sini hanya `usage on type`, tanpa itu `grant execute`
--    pada fungsi yang menerima enum akan gagal.
-- 6. `default privileges` di bagian terakhir mencegah migration berikutnya
--    mengulang bug yang sama.
-- ============================================================================

set search_path = public, extensions;  -- wajib di tiap migrasi, lihat DATABASE.md §1.3


-- ───────────────────────────────────────────────────────────────────────────
-- Skema & tipe
--
-- Tanpa `usage on type`, sebuah kolom bertipe enum atau fungsi yang
-- menerima enum akan menolak dipanggil meski tabelnya sudah di-grant.
-- PostgreSQL memeriksa hak akses tipe secara terpisah dari tabelnya.
-- ───────────────────────────────────────────────────────────────────────────

grant usage on schema public to anon, authenticated, service_role;

grant usage on type
  public.agreement_state,
  public.app_role,
  public.barter_recommendation_kind,
  public.barter_verdict,
  public.chat_message_kind,
  public.delivery_direction,
  public.delivery_method,
  public.delivery_status,
  public.diagnosis_mode,
  public.escrow_state,
  public.forum_post_kind,
  public.forum_post_state,
  public.harvest_sellability,
  public.ledger_entry_kind,
  public.listing_status,
  public.listing_unit,
  public.notification_kind,
  public.payment_status,
  public.report_status,
  public.report_target,
  public.trade_mode,
  public.transaction_status,
  public.transaction_type,
  public.trust_component,
  public.trust_event_source,
  public.vote_target
to anon, authenticated, service_role;


-- ───────────────────────────────────────────────────────────────────────────
-- anon — pengguna tanpa sesi
--
-- Hanya tabel yang kebijakannya memang terbuka untuk umum, yaitu yang
-- policy-nya tanpa `to authenticated` (jadi berlaku ke PUBLIC) plus
-- `listings_select_active_anon`.
--
-- Daftar ini pendek dengan sengaja. Katalog, foto panen, dan halaman profil
-- publik adalah satu-satunya hal yang boleh dibaca orang yang belum masuk.
-- ───────────────────────────────────────────────────────────────────────────

grant select on
  public.badges,
  public.categories,
  public.listing_images,
  public.listings,
  public.profiles,
  public.reviews,
  public.user_badges
to anon;


-- ───────────────────────────────────────────────────────────────────────────
-- authenticated — warga yang sudah punya sesi
--
-- grant-nya mengikuti policy per tabel, dikelompokkan per perintah supaya
-- mudah dibandingkan dengan 20261003000400 sampai 01900.
-- ───────────────────────────────────────────────────────────────────────────

-- Hanya-baca. Di sinilah tabel yang tidak boleh pernah dimanipulasi langsung:
-- buku besar escrow, jejak peristiwa, dan pengantaran. Semuanya naik tahap
-- lewat fungsi (hold_escrow, advance_delivery, confirm_receipt), bukan lewat
-- UPDATE — jadi `for select` satu-satunya adalah batas yang benar.
grant select on
  public.agreement_signatures,
  public.agreements,
  public.badges,
  public.barter_offer_items,
  public.barter_offers,
  public.categories,
  public.chat_messages,
  public.chat_threads,
  public.deliveries,
  public.delivery_events,
  public.escrow_ledger,
  public.feature_flags,
  public.forum_comments,
  public.forum_posts,
  public.forum_votes,
  public.inventory_items,
  public.listing_images,
  public.listings,
  public.logistics_advices,
  public.notification_preferences,
  public.notifications,
  public.payments,
  public.plant_diagnoses,
  public.price_references,
  public.profiles,
  public.reports,
  public.reviews,
  public.transaction_events,
  public.transactions,
  public.trust_score_events,
  public.user_badges,
  public.weather_snapshots
to authenticated;

grant insert on
  public.agreement_signatures,
  public.agreements,
  public.barter_offer_items,
  public.barter_offers,
  public.chat_messages,
  public.chat_threads,
  public.forum_comments,
  public.forum_posts,
  public.forum_votes,
  public.inventory_items,
  public.listing_images,
  public.listings,
  public.notification_preferences,
  public.plant_diagnoses,
  public.profiles,
  public.reports,
  public.reviews,
  public.transactions,
  public.user_private_locations
to authenticated;

grant update on
  public.agreements,
  public.barter_offer_items,
  public.barter_offers,
  public.chat_threads,
  public.forum_comments,
  public.forum_posts,
  public.inventory_items,
  public.listing_images,
  public.listings,
  public.logistics_advices,
  public.notification_preferences,
  public.notifications,
  public.plant_diagnoses,
  public.profiles,
  public.reports,
  public.transactions,
  public.user_private_locations
to authenticated;

grant delete on
  public.barter_offer_items,
  public.forum_comments,
  public.forum_posts,
  public.forum_votes,
  public.inventory_items,
  public.listing_images,
  public.listings,
  public.notification_preferences,
  public.notifications,
  public.plant_diagnoses,
  public.user_private_locations
to authenticated;


-- ───────────────────────────────────────────────────────────────────────────
-- Tabel yang TIDAK diberi ke anon maupun authenticated
--
-- ai_usage_logs — RLS menyala tanpa satu pun kebijakan, jadi penolakannya
-- sudah lengkap di lapisan RLS. Pemberian hak akses di sini tidak akan
-- mengubah apa pun; sengaja dibiarkan kosong agar catatan pemakaian AI
-- tidak bocor ke sesi warga. Hanya service_role yang membacanya, lewat
-- 20261003001900_moderation.sql.
--
-- user_private_locations — dapat INSERT/UPDATE/DELETE di atas, tetapi
-- TIDAK dapat SELECT. Koordinat presisi hanya keluar lewat
-- get_own_location(); inilah yang mencegah lokasi bocor ke klien.
-- ───────────────────────────────────────────────────────────────────────────


-- ───────────────────────────────────────────────────────────────────────────
-- service_role — cron & webhook
--
-- Peran ini sudah punya BYPASSRLS, jadi RLS tidak restrain-nya. Yang
-- hilang hanyalah hak akses tabel. Dipakai lib/supabase/admin.ts dan
-- HANYA dari app/api/cron/* serta app/api/webhooks/*.
-- ───────────────────────────────────────────────────────────────────────────

grant all on
  public.agreement_signatures,
  public.agreements,
  public.ai_usage_logs,
  public.badges,
  public.barter_offer_items,
  public.barter_offers,
  public.categories,
  public.chat_messages,
  public.chat_threads,
  public.deliveries,
  public.delivery_events,
  public.escrow_ledger,
  public.feature_flags,
  public.forum_comments,
  public.forum_posts,
  public.forum_votes,
  public.inventory_items,
  public.listing_images,
  public.listings,
  public.logistics_advices,
  public.notification_preferences,
  public.notifications,
  public.payments,
  public.plant_diagnoses,
  public.price_references,
  public.profiles,
  public.reports,
  public.reviews,
  public.transaction_events,
  public.transactions,
  public.trust_score_events,
  public.user_badges,
  public.user_private_locations,
  public.weather_snapshots
to service_role;

-- Lima tabel ini memakai bigserial, jadi butuh hak akses sekuensnya juga.
-- Urutan kronologisnya sengaja terbaca langsung pada nilai id — bukan
-- uuid — supaya buku besar escrow dapat diaudit (lihat 20261003001200_escrow.sql).
grant usage, select on sequence
  public.ai_usage_logs_id_seq,
  public.delivery_events_id_seq,
  public.escrow_ledger_id_seq,
  public.transaction_events_id_seq,
  public.trust_score_events_id_seq
to service_role;

-- Tampilan materialisasi mingguan. Matview tidak bisa punya policy RLS,
-- jadi satu-satunya penjaga untuk membacanya adalah grant di sini.
grant select on public.forum_weekly_hits to authenticated;


-- ───────────────────────────────────────────────────────────────────────────
-- Default privileges — cegah migration berikutnya mengulang bug ini
--
-- Berlaku untuk objek yang dibuat setelah baris-baris di atas, oleh peran
-- yang menjalankan migration ini saja.
--
-- `anon` sengaja hanya mendapat SELECT: bila tabel baru nanti lupa
-- memberi policy, peran tanpa sesi tetap tidak akan bisa menulis apa pun
-- ke sana. RLS tetap menjadi penjaga sebenarnya — tabel tanpa policy
-- tetap menolak semua orang, termasuk service_role yang punya BYPASSRLS.
-- ───────────────────────────────────────────────────────────────────────────

alter default privileges in schema public
  grant select on tables to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to anon, authenticated, service_role;
alter default privileges in schema public
  grant usage on types to anon, authenticated, service_role;
