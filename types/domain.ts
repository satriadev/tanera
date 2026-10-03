/**
 * Tipe domain yang dipakai lebih dari satu fitur.
 *
 * Sementara ditulis tangan karena skema database belum ada. Setelah migrasi
 * pertama dijalankan, tipe-tipe ini diturunkan dari `types/database.ts`:
 *
 *   import type { Database } from "./database";
 *   export type TradeMode = Database["public"]["Enums"]["trade_mode"];
 *
 * Nilainya harus sama persis dengan enum Postgres di SPEC.md §8.
 * Tipe milik satu fitur tinggal di `features/<nama>/types.ts`.
 */

/* --- Katalog ------------------------------------------------------------- */

export const TRADE_MODES = ["sell", "barter", "both"] as const;
export type TradeMode = (typeof TRADE_MODES)[number];

export const LISTING_STATUSES = [
  "draft",
  "active",
  "paused",
  "sold_out",
  "archived",
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

/* --- Transaksi ----------------------------------------------------------- */

export const TRANSACTION_TYPES = ["sale", "barter"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = [
  "negotiating",
  "agreement_pending",
  "agreement_signed",
  "awaiting_payment",
  "paid_in_escrow",
  "preparing",
  "in_transit",
  "arrived",
  "received",
  "completed",
  "cancelled",
  // Tanpa `disputed`/`refunded`: modul sengketa di luar lingkup saat ini.
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const ESCROW_STATES = [
  "none",
  "awaiting_payment",
  "held",
  // `released` adalah SATU-SATUNYA jalan keluar dari `held` selama modul
  // sengketa belum ada — tidak ada `refunded`. Lihat SPEC.md §3.
  "released",
] as const;
export type EscrowState = (typeof ESCROW_STATES)[number];

/* --- Pengantaran --------------------------------------------------------- */

/** Urutan array ini adalah urutan tahap pada tracking bar. */
export const DELIVERY_STATUSES = [
  "awaiting_confirmation",
  "preparing",
  "in_transit",
  "arrived",
  "received",
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_METHODS = ["seller_delivery", "buyer_pickup"] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

/* --- Reputasi ------------------------------------------------------------ */

export const BADGE_CODES = [
  "new_resident",
  "trusted_neighbor",
  "community_pillar",
  "knowledge_keeper",
  "fair_barter_partner",
] as const;
export type BadgeCode = (typeof BADGE_CODES)[number];

export const APP_ROLES = ["member", "moderator"] as const;
export type AppRole = (typeof APP_ROLES)[number];

/* --- Forum --------------------------------------------------------------- */

export const FORUM_POST_KINDS = ["tip", "question"] as const;
export type ForumPostKind = (typeof FORUM_POST_KINDS)[number];

export const FORUM_POST_STATES = [
  "open",
  "answered_by_community",
  "answered_by_ai",
  "closed",
] as const;
export type ForumPostState = (typeof FORUM_POST_STATES)[number];

/* --- Barter -------------------------------------------------------------- */

export const BARTER_VERDICTS = [
  "balanced",
  "favors_supplier",
  "favors_buyer",
  "unbalanced",
] as const;
export type BarterVerdict = (typeof BARTER_VERDICTS)[number];

/* --- Lintas-fitur -------------------------------------------------------- */

/** Titik yang sudah di-snap grid. Satu-satunya bentuk koordinat yang boleh ke klien. */
export type ApproxPoint = {
  lat: number;
  lng: number;
};

/** Identitas ringkas untuk ditampilkan di kartu, baris forum, dan header obrolan. */
export type UserSummary = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  trustScore: number;
  badges: BadgeCode[];
  areaLabel: string | null;
};
