export const PROFILE_CATEGORIES = [
  { id: "sayur-daun", label: "Sayur Daun" },
  { id: "sayur-buah", label: "Sayur Buah" },
  { id: "cabai", label: "Cabai & Paprika" },
  { id: "bumbu-dapur", label: "Bumbu Dapur" },
  { id: "buah", label: "Buah-buahan" },
  { id: "umbi", label: "Umbi & Akar" },
  { id: "telur", label: "Telur Segar" },
  { id: "rempah-kering", label: "Rempah Kering" },
  { id: "tanaman-herbal", label: "Tanaman Herbal" },
  { id: "bibit-benih", label: "Bibit & Benih" },
  { id: "kompos-pupuk", label: "Kompos & Pupuk" },
  { id: "olahan-pangan", label: "Olahan Pangan Lokal" },
] as const;

export const RADIUS_PRESETS = [3, 5, 10, 15, 25] as const;

/**
 * AUTH-10 — status transaksi yang tetap boleh berkirim pesan walau salah satu
 * pihak memblokir. Cermin trigger `chat_messages_reject_blocked`
 * (migrasi `20261004001100_user_blocks.sql`); ubah keduanya bersamaan.
 */
export const BLOCK_EXEMPT_TRANSACTION_STATUSES: readonly string[] = [
  "agreement_signed",
  "awaiting_payment",
  "paid_in_escrow",
  "preparing",
  "in_transit",
  "arrived",
  "received",
];
