import { LISTING_UNITS, LISTING_MAX_IMAGES } from "@/lib/config/constants";

export const TRADE_MODE_LABELS: Record<string, string> = {
  sell: "Hanya Dijual",
  barter: "Hanya Barter",
  both: "Bisa Keduanya",
};

export const LISTING_STATUS_LABELS: Record<string, string> = {
  draft: "Draf",
  active: "Aktif",
  paused: "Dijeda",
  sold_out: "Habis",
  archived: "Diarsipkan",
};

export const LISTING_UNIT_OPTIONS = LISTING_UNITS.map((unit) => ({
  value: unit,
  label: unit,
}));

export const MAX_IMAGES = LISTING_MAX_IMAGES;

export const TRADE_MODE_OPTIONS = [
  { value: "sell" as const, label: "Hanya Dijual" },
  { value: "barter" as const, label: "Hanya Barter" },
  { value: "both" as const, label: "Bisa Keduanya" },
];
