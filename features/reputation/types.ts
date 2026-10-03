import type { AppRole, BadgeCode } from "@/types/domain";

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
