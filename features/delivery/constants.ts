import type { DeliveryRouteView } from "./types";

/** Label penanda posisi barang di peta dan legendanya — LOG-10. */
export const CURRENT_POSITION_LABEL: Record<DeliveryRouteView["source"], string> = {
  reported: "Lokasi terakhir dilaporkan",
  estimated: "Perkiraan posisi barang",
  stage: "Posisi barang",
};
