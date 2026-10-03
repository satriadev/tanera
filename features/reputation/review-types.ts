/**
 * Tipe domain untuk fitur review/ulasan.
 * Melengkapi types.ts yang sudah ada.
 */

export type ReviewEligibility = {
  canReview: boolean;
  reason:
    "not_buyer" | "not_completed" | "already_reviewed" | "window_expired" | "eligible";
  /** Ringkasan transaksi untuk ditampilkan di halaman ulasan */
  transactionSummary: TransactionSummaryForReview | null;
};

export type TransactionSummaryForReview = {
  id: string;
  type: "sale" | "barter";
  /** Nama listing yang diperjualbelikan */
  listingTitle: string;
  /** Info penjual */
  supplier: {
    id: string;
    username: string;
    fullName: string;
    avatarUrl: string | null;
    trustScore: number;
  };
  completedAt: string;
  /** Apakah transaksi ini pernah menerima saran logistik AI */
  hadAiLogisticsAdvice: boolean;
};
