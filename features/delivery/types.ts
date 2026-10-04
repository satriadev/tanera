import type {
  DeliveryMethod,
  DeliveryStatus,
  TransactionStatus,
  TransactionType,
} from "@/types/domain";

export type WeatherPoint = {
  areaLabel: string | null;
  condition: string;
  /** 0–1 */
  rainProbability: number;
  temperatureC: number;
  humidity: number;
  windKph: number;
};

export type WeatherView = {
  provider: string;
  fetchedAt: string;
  origin: WeatherPoint | null;
  destination: WeatherPoint | null;
};

export type AdviceSeverity = "none" | "caution" | "high";

export type LogisticsAdviceView = {
  id: string;
  severity: AdviceSeverity;
  summary: string;
  tips: { action: string; reason: string }[];
  /** `false` = saran umum tanpa data cuaca terkini (LOG-06). */
  hasWeather: boolean;
  /** `false` = AI gagal, isinya saran umum dari `lib/copy.ts` (SPEC.md §9.10). */
  fromAi: boolean;
  /** Baris sumber: "Berdasarkan prakiraan BMKG, diambil 14:05 hari ini." */
  source: string;
  /** Sudah pernah ditampilkan sebagai pop-up (LOG-05). */
  shown: boolean;
  createdAt: string;
};

export type MapPoint = { lat: number; lng: number };

/**
 * Rute untuk peta pengantaran. Semua titik sudah di-snap ke grid ±300 m —
 * klien tidak pernah menerima koordinat presisi (§9.9).
 */
export type DeliveryRouteView = {
  origin: MapPoint;
  destination: MapPoint;
  /** Posisi barang saat ini. */
  current: MapPoint;
  position: "origin" | "en_route" | "destination";
  /**
   * Dari mana `current` berasal:
   *   reported  — lokasi yang dilaporkan pengantar (LOG-10)
   *   estimated — dihitung dari jadwal berangkat & perkiraan tiba
   *   stage     — diturunkan dari tahap (masih di asal / sudah di tujuan)
   */
  source: "reported" | "estimated" | "stage";
  reportedAt: string | null;
  accuracyM: number | null;
  /** Titik-titik yang pernah dilaporkan, urut waktu. */
  trail: MapPoint[];
  /** Tanda `Tiba` dilaporkan sejauh ini dari area tujuan; null bila wajar. */
  arrivalOffsetM: number | null;
};

export type DeliveryEventView = {
  id: number;
  /** `location` = laporan lokasi saja; tahap tidak berubah. */
  kind: "status" | "location";
  status: DeliveryStatus;
  /** Peristiwa ini membawa lokasi (titiknya ada di `route.trail`). */
  hasLocation: boolean;
  accuracyM: number | null;
  actorName: string;
  actorIsViewer: boolean;
  note: string | null;
  createdAt: string;
};

export type DeliveryView = {
  id: string;
  direction: "supplier_to_buyer" | "buyer_to_supplier";
  method: DeliveryMethod;
  status: DeliveryStatus;
  viewerIsSender: boolean;
  senderName: string;
  receiverName: string;
  senderArea: string | null;
  receiverArea: string | null;
  items: { name: string; quantity: number; unit: string }[];
  distanceM: number | null;
  scheduledAt: string | null;
  etaAt: string | null;
  receivedAt: string | null;
  events: DeliveryEventView[];
  weather: WeatherView | null;
  route: DeliveryRouteView | null;
  /** Hanya terisi bila pengguna berhak melihatnya (pengirim, atau pengambil). */
  advice: LogisticsAdviceView | null;
  /** Saran sedang disiapkan di latar (tahap Diproses, belum ada baris). */
  advicePending: boolean;
  /** Tahap berikutnya yang dapat dijalankan pengguna sebagai pengirim. */
  nextStep: {
    to: Exclude<DeliveryStatus, "received">;
    label: string;
    hint: string;
  } | null;
  /** Pengguna pengantar arah ini dan barang sedang dalam perjalanan. */
  canReportLocation: boolean;
  /** Pengguna penerima arah ini dan barang sudah ditandai tiba. */
  canConfirm: boolean;
  /** Pengiriman belum boleh dimulai karena pembayaran belum ditahan. */
  blockedByPayment: boolean;
};

export type DeliveryOverview = {
  transactionId: string;
  type: TransactionType;
  status: TransactionStatus;
  listingTitle: string;
  counterpartName: string;
  deliveries: DeliveryView[];
  autoReleaseAt: string | null;
};
