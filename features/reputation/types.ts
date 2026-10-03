export type ReviewEligibility =
  "eligible" | "not_buyer" | "not_completed" | "already_reviewed" | "window_closed";

export type ReviewView = {
  honestyRating: number;
  qualityRating: number;
  body: string | null;
  reviewerName: string;
  createdAt: string;
};

export type ReviewPageData = {
  transactionId: string;
  listingTitle: string;
  sellerName: string;
  eligibility: ReviewEligibility;
  /** Transaksi memakai Saran Logistik — pertanyaan tambahan ditampilkan. */
  usedLogisticsAdvice: boolean;
  /** Batas akhir masa ulasan (30 hari setelah selesai). */
  closesAt: string | null;
  existing: ReviewView | null;
};
