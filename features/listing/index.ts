/**
 * Kontrak publik fitur listing.
 *
 * Seluruh impor oleh rute/halaman atau fitur lain HARUS melalui berkas ini.
 *
 * CATATAN ARSITEKTUR:
 * - Server queries (listMyListings, getOwnListing) TIDAK diekspor di sini karena
 *   mengandung `import "server-only"` yang akan mencemari Client Components.
 *   Server Components harus mengimpor langsung dari:
 *   `@/features/listing/server/queries`
 * - Server Actions ("use server") AMAN diekspor karena Next.js menanganinya
 *   secara khusus dan bisa dipanggil dari Client Components.
 */

// Tipe
export type { ListingSummary, ListingDetail, OwnListing } from "./types";

// Konstanta
export { LISTING_UNITS, LISTING_MAX_IMAGES } from "@/lib/config/constants";
export {
  TRADE_MODE_LABELS,
  LISTING_STATUS_LABELS,
  LISTING_UNIT_OPTIONS,
  TRADE_MODE_OPTIONS,
  MAX_IMAGES,
} from "./constants";

// Komponen (client-safe)
export { ListingCard } from "./components/ListingCard";
export { ListingList } from "./components/ListingList";
export { ListingForm } from "./components/ListingForm";
export type { ListingPreview } from "@/components/shared/ListingPreviewCard";

// Server Actions ("use server" — aman untuk Client Components)
export {
  createListing,
  updateListing,
  setListingStatus,
  getCategories,
} from "./server/actions";
export { canEditListing, canChangeQuantity } from "./server/permissions";
