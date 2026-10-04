import "server-only";

import { notFound } from "next/navigation";
import { z } from "zod";

import { barterTermsSchema, saleTermsSchema } from "@/features/agreement";
import {
  DELIVERY_ARRIVAL_FAR_M,
  ESCROW_AUTO_RELEASE_HOURS,
} from "@/lib/config/constants";
import { FALLBACK_NOTICES } from "@/lib/copy";
import { formatSmartTimestamp } from "@/lib/date";
import { distanceMeters, snapToGrid, type Point } from "@/lib/geo";
import {
  loadTradeData,
  type TradeData,
  type TradeDelivery,
  type TradeDeliveryEvent,
} from "@/lib/trade/data";
import { payerOf, senderOf } from "@/lib/trade/helpers";
import type { Tables } from "@/types/database";

import type {
  AdviceSeverity,
  DeliveryOverview,
  DeliveryRouteView,
  DeliveryView,
  LogisticsAdviceView,
  WeatherView,
} from "../types";

/**
 * Kueri pengantaran & logistik — LOG-01 sampai LOG-09.
 *
 * Data dari `loadTradeData({ deliveryDetail: true })`. Titik asal/tujuan dan
 * titik laporan pengantar dibaca lewat RPC `delivery_points` /
 * `delivery_event_points`, yang mengembalikan titik SUDAH ter-snap ±300 m —
 * titik presisi tidak pernah dimuat. `toPoint` men-snap sekali lagi sebagai
 * jaring pengaman.
 */

const forecastPointSchema = z.object({
  condition: z.string(),
  rainProbability: z.number().min(0).max(1),
  temperatureC: z.number(),
  humidity: z.number(),
  windKph: z.number(),
});
const forecastSchema = z.object({
  origin: forecastPointSchema.nullable(),
  destination: forecastPointSchema.nullable(),
});
const tipsSchema = z.array(z.object({ action: z.string(), reason: z.string() })).max(3);

const geoPointSchema = z.object({
  type: z.literal("Point"),
  coordinates: z.tuple([z.number(), z.number()]),
});

function toPoint(value: unknown): Point | null {
  const parsed = geoPointSchema.safeParse(value);
  if (!parsed.success) return null;
  const [lng, lat] = parsed.data.coordinates;
  return snapToGrid({ lat, lng });
}

/**
 * Posisi barang pada peta (LOG-10).
 *
 * Urutan sumber: lokasi yang DILAPORKAN pengantar pada tahap ini → perkiraan
 * dari jadwal (hanya `Dalam Perjalanan`, dibatasi 10–90 % supaya tidak pernah
 * tampak sudah sampai) → posisi yang tersirat dari tahap. Laporan bersifat
 * opsional, jadi pengantar yang hanya melapor sekali saat tiba tetap
 * menghasilkan peta yang masuk akal di setiap tahap.
 */
function routeFor(
  delivery: TradeDelivery,
  events: TradeDeliveryEvent[],
): DeliveryRouteView | null {
  const origin = toPoint(delivery.origin_point);
  const destination = toPoint(delivery.destination_point);
  if (!origin || !destination) return null;

  const reports = events
    .map((e) => ({ event: e, point: toPoint(e.approx_point) }))
    .filter((r): r is { event: TradeDeliveryEvent; point: Point } => r.point !== null);
  const trail = reports.map((r) => r.point);
  // Hanya laporan pada tahap SEKARANG yang menggambarkan posisi saat ini;
  // laporan saat `Diproses` tidak berarti barang masih di sana sekarang.
  const latest = reports.filter((r) => r.event.status === delivery.status).at(-1);
  const base = { origin, destination, trail, arrivalOffsetM: null };
  const reported = latest
    ? {
        current: latest.point,
        source: "reported" as const,
        reportedAt: latest.event.created_at,
        accuracyM: latest.event.accuracy_m,
      }
    : null;
  const fromStage = (current: Point) => ({
    current,
    source: "stage" as const,
    reportedAt: null,
    accuracyM: null,
  });

  const pickup = delivery.method === "buyer_pickup";
  switch (delivery.status) {
    case "awaiting_confirmation":
    case "preparing":
      return { ...base, ...(reported ?? fromStage(origin)), position: "origin" };
    case "arrived": {
      // Ambil sendiri: `arrived` berarti siap diambil di tempat pengirim.
      if (pickup) return { ...base, ...fromStage(origin), position: "origin" };
      const offset = reported ? distanceMeters(reported.current, destination) : 0;
      return {
        ...base,
        ...(reported ?? fromStage(destination)),
        position: "destination",
        arrivalOffsetM: offset > DELIVERY_ARRIVAL_FAR_M ? Math.round(offset) : null,
      };
    }
    case "received":
      return { ...base, ...fromStage(destination), position: "destination" };
    case "in_transit": {
      if (reported) return { ...base, ...reported, position: "en_route" };
      const departedAt = events
        .filter((e) => e.status === "in_transit")
        .at(0)?.created_at;
      const start = departedAt ? new Date(departedAt).getTime() : NaN;
      const end = delivery.eta_at ? new Date(delivery.eta_at).getTime() : NaN;
      const raw = end > start ? (Date.now() - start) / (end - start) : 0.5;
      const t = Math.min(0.9, Math.max(0.1, Number.isFinite(raw) ? raw : 0.5));
      return {
        ...base,
        current: {
          lat: origin.lat + (destination.lat - origin.lat) * t,
          lng: origin.lng + (destination.lng - origin.lng) * t,
        },
        source: "estimated",
        reportedAt: null,
        accuracyM: null,
        position: "en_route",
      };
    }
  }
}

const PROVIDER_LABEL: Record<string, string> = { bmkg: "BMKG", open_meteo: "Open-Meteo" };

function toSeverity(value: string): AdviceSeverity {
  return value === "high" || value === "caution" ? value : "none";
}

function itemsFor(
  db: TradeData,
  tx: Tables<"transactions">,
  direction: DeliveryView["direction"],
) {
  const agreement = db.agreements.find((a) => a.id === tx.current_agreement_id);
  if (!agreement) return [];
  if (tx.type === "sale") {
    const terms = saleTermsSchema.safeParse(agreement.terms);
    return terms.success
      ? [
          {
            name: terms.data.itemName,
            quantity: terms.data.quantity,
            unit: terms.data.unit,
          },
        ]
      : [];
  }
  const terms = barterTermsSchema.safeParse(agreement.terms);
  if (!terms.success) return [];
  const side =
    direction === "supplier_to_buyer" ? terms.data.supplierSide : terms.data.buyerSide;
  return side.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
  }));
}

function weatherFor(
  db: TradeData,
  deliveryId: string,
  areas: { origin: string | null; destination: string | null },
): WeatherView | null {
  const snapshot = db.weather_snapshots
    .filter((w) => w.delivery_id === deliveryId)
    .sort((a, b) => b.fetched_at.localeCompare(a.fetched_at))[0];
  if (!snapshot) return null;
  const parsed = forecastSchema.safeParse(snapshot.forecast);
  if (!parsed.success) return null;
  return {
    provider: PROVIDER_LABEL[snapshot.provider] ?? snapshot.provider,
    fetchedAt: snapshot.fetched_at,
    origin: parsed.data.origin
      ? { ...parsed.data.origin, areaLabel: areas.origin }
      : null,
    destination: parsed.data.destination
      ? { ...parsed.data.destination, areaLabel: areas.destination }
      : null,
  };
}

function adviceFor(db: TradeData, deliveryId: string): LogisticsAdviceView | null {
  const row = db.logistics_advices
    .filter((a) => a.delivery_id === deliveryId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (!row) return null;

  const snapshot = row.weather_snapshot_id
    ? db.weather_snapshots.find((w) => w.id === row.weather_snapshot_id)
    : undefined;
  const tips = tipsSchema.safeParse(row.tips);

  return {
    id: row.id,
    // LOG-06: tanpa data cuaca, severity dipaksa `none` (juga constraint di DB).
    severity: snapshot ? toSeverity(row.severity) : "none",
    summary: row.summary,
    tips: tips.success ? tips.data : [],
    hasWeather: Boolean(snapshot),
    fromAi: row.model !== null,
    source: snapshot
      ? `Berdasarkan prakiraan ${PROVIDER_LABEL[snapshot.provider] ?? snapshot.provider}, diambil ${formatSmartTimestamp(snapshot.fetched_at)}.`
      : FALLBACK_NOTICES.noWeatherData,
    shown: row.shown_at !== null,
    createdAt: row.created_at,
  };
}

function nextStepFor(
  delivery: TradeDelivery,
  usesEscrow: boolean,
): DeliveryView["nextStep"] {
  switch (delivery.status) {
    case "awaiting_confirmation":
      return {
        to: "preparing",
        label: "Mulai Proses",
        hint: "Menandai pesanan sedang disiapkan. Saran Logistik AI disusun dari prakiraan cuaca.",
      };
    case "preparing":
      return delivery.method === "buyer_pickup"
        ? {
            to: "arrived",
            label: "Tandai Siap Diambil",
            hint: "Penerima akan diberi tahu bahwa barang bisa diambil.",
          }
        : {
            to: "in_transit",
            label: "Tandai Berangkat",
            hint: "Penerima melihat barang sedang dalam perjalanan.",
          };
    case "in_transit":
      return {
        to: "arrived",
        label: "Tandai Tiba",
        hint: usesEscrow
          ? "Hitung mundur 72 jam pelepasan dana dimulai saat barang ditandai tiba."
          : "Penerima diminta memeriksa barang lalu mengonfirmasi penerimaan.",
      };
    default:
      return null;
  }
}

export async function getDeliveryOverview(
  transactionId: string,
): Promise<DeliveryOverview> {
  const { user, db } = await loadTradeData({
    transactionIds: [transactionId],
    deliveryDetail: true,
  });
  const tx = db.transactions.find((t) => t.id === transactionId);
  if (!tx || (tx.supplier_id !== user.id && tx.buyer_id !== user.id)) notFound();

  const listing = db.listings.find((l) => l.id === tx.listing_id);
  const profile = (id: string) => db.profiles.find((p) => p.id === id);
  const counterpartId = tx.supplier_id === user.id ? tx.buyer_id : tx.supplier_id;
  const finished = tx.status === "completed" || tx.status === "cancelled";
  const paymentPending =
    tx.status === "awaiting_payment" ||
    tx.status === "agreement_pending" ||
    tx.status === "agreement_signed";

  const deliveries = db.deliveries
    .filter((d) => d.transaction_id === tx.id)
    // Arah yang dikirim pengguna tampil lebih dulu.
    .sort(
      (a, b) => Number(senderOf(tx, b) === user.id) - Number(senderOf(tx, a) === user.id),
    )
    .map<DeliveryView>((delivery) => {
      const senderId = senderOf(tx, delivery);
      const receiverId = senderId === tx.supplier_id ? tx.buyer_id : tx.supplier_id;
      const viewerIsSender = senderId === user.id;
      const sender = profile(senderId);
      const receiver = profile(receiverId);
      const canSeeAdvice = viewerIsSender || delivery.method === "buyer_pickup";
      const advice = canSeeAdvice ? adviceFor(db, delivery.id) : null;
      const events = db.delivery_events
        .filter((e) => e.delivery_id === delivery.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));

      return {
        id: delivery.id,
        direction: delivery.direction,
        method: delivery.method,
        status: delivery.status,
        viewerIsSender,
        senderName: viewerIsSender ? "Anda" : (sender?.full_name ?? "Pengirim"),
        receiverName:
          receiverId === user.id ? "Anda" : (receiver?.full_name ?? "Penerima"),
        senderArea: sender?.area_label ?? null,
        receiverArea: receiver?.area_label ?? null,
        items: itemsFor(db, tx, delivery.direction),
        distanceM: delivery.distance_m,
        scheduledAt: delivery.scheduled_at,
        etaAt: delivery.eta_at,
        receivedAt: delivery.received_at,
        events: events.map((e) => ({
          id: e.id,
          kind: e.kind === "location" ? "location" : "status",
          status: e.status,
          hasLocation: e.approx_point !== null,
          accuracyM: e.accuracy_m,
          actorName:
            e.actor_id === null
              ? "Sistem"
              : e.actor_id === user.id
                ? "Anda"
                : (profile(e.actor_id)?.full_name ?? "Pengguna"),
          actorIsViewer: e.actor_id === user.id,
          note: e.note,
          createdAt: e.created_at,
        })),
        weather: weatherFor(db, delivery.id, {
          origin: sender?.area_label ?? null,
          destination: receiver?.area_label ?? null,
        }),
        route: routeFor(delivery, events),
        advice,
        advicePending:
          canSeeAdvice &&
          !advice &&
          delivery.status !== "awaiting_confirmation" &&
          !finished,
        nextStep:
          viewerIsSender && !finished && !paymentPending
            ? nextStepFor(delivery, tx.escrow_state !== "none")
            : null,
        canReportLocation:
          viewerIsSender && delivery.status === "in_transit" && !finished,
        canConfirm: !viewerIsSender && delivery.status === "arrived" && !finished,
        blockedByPayment: viewerIsSender && paymentPending,
      };
    });

  // Hitung mundur 72 jam untuk arah yang dibayar lewat rekening bersama.
  const payerId = payerOf(db, tx);
  const paidDirection =
    payerId === tx.buyer_id ? "supplier_to_buyer" : "buyer_to_supplier";
  const paid = db.deliveries.find(
    (d) => d.transaction_id === tx.id && d.direction === paidDirection,
  );
  const arrivedAt =
    paid?.status === "arrived"
      ? db.delivery_events
          .filter((e) => e.delivery_id === paid.id && e.status === "arrived")
          .at(-1)?.created_at
      : undefined;

  return {
    transactionId: tx.id,
    type: tx.type,
    status: tx.status,
    listingTitle: listing?.title ?? "Listing",
    counterpartName: profile(counterpartId)?.full_name ?? "mitra Anda",
    deliveries,
    autoReleaseAt:
      arrivedAt && tx.escrow_state === "held"
        ? new Date(
            new Date(arrivedAt).getTime() + ESCROW_AUTO_RELEASE_HOURS * 3_600_000,
          ).toISOString()
        : null,
  };
}

/**
 * Pipeline Saran Logistik diekspor ulang di sini karena `server/queries` satu-
 * satunya pintu server fitur yang boleh diimpor `app/` (ESLint, SPEC.md
 * §6.3). Hanya `app/api/cron/logistics-advice` yang memanggilnya.
 */
export {
  generateLogisticsAdvice,
  listDeliveriesNeedingAdvice,
  type AdviceOutcome,
} from "./advice";
