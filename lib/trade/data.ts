import "server-only";

import { getCurrentUser, type SessionUser } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/**
 * Pemuat data transaksi — DEAL & LOG.
 *
 * Fitur transaksi, kesepakatan, barter, escrow, pengantaran, obrolan, dan
 * ulasan membaca kumpulan tabel yang sama. Daripada setiap fitur menyusun
 * belasan kueri sendiri, berkas ini memuat baris-baris yang relevan bagi
 * pengguna sekaligus — kolom eksplisit, kueri batch `.in()`, tanpa N+1 —
 * lalu logika tiap fitur bekerja di atas larik yang sudah dimuat.
 *
 * Semua PENULISAN tidak lewat sini: setiap mutasi adalah RPC Postgres yang
 * memeriksa pelakunya (migrasi `20261004000500_trade_flow.sql`).
 *
 * Privasi:
 *   · titik pengantaran dan lokasi pengantar dibaca lewat RPC yang
 *     mengembalikan titik SUDAH ter-snap ±300 m (`delivery_points`,
 *     `delivery_event_points`); titik presisi tidak pernah dimuat;
 *   · listing dimuat lewat `trade_listings`, yang tidak mengembalikan
 *     `barter_reference_value` (BR-09).
 */

export type TradeProfile = Pick<
  Tables<"profiles">,
  | "id"
  | "username"
  | "full_name"
  | "avatar_url"
  | "area_label"
  | "trust_score"
  | "completed_transactions"
>;

export type TradeListing = Pick<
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
  | "status"
  | "area_label"
  | "harvest_date"
> & {
  category_name: string | null;
  /** Foto pertama (`listing_images.storage_path`). */
  image_path: string | null;
};

/** Titik dalam GeoJSON, sudah ter-snap — bentuk yang dibaca mapper peta. */
type GeoPoint = { type: "Point"; coordinates: [number, number] };

export type TradeDelivery = Omit<
  Tables<"deliveries">,
  "origin_point" | "destination_point"
> & {
  origin_point: GeoPoint | null;
  destination_point: GeoPoint | null;
};

export type TradeDeliveryEvent = Omit<Tables<"delivery_events">, "approx_point"> & {
  approx_point: GeoPoint | null;
};

export type TradeData = {
  viewerId: string;
  profiles: TradeProfile[];
  listings: TradeListing[];
  transactions: Tables<"transactions">[];
  transaction_events: Tables<"transaction_events">[];
  agreements: Tables<"agreements">[];
  agreement_signatures: Tables<"agreement_signatures">[];
  barter_offers: Tables<"barter_offers">[];
  barter_offer_items: Tables<"barter_offer_items">[];
  payments: Tables<"payments">[];
  escrow_ledger: Tables<"escrow_ledger">[];
  deliveries: TradeDelivery[];
  delivery_events: TradeDeliveryEvent[];
  weather_snapshots: Tables<"weather_snapshots">[];
  logistics_advices: Tables<"logistics_advices">[];
  chat_threads: Tables<"chat_threads">[];
  chat_messages: Tables<"chat_messages">[];
  reviews: Tables<"reviews">[];
};

export type TradeScope = {
  /** Muat hanya transaksi ini. Kosong = semua transaksi pengguna (maks 200). */
  transactionIds?: string[];
  /** Muat juga ruang obrolan ini (beserta transaksinya). */
  threadIds?: string[];
  /** Muat semua ruang obrolan pengguna — untuk daftar obrolan & lencana. */
  allThreads?: boolean;
  /** Muat pesan untuk ruang yang dimuat (pesan terbaru saja untuk daftar). */
  messages?: "none" | "latest" | "all";
  /** Muat titik peta & jejak pengantaran (halaman detail). */
  deliveryDetail?: boolean;
};

const LIST_LIMIT = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(context: string, error: { code?: string; message?: string }): never {
  logger.error(`trade.load: ${context} gagal`, { code: error.code });
  throw new AppError("UNKNOWN", { cause: error });
}

function point(lat: number | null, lng: number | null): GeoPoint | null {
  return lat === null || lng === null ? null : { type: "Point", coordinates: [lng, lat] };
}

const unique = (values: (string | null | undefined)[]) => [
  ...new Set(values.filter((v): v is string => Boolean(v))),
];

export async function loadTradeData(
  scope: TradeScope = {},
): Promise<{ user: SessionUser; db: TradeData }> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED");
  const supabase = await createClient();

  // ID dari URL yang bukan UUID membuat Postgres menolak seluruh kueri
  // (22P02). Buang di sini agar halaman jatuh ke 404, bukan error.
  scope = {
    ...scope,
    transactionIds: scope.transactionIds?.filter((id) => UUID.test(id)),
    threadIds: scope.threadIds?.filter((id) => UUID.test(id)),
  };

  /* --- Transaksi dan ruang obrolan --------------------------------------- */

  const TX_COLUMNS =
    "id, type, status, listing_id, supplier_id, buyer_id, quantity, unit_price, total_amount, service_fee, escrow_state, current_agreement_id, cancelled_by, cancel_reason, completed_at, created_at, updated_at";
  const THREAD_COLUMNS =
    "id, listing_id, supplier_id, buyer_id, transaction_id, last_message_at, supplier_last_read_at, buyer_last_read_at, created_at, updated_at";

  let threads: Tables<"chat_threads">[] = [];
  if (scope.allThreads || scope.threadIds?.length) {
    let query = supabase.from("chat_threads").select(THREAD_COLUMNS);
    query = scope.allThreads
      ? query
          .or(`supplier_id.eq.${user.id},buyer_id.eq.${user.id}`)
          .order("last_message_at", { ascending: false, nullsFirst: false })
          .limit(LIST_LIMIT)
      : query.in("id", scope.threadIds ?? []);
    const { data, error } = await query;
    if (error) fail("chat_threads", error);
    threads = data;
  }

  let transactions: Tables<"transactions">[];
  const scopedTxIds = unique([
    ...(scope.transactionIds ?? []),
    ...threads.map((t) => t.transaction_id),
  ]);
  if (scope.transactionIds || scope.threadIds || scope.allThreads) {
    if (scopedTxIds.length === 0) {
      transactions = [];
    } else {
      const { data, error } = await supabase
        .from("transactions")
        .select(TX_COLUMNS)
        .in("id", scopedTxIds);
      if (error) fail("transactions", error);
      transactions = data;
    }
  } else {
    const { data, error } = await supabase
      .from("transactions")
      .select(TX_COLUMNS)
      .or(`supplier_id.eq.${user.id},buyer_id.eq.${user.id}`)
      .order("updated_at", { ascending: false })
      .limit(LIST_LIMIT);
    if (error) fail("transactions", error);
    transactions = data;
  }

  // Ruang obrolan milik transaksi yang dimuat (untuk tautan "Buka Obrolan").
  const txIds = transactions.map((t) => t.id);
  const missingThreadTx = txIds.filter(
    (id) => !threads.some((t) => t.transaction_id === id),
  );
  if (missingThreadTx.length > 0) {
    const { data, error } = await supabase
      .from("chat_threads")
      .select(THREAD_COLUMNS)
      .in("transaction_id", missingThreadTx);
    if (error) fail("chat_threads(tx)", error);
    threads = [...threads, ...data];
  }

  /* --- Baris terkait, paralel --------------------------------------------- */

  const listingIds = unique([
    ...transactions.map((t) => t.listing_id),
    ...threads.map((t) => t.listing_id),
  ]);
  const profileIds = unique([
    user.id,
    ...transactions.flatMap((t) => [t.supplier_id, t.buyer_id]),
    ...threads.flatMap((t) => [t.supplier_id, t.buyer_id]),
  ]);
  const threadIds = threads.map((t) => t.id);
  const none = Promise.resolve({ data: [], error: null });
  const byTx = <T>(fn: () => PromiseLike<{ data: T[] | null; error: unknown }>) =>
    txIds.length > 0 ? fn() : none;

  const [
    listingsRes,
    profilesRes,
    eventsRes,
    agreementsRes,
    offersRes,
    paymentsRes,
    ledgerRes,
    deliveriesRes,
    reviewsRes,
  ] = await Promise.all([
    listingIds.length > 0
      ? supabase.rpc("trade_listings" as never, { p_ids: listingIds } as never)
      : none,
    supabase
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, area_label, trust_score, completed_transactions",
      )
      .in("id", profileIds),
    byTx(() =>
      supabase
        .from("transaction_events")
        .select("id, transaction_id, from_status, to_status, actor_id, note, created_at")
        .in("transaction_id", txIds)
        .order("created_at"),
    ),
    byTx(() =>
      supabase
        .from("agreements")
        .select(
          "id, transaction_id, version, state, terms, delivery_method, scheduled_at, note, created_by, locked_at, superseded_by, created_at, updated_at",
        )
        .in("transaction_id", txIds),
    ),
    byTx(() =>
      supabase
        .from("barter_offers")
        .select(
          "id, transaction_id, requested_quantity, offered_value_total, requested_value_total, gap_amount, gap_percent, verdict, recommendation_kind, recommendation, balance_payment_amount, balance_payer_id, warning_acknowledged, arbiter_model, arbiter_raw, created_at, updated_at",
        )
        .in("transaction_id", txIds),
    ),
    byTx(() =>
      supabase
        .from("payments")
        .select(
          "id, transaction_id, provider, provider_order_id, provider_transaction_id, amount, status, method, paid_at, raw_notification, created_at, updated_at",
        )
        .in("transaction_id", txIds),
    ),
    byTx(() =>
      supabase
        .from("escrow_ledger")
        .select(
          "id, transaction_id, kind, amount, actor_id, reason, payment_id, created_at",
        )
        .in("transaction_id", txIds)
        .order("id"),
    ),
    byTx(() =>
      supabase
        .from("deliveries")
        .select(
          "id, transaction_id, direction, method, status, distance_m, scheduled_at, eta_at, received_at, created_at, updated_at",
        )
        .in("transaction_id", txIds),
    ),
    byTx(() =>
      supabase
        .from("reviews")
        .select(
          "id, transaction_id, reviewer_id, reviewee_id, honesty_rating, quality_rating, body, ai_advice_helpful, created_at",
        )
        .in("transaction_id", txIds),
    ),
  ]);

  for (const [name, res] of Object.entries({
    listings: listingsRes,
    profiles: profilesRes,
    transaction_events: eventsRes,
    agreements: agreementsRes,
    barter_offers: offersRes,
    payments: paymentsRes,
    escrow_ledger: ledgerRes,
    deliveries: deliveriesRes,
    reviews: reviewsRes,
  })) {
    if (res.error) fail(name, res.error as { code?: string });
  }

  const agreements = (agreementsRes.data ?? []) as Tables<"agreements">[];
  const offers = (offersRes.data ?? []) as Tables<"barter_offers">[];
  const deliveries = (deliveriesRes.data ?? []) as Omit<
    Tables<"deliveries">,
    "origin_point" | "destination_point"
  >[];
  const agreementIds = agreements.map((a) => a.id);
  const offerIds = offers.map((o) => o.id);
  const deliveryIds = deliveries.map((d) => d.id);

  const [signaturesRes, itemsRes, deliveryEventsRes, weatherRes, adviceRes, messagesRes] =
    await Promise.all([
      agreementIds.length > 0
        ? supabase
            .from("agreement_signatures")
            .select("agreement_id, signer_id, signed_at, ip_hash")
            .in("agreement_id", agreementIds)
        : none,
      offerIds.length > 0
        ? supabase
            .from("barter_offer_items")
            .select(
              "id, offer_id, inventory_item_id, item_name_snapshot, unit_snapshot, quantity, reference_value_per_unit_snapshot, created_at",
            )
            .in("offer_id", offerIds)
        : none,
      deliveryIds.length > 0
        ? supabase
            .from("delivery_events")
            .select(
              "id, delivery_id, status, actor_id, note, kind, accuracy_m, created_at",
            )
            .in("delivery_id", deliveryIds)
            .order("created_at")
        : none,
      deliveryIds.length > 0 && scope.deliveryDetail
        ? supabase
            .from("weather_snapshots")
            .select(
              "id, delivery_id, grid_cell, provider, forecast, valid_from, valid_to, fetched_at",
            )
            .in("delivery_id", deliveryIds)
        : none,
      deliveryIds.length > 0
        ? supabase
            .from("logistics_advices")
            .select(
              "id, delivery_id, severity, summary, tips, weather_snapshot_id, model, shown_at, created_at",
            )
            .in("delivery_id", deliveryIds)
        : none,
      threadIds.length > 0 && scope.messages && scope.messages !== "none"
        ? supabase
            .from("chat_messages")
            .select(
              "id, thread_id, sender_id, kind, body, attachment_path, agreement_id, created_at",
            )
            .in("thread_id", threadIds)
            .order("created_at", { ascending: scope.messages === "all" })
            .limit(scope.messages === "all" ? 500 : LIST_LIMIT * 3)
        : none,
    ]);

  for (const [name, res] of Object.entries({
    agreement_signatures: signaturesRes,
    barter_offer_items: itemsRes,
    delivery_events: deliveryEventsRes,
    weather_snapshots: weatherRes,
    logistics_advices: adviceRes,
    chat_messages: messagesRes,
  })) {
    if (res.error) fail(name, res.error as { code?: string });
  }

  /* --- Titik peta (hanya halaman detail) ---------------------------------- */

  const routePoints = new Map<
    string,
    { origin: GeoPoint | null; destination: GeoPoint | null }
  >();
  const eventPoints = new Map<number, GeoPoint | null>();
  if (scope.deliveryDetail && deliveryIds.length > 0) {
    const txWithDeliveries = unique(deliveries.map((d) => d.transaction_id));
    const results = await Promise.all(
      txWithDeliveries.flatMap((id) => [
        supabase.rpc("delivery_points" as never, { p_transaction_id: id } as never),
        supabase.rpc("delivery_event_points" as never, { p_transaction_id: id } as never),
      ]),
    );
    results.forEach((res, index) => {
      if (res.error) fail("delivery_points", res.error);
      const rows = (res.data ?? []) as Record<string, number | string | null>[];
      if (index % 2 === 0) {
        for (const r of rows) {
          routePoints.set(String(r.delivery_id), {
            origin: point(r.origin_lat as number | null, r.origin_lng as number | null),
            destination: point(
              r.destination_lat as number | null,
              r.destination_lng as number | null,
            ),
          });
        }
      } else {
        for (const r of rows) {
          eventPoints.set(
            Number(r.event_id),
            point(r.lat as number | null, r.lng as number | null),
          );
        }
      }
    });
  }

  return {
    user,
    db: {
      viewerId: user.id,
      profiles: (profilesRes.data ?? []) as TradeProfile[],
      listings: (listingsRes.data ?? []) as TradeListing[],
      transactions,
      transaction_events: (eventsRes.data ?? []) as Tables<"transaction_events">[],
      agreements,
      agreement_signatures: (signaturesRes.data ??
        []) as Tables<"agreement_signatures">[],
      barter_offers: offers,
      barter_offer_items: (itemsRes.data ?? []) as Tables<"barter_offer_items">[],
      payments: (paymentsRes.data ?? []) as Tables<"payments">[],
      escrow_ledger: (ledgerRes.data ?? []) as Tables<"escrow_ledger">[],
      deliveries: deliveries.map((d) => ({
        ...d,
        origin_point: routePoints.get(d.id)?.origin ?? null,
        destination_point: routePoints.get(d.id)?.destination ?? null,
      })),
      delivery_events: (
        (deliveryEventsRes.data ?? []) as Omit<
          Tables<"delivery_events">,
          "approx_point"
        >[]
      ).map((e) => ({ ...e, approx_point: eventPoints.get(e.id) ?? null })),
      weather_snapshots: (weatherRes.data ?? []) as Tables<"weather_snapshots">[],
      logistics_advices: (adviceRes.data ?? []) as Tables<"logistics_advices">[],
      chat_threads: threads,
      chat_messages: (messagesRes.data ?? []) as Tables<"chat_messages">[],
      reviews: (reviewsRes.data ?? []) as Tables<"reviews">[],
    },
  };
}
