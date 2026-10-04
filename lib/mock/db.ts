import "server-only";

import type { Tables } from "@/types/database";
import type { TransactionStatus } from "@/types/domain";

import { seedMockDb } from "./seed";

/**
 * Database tiruan untuk pengembangan antarmuka — HAPUS setelah backend hidup.
 *
 * Mengapa ada:
 *   Migrasi belum dijalankan (SPEC.md §13), tetapi halaman transaksi, obrolan,
 *   barter, dan logistik perlu dapat diklik ujung ke ujung. Daripada menulis
 *   data palsu di komponen, data tiruan dipusatkan di sini dalam BENTUK BARIS
 *   DATABASE YANG SEBENARNYA (`Tables<"transactions">`, dst).
 *
 * Akibatnya, `features/<x>/server/mappers.ts` sudah ditulis terhadap bentuk
 * baris asli. Saat backend siap, yang diganti hanya sumber barisnya di
 * `queries.ts` (`mockDb(...).transactions` → `supabase.from("transactions")`)
 * dan pemanggilan `mockRpc.*` → `supabase.rpc(...)`. Komponen tidak berubah.
 *
 * Data disimpan per pengguna di memori proses (`globalThis`, agar bertahan
 * saat HMR). Pengguna yang masuk selalu menjadi salah satu pihak di setiap
 * transaksi contoh, sehingga sudut pandang pembeli DAN penjual sama-sama
 * dapat dicoba. Memulai ulang `npm run dev` mengembalikan data ke awal.
 *
 * Tidak pernah diimpor oleh komponen — hanya oleh `server/queries.ts` dan
 * `server/actions.ts`. Berkas ini `server-only`.
 */

export type MockProfile = Pick<
  Tables<"profiles">,
  | "id"
  | "username"
  | "full_name"
  | "avatar_url"
  | "area_label"
  | "trust_score"
  | "completed_transactions"
  | "phone"
>;

/**
 * `delivery_events` + kolom dari migrasi `…20261004000100_delivery_locations.sql`.
 *
 * `types/database.ts` dibuat dari proyek Supabase tertaut, yang belum
 * menjalankan migrasi itu. Setelah `npm run db:push` lalu `npm run db:types`,
 * ketiga kolom ini ada di `Tables<"delivery_events">` dan tipe ini dihapus.
 */
export type MockDeliveryEvent = Tables<"delivery_events"> & {
  kind: "status" | "location";
  /** GeoJSON Point, sudah di-snap grid (trigger `delivery_events_snap_point`). */
  approx_point: unknown;
  accuracy_m: number | null;
};

export type MockListing = Pick<
  Tables<"listings">,
  | "id"
  | "supplier_id"
  | "title"
  | "category_id"
  | "unit"
  | "quantity_available"
  | "quantity_reserved"
  | "trade_mode"
  | "price_per_unit"
  | "barter_reference_value"
  | "status"
  | "area_label"
  | "harvest_date"
> & {
  /** Pengganti `listing_images.storage_path` pertama. */
  image_path: string | null;
};

export type MockCategory = Pick<Tables<"categories">, "id" | "name">;

/** Pengganti `user_private_locations` yang sudah didekripsi. */
export type MockPrivateLocation = {
  user_id: string;
  address_detail: string;
};

export type MockDb = {
  viewerId: string;
  profiles: MockProfile[];
  categories: MockCategory[];
  listings: MockListing[];
  private_locations: MockPrivateLocation[];
  inventory_items: Tables<"inventory_items">[];
  transactions: Tables<"transactions">[];
  transaction_events: Tables<"transaction_events">[];
  agreements: Tables<"agreements">[];
  agreement_signatures: Tables<"agreement_signatures">[];
  barter_offers: Tables<"barter_offers">[];
  barter_offer_items: Tables<"barter_offer_items">[];
  payments: Tables<"payments">[];
  escrow_ledger: Tables<"escrow_ledger">[];
  deliveries: Tables<"deliveries">[];
  delivery_events: MockDeliveryEvent[];
  weather_snapshots: Tables<"weather_snapshots">[];
  logistics_advices: Tables<"logistics_advices">[];
  chat_threads: Tables<"chat_threads">[];
  chat_messages: Tables<"chat_messages">[];
  reviews: Tables<"reviews">[];
  /** Pengganti `bigserial` untuk tabel hanya-tambah. */
  sequence: number;
};

export type MockViewer = {
  id: string;
  fullName: string | null;
  username: string | null;
};

type Store = Map<string, MockDb>;

const globalStore = globalThis as typeof globalThis & { __taneraMockDb?: Store };

/** Database tiruan milik satu pengguna. Dibuat saat pertama kali dibaca. */
export function mockDb(viewer: MockViewer): MockDb {
  globalStore.__taneraMockDb ??= new Map();
  const store = globalStore.__taneraMockDb;

  let db = store.get(viewer.id);
  if (!db) {
    db = seedMockDb(viewer);
    store.set(viewer.id, db);
  }
  return db;
}

/* --- Pembantu bersama untuk berkas mock ---------------------------------- */

export function nowIso(): string {
  return new Date().toISOString();
}

export function nextSequence(db: MockDb): number {
  db.sequence += 1;
  return db.sequence;
}

/** `crypto.randomUUID` tersedia di Node 20 — sama formatnya dengan `gen_random_uuid()`. */
export function newId(): string {
  return crypto.randomUUID();
}

/**
 * Tabel transisi sah — salinan `transaction_transition_allowed()` (SPEC.md §9.1).
 * Mock menolak transisi yang juga akan ditolak trigger database, supaya
 * antarmuka tidak terbiasa dengan alur yang nanti gagal.
 */
const ALLOWED_TRANSITIONS: Record<TransactionStatus, readonly TransactionStatus[]> = {
  negotiating: ["agreement_pending", "cancelled"],
  agreement_pending: ["agreement_pending", "agreement_signed", "cancelled"],
  agreement_signed: ["awaiting_payment", "preparing", "cancelled"],
  awaiting_payment: ["paid_in_escrow", "cancelled"],
  paid_in_escrow: ["preparing"],
  preparing: ["in_transit", "arrived"],
  in_transit: ["arrived"],
  arrived: ["received"],
  received: ["completed"],
  completed: [],
  cancelled: [],
};

export function transitionAllowed(
  from: TransactionStatus,
  to: TransactionStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Mengubah status transaksi dan mencatat `transaction_events` — peran trigger
 * `enforce_transaction_transition` + `log_transaction_event`.
 */
export function setTransactionStatus(
  db: MockDb,
  transaction: Tables<"transactions">,
  to: TransactionStatus,
  actorId: string | null,
  note: string | null = null,
): boolean {
  if (transaction.status === to && to !== "agreement_pending") return true;
  if (!transitionAllowed(transaction.status, to)) return false;

  db.transaction_events.push({
    id: nextSequence(db),
    transaction_id: transaction.id,
    from_status: transaction.status,
    to_status: to,
    actor_id: actorId,
    note,
    created_at: nowIso(),
  });

  transaction.status = to;
  transaction.updated_at = nowIso();
  if (to === "completed") transaction.completed_at = nowIso();
  return true;
}
