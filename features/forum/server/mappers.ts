import type { ForumPostSummary, ForumWeeklyHit } from "../types";
import type { ForumPostKind, ForumPostState } from "@/types/domain";

type RawPostRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  image_path: string | null;
  state: string;
  upvote_count: number;
  comment_count: number;
  accepted_comment_id: string | null;
  ai_answered_at: string | null;
  created_at: string;
  profiles: {
    id: string;
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
    trust_score: number | null;
    area_label: string | null;
  } | null;
  categories: {
    id: string;
    slug: string;
    name: string;
  } | null;
};

export function mapPostToSummary(
  row: RawPostRow,
  userUpvotedPostIds: Set<string> = new Set(),
): ForumPostSummary {
  const authorProfile = row.profiles;
  const hasAccepted = Boolean(row.accepted_comment_id);
  const hasAi = Boolean(row.ai_answered_at);

  return {
    id: row.id,
    kind: row.kind as ForumPostKind,
    title: row.title,
    body: row.body,
    imagePath: row.image_path,
    category: row.categories
      ? {
          id: row.categories.id,
          slug: row.categories.slug,
          name: row.categories.name,
        }
      : null,
    state: row.state as ForumPostState,
    upvoteCount: row.upvote_count ?? 0,
    commentCount: row.comment_count ?? 0,
    hasAcceptedAnswer: hasAccepted,
    hasAiAnswer: hasAi,
    author: {
      id: authorProfile?.id ?? "unknown",
      username: authorProfile?.username ?? "warga",
      fullName: authorProfile?.full_name ?? "Warga Tanera",
      avatarUrl: authorProfile?.avatar_url ?? null,
      trustScore: authorProfile?.trust_score ?? 60,
      areaLabel: authorProfile?.area_label ?? null,
    },
    createdAt: row.created_at,
    hasUpvoted: userUpvotedPostIds.has(row.id),
  };
}

type RawWeeklyHitRow = {
  post_id: string;
  weekly_upvotes: number;
  forum_posts: {
    title: string;
    kind: string;
    comment_count: number;
    created_at: string;
    profiles: {
      full_name: string | null;
      username: string | null;
    } | null;
    categories: {
      name: string;
    } | null;
  } | null;
};

export function mapWeeklyHitRow(row: RawWeeklyHitRow): ForumWeeklyHit {
  const post = row.forum_posts;
  return {
    postId: row.post_id,
    title: post?.title ?? "Kiriman Diskusi",
    kind: (post?.kind as ForumPostKind) ?? "tip",
    weeklyUpvotes: Number(row.weekly_upvotes) || 0,
    commentCount: post?.comment_count ?? 0,
    authorName: post?.profiles?.full_name ?? post?.profiles?.username ?? "Warga Tanera",
    categoryName: post?.categories?.name ?? null,
    createdAt: post?.created_at ?? new Date().toISOString(),
  };
}
