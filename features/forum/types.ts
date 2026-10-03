import type { ForumPostKind, ForumPostState } from "@/types/domain";

export type { ForumPostKind, ForumPostState };

export type ForumCategory = {
  id: string;
  slug: string;
  name: string;
};

export type ForumAuthor = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  trustScore: number;
  areaLabel: string | null;
};

export type ForumPostSummary = {
  id: string;
  kind: ForumPostKind;
  title: string;
  body: string;
  imagePath: string | null;
  imageUrl?: string | null;
  category: ForumCategory | null;
  state: ForumPostState;
  upvoteCount: number;
  commentCount: number;
  hasAcceptedAnswer: boolean;
  hasAiAnswer: boolean;
  author: ForumAuthor;
  createdAt: string;
  hasUpvoted?: boolean;
};

export type ForumPost = {
  id: string;
  kind: ForumPostKind;
  title: string;
  body: string;
  imagePath: string | null;
  imageUrl?: string | null;
  category: ForumCategory | null;
  state: ForumPostState;
  upvoteCount: number;
  commentCount: number;
  acceptedCommentId: string | null;
  hasAiAnswer: boolean;
  author: ForumAuthor;
  createdAt: string;
  hasUpvoted?: boolean;
};

export type ForumComment = {
  id: string;
  body: string;
  depth: number;
  parentId: string | null;
  isAccepted: boolean;
  isAiGenerated: boolean;
  upvoteCount: number;
  hasUpvoted?: boolean;
  author: ForumAuthor;
  createdAt: string;
  replies: ForumComment[];
};

export type ForumWeeklyHit = {
  postId: string;
  title: string;
  kind: ForumPostKind;
  weeklyUpvotes: number;
  commentCount: number;
  authorName: string;
  categoryName: string | null;
  createdAt: string;
};

export type ForumSortOption = "terbaru" | "weekly_hits" | "belum_terjawab" | "terpopuler";
export type ForumTabOption = "semua" | "tips" | "tanya";
export type ForumStatusOption = "semua" | "terjawab" | "belum_terjawab" | "ai_only";

export type ForumFilterParams = {
  tab?: ForumTabOption;
  sort?: ForumSortOption;
  category?: string;
  status?: ForumStatusOption;
  q?: string;
};
