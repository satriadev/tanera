import type { NotificationPreferenceKey } from "./types";

/** Urutan dan teks preferensi di `/pengaturan/notifikasi`. */
export const PREFERENCE_OPTIONS: readonly {
  key: NotificationPreferenceKey;
  label: string;
  description: string;
}[] = [
  {
    key: "transaction",
    label: "Transaksi",
    description:
      "Kesepakatan perlu disetujui, pembayaran diterima, perubahan tahap pengantaran, dan dana dilepas.",
  },
  {
    key: "chat",
    label: "Pesan",
    description: "Pesan baru di ruang negosiasi dan penawaran barter.",
  },
  {
    key: "forum",
    label: "Komunitas",
    description: "Balasan untuk kiriman Anda di forum.",
  },
  {
    key: "weather",
    label: "Peringatan cuaca",
    description: "Prakiraan hujan yang dapat mengganggu pengantaran Anda.",
  },
] as const;

export const DEFAULT_PREFERENCES = {
  transaction: true,
  chat: true,
  forum: true,
  weather: true,
} as const;

/** Batas notifikasi yang dimuat sekali tampil. */
export const NOTIFICATION_PAGE_SIZE = 50;
