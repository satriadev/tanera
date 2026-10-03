-- ============================================================================
-- Enum domain.
--
-- Nilainya harus sama persis dengan konstanta di `types/domain.ts`. Setelah
-- migrasi ini dijalankan, jalankan `npm run db:types` agar TypeScript
-- menurunkan tipenya dari sini, bukan dari daftar yang ditulis tangan.
--
-- Menambah nilai: `alter type ... add value '...'` di migrasi BARU.
-- Jangan pernah mengedit berkas ini setelah masuk `main`.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- --- Peran -------------------------------------------------------------------
-- `dispute_admin` belum ada: modul sengketa di luar lingkup pengembangan saat
-- ini. Menambahkannya nanti = `alter type ... add value` di migrasi baru.
create type public.app_role as enum ('member', 'moderator');

-- --- Katalog -----------------------------------------------------------------
create type public.trade_mode as enum ('sell', 'barter', 'both');

create type public.listing_status as enum (
  'draft',
  'active',
  'paused',
  'sold_out',
  'archived'
);

-- Satuan sengaja enum, bukan text: memberi tipe union di `types/database.ts`
-- dan menolak satuan karangan di tingkat database.
create type public.listing_unit as enum (
  'kg',
  'gram',
  'ikat',
  'buah',
  'butir',
  'liter',
  'pot'
);

-- --- Transaksi ---------------------------------------------------------------
create type public.transaction_type as enum ('sale', 'barter');

-- Tanpa `disputed` dan `refunded`: modul sengketa di luar lingkup saat ini,
-- sehingga satu-satunya jalan keluar dari dana yang sudah ditahan adalah
-- pelepasan. Konsekuensinya dicatat di SPEC.md §3 dan DATABASE.md §4.4.
create type public.transaction_status as enum (
  'negotiating',
  'agreement_pending',
  'agreement_signed',
  'awaiting_payment',
  'paid_in_escrow',
  'preparing',
  'in_transit',
  'arrived',
  'received',
  'completed',
  'cancelled'
);

create type public.agreement_state as enum (
  'draft',
  'pending_signatures',
  'locked',
  'superseded',
  'cancelled'
);

-- --- Escrow ------------------------------------------------------------------
create type public.escrow_state as enum (
  'none',
  'awaiting_payment',
  'held',
  'released'
);

create type public.ledger_entry_kind as enum (
  'hold',
  'release',
  'fee',
  'balance_hold',
  'balance_release'
);

-- Status di sisi PAYMENT GATEWAY, bukan jalur escrow Tanera. `refunded` tetap
-- ada karena gateway dapat mengembalikan pembayaran secara independen (mis.
-- pembatalan di sisi penyedia) — itu kejadian yang perlu dapat dicatat
-- meskipun Tanera sendiri belum punya alur pengembalian dana.
create type public.payment_status as enum (
  'pending',
  'paid',
  'failed',
  'expired',
  'refunded'
);

-- --- Pengantaran -------------------------------------------------------------
-- Urutan nilai di bawah adalah urutan tahap pada tracking bar.
create type public.delivery_status as enum (
  'awaiting_confirmation',
  'preparing',
  'in_transit',
  'arrived',
  'received'
);

create type public.delivery_method as enum ('seller_delivery', 'buyer_pickup');

-- Barter punya dua arah pengantaran; jual-beli hanya satu.
create type public.delivery_direction as enum (
  'supplier_to_buyer',
  'buyer_to_supplier'
);

-- --- Barter ------------------------------------------------------------------
create type public.barter_verdict as enum (
  'balanced',
  'favors_supplier',
  'favors_buyer',
  'unbalanced'
);

create type public.barter_recommendation_kind as enum (
  'adjust_quantity',
  'add_item',
  'balance_payment',
  'none'
);

-- --- Obrolan -----------------------------------------------------------------
create type public.chat_message_kind as enum ('text', 'image', 'system', 'agreement');

-- --- Forum -------------------------------------------------------------------
create type public.forum_post_kind as enum ('tip', 'question');

create type public.forum_post_state as enum (
  'open',
  'answered_by_community',
  'answered_by_ai',
  'closed'
);

create type public.vote_target as enum ('post', 'comment');

-- --- Plant Doctor ------------------------------------------------------------
create type public.diagnosis_mode as enum ('disease', 'harvest_quality');

create type public.harvest_sellability as enum (
  'layak_jual',
  'layak_dengan_catatan',
  'tidak_disarankan'
);

-- --- Reputasi ----------------------------------------------------------------
create type public.trust_component as enum ('honesty', 'quality', 'education');

create type public.trust_event_source as enum (
  'transaction_completed',
  'transaction_cancelled',
  'review_received',
  'late_delivery',
  'forum_accepted_answer',
  'forum_upvote_received',
  'manual_adjustment'
);

-- --- Notifikasi & moderasi ---------------------------------------------------
create type public.notification_kind as enum (
  'transaction_action',
  'agreement_signed',
  'payment_received',
  'escrow_released',
  'delivery_update',
  'new_message',
  'barter_offer',
  'forum_reply',
  'forum_ai_answer',
  'weather_alert',
  'badge_earned'
);

create type public.report_target as enum (
  'listing',
  'forum_post',
  'forum_comment',
  'user'
);

create type public.report_status as enum ('open', 'actioned', 'dismissed');
