import { ALL_BADGES } from "../constants";
import type { BadgeDetail, PublicProfile, PublicReview } from "../types";
import type { AppRole } from "@/types/domain";

type RawProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  area_label: string | null;
  role: string;
  created_at: string;
  trust_score: number;
  completed_transactions: number;
  completed_barters: number;
  honesty_score: number;
  quality_score: number;
  education_score: number;
};

type RawUserBadgeRow = {
  badge_code: string;
  earned_at: string;
};

type RawReviewRow = {
  id: string;
  honesty_rating: number;
  quality_rating: number;
  body: string | null;
  ai_advice_helpful: boolean | null;
  created_at: string;
  reviewer: {
    id: string;
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
    trust_score: number;
  } | null;
};

export function mapProfileToDomain(
  profile: RawProfileRow,
  userBadges: RawUserBadgeRow[] = [],
  reviews: RawReviewRow[] = [],
): PublicProfile {
  const earnedBadgeMap = new Map(userBadges.map((b) => [b.badge_code, b.earned_at]));

  const mappedBadges: BadgeDetail[] = ALL_BADGES.map((badge) => {
    const earnedAt = earnedBadgeMap.get(badge.code) ?? null;
    return {
      code: badge.code,
      name: badge.name,
      description: badge.description,
      earnedAt,
      isEarned: Boolean(earnedAt),
    };
  });

  const mappedReviews: PublicReview[] = reviews.flatMap((r) => {
    if (!r.reviewer) return [];
    return [
      {
        id: r.id,
        reviewer: {
          id: r.reviewer.id,
          username: r.reviewer.username ?? "warga",
          fullName: r.reviewer.full_name ?? "Warga Tanera",
          avatarUrl: r.reviewer.avatar_url ?? null,
          trustScore: r.reviewer.trust_score ?? 60,
        },
        honestyRating: r.honesty_rating,
        qualityRating: r.quality_rating,
        body: r.body,
        aiAdviceHelpful: r.ai_advice_helpful,
        createdAt: r.created_at,
      },
    ];
  });

  return {
    id: profile.id,
    username: profile.username ?? "warga",
    fullName: profile.full_name ?? "Warga Tanera",
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
    areaLabel: profile.area_label,
    role: (profile.role as AppRole) ?? "member",
    createdAt: profile.created_at,
    trustScore: profile.trust_score,
    completedTransactions: profile.completed_transactions,
    completedBarters: profile.completed_barters,
    components: {
      honesty: profile.honesty_score,
      quality: profile.quality_score,
      education: profile.education_score,
    },
    badges: mappedBadges,
    reviews: mappedReviews,
  };
}
