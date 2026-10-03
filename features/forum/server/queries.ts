import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { mapPostToSummary, mapWeeklyHitRow } from "./mappers";
import type {
  ForumCategory,
  ForumComment,
  ForumFilterParams,
  ForumPost,
  ForumPostSummary,
  ForumWeeklyHit,
} from "../types";
import type { ForumPostKind, ForumPostState } from "@/types/domain";

/**
 * Mengambil daftar kiriman forum dengan dukungan filter, tab, dan pengurutan.
 * Sesuai FRM-01 ... FRM-08.
 */
export async function listForumPosts(
  params: ForumFilterParams = {},
): Promise<ForumPostSummary[]> {
  try {
    const supabase = await createClient();
    const currentUser = await getCurrentUser();

    let query = supabase.from("forum_posts").select(
      `
        id,
        kind,
        title,
        body,
        image_path,
        state,
        upvote_count,
        comment_count,
        accepted_comment_id,
        ai_answered_at,
        created_at,
        profiles:author_id (
          id,
          username,
          full_name,
          avatar_url,
          trust_score,
          area_label
        ),
        categories:category_id (
          id,
          slug,
          name
        )
      `,
    );

    // 1. Filter Tab (Tipe Kiriman)
    if (params.tab === "tips") {
      query = query.eq("kind", "tip");
    } else if (params.tab === "tanya") {
      query = query.eq("kind", "question");
    }

    // 2. Filter Kategori
    if (params.category && params.category !== "semua") {
      // Jika format UUID
      if (
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          params.category,
        )
      ) {
        query = query.eq("category_id", params.category);
      } else {
        // Berdasarkan slug via filter
        const { data: cat } = await supabase
          .from("categories")
          .select("id")
          .eq("slug", params.category)
          .maybeSingle();
        if (cat) {
          query = query.eq("category_id", cat.id);
        }
      }
    }

    // 3. Filter Status
    if (params.status === "terjawab") {
      query = query.in("state", ["answered_by_community", "answered_by_ai", "closed"]);
    } else if (params.status === "belum_terjawab") {
      query = query.eq("state", "open");
    } else if (params.status === "ai_only") {
      query = query.eq("state", "answered_by_ai");
    }

    // 4. Pencarian Teks
    if (params.q && params.q.trim().length > 0) {
      const searchTerm = params.q.trim();
      query = query.or(`title.ilike.%${searchTerm}%,body.ilike.%${searchTerm}%`);
    }

    // 5. Pengurutan
    if (params.sort === "terpopuler") {
      query = query.order("comment_count", { ascending: false });
    } else if (params.sort === "belum_terjawab") {
      // Prioritaskan open
      query = query.order("created_at", { ascending: false });
    } else if (params.sort === "weekly_hits") {
      query = query.order("upvote_count", { ascending: false });
    } else {
      // Default: terbaru
      query = query.order("created_at", { ascending: false });
    }

    // Batasi 30 kiriman per halaman feed
    query = query.limit(30);

    const { data: posts, error } = await query;

    if (error || !posts) {
      return [];
    }

    // Ambil upvote status milik user jika sedang login
    const userUpvotedPostIds = new Set<string>();
    if (currentUser && posts.length > 0) {
      const postIds = posts.map((p) => p.id);
      const { data: votes } = await supabase
        .from("forum_votes")
        .select("target_id")
        .eq("user_id", currentUser.id)
        .eq("target_type", "post")
        .in("target_id", postIds);

      if (votes) {
        votes.forEach((v) => userUpvotedPostIds.add(v.target_id));
      }
    }

    return posts.map((row) =>
      mapPostToSummary(
        row as unknown as Parameters<typeof mapPostToSummary>[0],
        userUpvotedPostIds,
      ),
    );
  } catch {
    return [];
  }
}

/**
 * Mengambil daftar Weekly Hits (FRM-07).
 * Berbasis upvote 7 hari terakhir dari materialized view `forum_weekly_hits`.
 */
export async function getWeeklyHits(limit: number = 5): Promise<ForumWeeklyHit[]> {
  try {
    const supabase = await createClient();

    // 1. Coba ambil dari materialized view forum_weekly_hits
    const { data: hits, error } = await supabase
      .from("forum_weekly_hits")
      .select(
        `
        post_id,
        weekly_upvotes,
        forum_posts:post_id (
          title,
          kind,
          comment_count,
          created_at,
          profiles:author_id (
            full_name,
            username
          ),
          categories:category_id (
            name
          )
        )
      `,
      )
      .order("weekly_upvotes", { ascending: false })
      .limit(limit);

    if (!error && hits && hits.length > 0) {
      return hits.map((h) =>
        mapWeeklyHitRow(h as unknown as Parameters<typeof mapWeeklyHitRow>[0]),
      );
    }

    // Fallback: Jika view belum disegarkan atau kosong, ambil top posts dari tabel forum_posts
    const { data: fallbackPosts } = await supabase
      .from("forum_posts")
      .select(
        `
        id,
        title,
        kind,
        upvote_count,
        comment_count,
        created_at,
        profiles:author_id (
          full_name,
          username
        ),
        categories:category_id (
          name
        )
      `,
      )
      .order("upvote_count", { ascending: false })
      .limit(limit);

    if (!fallbackPosts) return [];

    return fallbackPosts.map((p) => {
      const author = p.profiles as unknown as {
        full_name: string | null;
        username: string | null;
      } | null;
      const category = p.categories as unknown as { name: string } | null;
      return {
        postId: p.id,
        title: p.title,
        kind: p.kind,
        weeklyUpvotes: p.upvote_count ?? 0,
        commentCount: p.comment_count ?? 0,
        authorName: author?.full_name ?? author?.username ?? "Warga Tanera",
        categoryName: category?.name ?? null,
        createdAt: p.created_at,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Mengambil daftar kategori pangan untuk filter forum.
 */
export async function listForumCategories(): Promise<ForumCategory[]> {
  try {
    const supabase = await createClient();
    const { data: categories, error } = await supabase
      .from("categories")
      .select("id, slug, name")
      .order("sort_order", { ascending: true });

    if (error || !categories) return [];

    return categories;
  } catch {
    return [];
  }
}

/**
 * Mengambil detail satu kiriman forum (FRM-04).
 */
export async function getForumPostDetail(postId: string): Promise<ForumPost | null> {
  try {
    const supabase = await createClient();
    const currentUser = await getCurrentUser();

    const { data: row, error } = await supabase
      .from("forum_posts")
      .select(
        `
        id,
        kind,
        title,
        body,
        image_path,
        state,
        upvote_count,
        comment_count,
        accepted_comment_id,
        ai_answered_at,
        created_at,
        profiles:author_id (
          id,
          username,
          full_name,
          avatar_url,
          trust_score,
          area_label
        ),
        categories:category_id (
          id,
          slug,
          name
        )
      `,
      )
      .eq("id", postId)
      .maybeSingle();

    if (error || !row) return null;

    // Cek apakah user sudah upvote
    let hasUpvoted = false;
    if (currentUser) {
      const { data: vote } = await supabase
        .from("forum_votes")
        .select("target_id")
        .eq("user_id", currentUser.id)
        .eq("target_type", "post")
        .eq("target_id", postId)
        .maybeSingle();
      hasUpvoted = Boolean(vote);
    }

    const r = row as unknown as {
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
      categories: { id: string; slug: string; name: string } | null;
    };

    return {
      id: r.id,
      kind: r.kind as ForumPostKind,
      title: r.title,
      body: r.body,
      imagePath: r.image_path,
      category: r.categories ?? null,
      state: r.state as ForumPostState,
      upvoteCount: r.upvote_count ?? 0,
      commentCount: r.comment_count ?? 0,
      acceptedCommentId: r.accepted_comment_id,
      hasAiAnswer: Boolean(r.ai_answered_at),
      author: {
        id: r.profiles?.id ?? "unknown",
        username: r.profiles?.username ?? "warga",
        fullName: r.profiles?.full_name ?? "Warga Tanera",
        avatarUrl: r.profiles?.avatar_url ?? null,
        trustScore: r.profiles?.trust_score ?? 60,
        areaLabel: r.profiles?.area_label ?? null,
      },
      createdAt: r.created_at,
      hasUpvoted,
    };
  } catch {
    return null;
  }
}

/**
 * Mengambil komentar untuk kiriman forum dengan kedalaman maksimum 2 (FRM-05).
 */
export async function getForumComments(postId: string): Promise<ForumComment[]> {
  try {
    const supabase = await createClient();
    const currentUser = await getCurrentUser();

    const { data: rows, error } = await supabase
      .from("forum_comments")
      .select(
        `
        id,
        body,
        depth,
        parent_id,
        is_accepted,
        is_ai_generated,
        upvote_count,
        created_at,
        profiles:author_id (
          id,
          username,
          full_name,
          avatar_url,
          trust_score,
          area_label
        )
      `,
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: true });

    if (error || !rows) return [];

    type RawCommentRow = {
      id: string;
      body: string;
      depth: number;
      parent_id: string | null;
      is_accepted: boolean;
      is_ai_generated: boolean;
      upvote_count: number;
      created_at: string;
      profiles: {
        id: string;
        username: string | null;
        full_name: string | null;
        avatar_url: string | null;
        trust_score: number | null;
        area_label: string | null;
      } | null;
    };

    const castRows = rows as unknown as RawCommentRow[];

    // Ambil upvote status milik user
    const userUpvotedCommentIds = new Set<string>();
    if (currentUser && castRows.length > 0) {
      const commentIds = castRows.map((c) => c.id);
      const { data: votes } = await supabase
        .from("forum_votes")
        .select("target_id")
        .eq("user_id", currentUser.id)
        .eq("target_type", "comment")
        .in("target_id", commentIds);
      if (votes) {
        votes.forEach((v) => userUpvotedCommentIds.add(v.target_id));
      }
    }

    // Map ke domain type
    const mapped: ForumComment[] = castRows.map((r) => ({
      id: r.id,
      body: r.body,
      depth: r.depth,
      parentId: r.parent_id,
      isAccepted: Boolean(r.is_accepted),
      isAiGenerated: Boolean(r.is_ai_generated),
      upvoteCount: r.upvote_count ?? 0,
      hasUpvoted: userUpvotedCommentIds.has(r.id),
      author: {
        id: r.profiles?.id ?? "unknown",
        username: r.profiles?.username ?? "warga",
        fullName: r.profiles?.full_name ?? "Warga Tanera",
        avatarUrl: r.profiles?.avatar_url ?? null,
        trustScore: r.profiles?.trust_score ?? 60,
        areaLabel: r.profiles?.area_label ?? null,
      },
      createdAt: r.created_at,
      replies: [],
    }));

    // Susun hierarki 2 level: root (depth 0) → replies (depth 1)
    const byId = new Map(mapped.map((c) => [c.id, c]));
    const roots: ForumComment[] = [];

    for (const comment of mapped) {
      if (comment.parentId && byId.has(comment.parentId)) {
        const parent = byId.get(comment.parentId);
        if (parent) parent.replies.push(comment);
      } else {
        roots.push(comment);
      }
    }

    return roots;
  } catch {
    return [];
  }
}
