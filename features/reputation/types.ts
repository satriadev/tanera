import type { Database } from "@/types/database";
import type { AppRole, BadgeCode } from "@/types/domain";

/* --- Ulasan transaksi (BR-11) ------------------------------------------ */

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

/* --- Profil publik --------------------------------------------------------- */

export type BadgeDetail = {
  code: BadgeCode;
  name: string;
  description: string;
  earnedAt: string | null;
  isEarned: boolean;
};

export type ReviewAuthor = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  trustScore: number;
};

export type PublicReview = {
  id: string;
  reviewer: ReviewAuthor;
  honestyRating: number;
  qualityRating: number;
  body: string | null;
  aiAdviceHelpful: boolean | null;
  createdAt: string;
};

export type PublicProfile = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  areaLabel: string | null;
  role: AppRole;
  createdAt: string;
  trustScore: number;
  completedTransactions: number;
  completedBarters: number;
  components: {
    honesty: number;
    quality: number;
    education: number;
  };
  badges: BadgeDetail[];
  reviews: PublicReview[];
};

/* --- Riwayat skor (AUTH-07) ----------------------------------------------- */

export type TrustScoreEventView = {
  id: number;
  source: Database["public"]["Enums"]["trust_event_source"];
  component: Database["public"]["Enums"]["trust_component"];
  /** Perubahan poin pada komponennya; 0 untuk peristiwa yang dihitung ulang dari rata-rata. */
  delta: number;
  reason: string;
  createdAt: string;
};
