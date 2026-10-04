import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import type { Database } from "@/types/database";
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
    // FRM-05: jawaban AI TIDAK menandai kiriman terjawab — `answered_by_ai`
    // tetap terhitung belum terjawab warga.
    if (params.status === "terjawab") {
      query = query.in("state", ["answered_by_community", "closed"]);
    } else if (params.status === "belum_terjawab") {
      query = query.in("state", ["open", "answered_by_ai"]);
    } else if (params.status === "ai_only") {
      query = query.eq("state", "answered_by_ai");
    }

    // 4. Pencarian Teks
    if (params.q && params.q.trim().length > 0) {
      // Koma, titik, kurung, dan tanda kutip adalah sintaks filter PostgREST
      // di dalam `.or()`; `%`/`_`/`*` wildcard ILIKE. Dibuang agar kata kunci
      // tidak dapat menyisipkan filter lain.
      const searchTerm = params.q
        .trim()
        .replace(/[,.()"'%_*\\]/g, " ")
        .replace(/\s+/g, " ")
        .slice(0, 80)
        .trim();
      if (searchTerm.length > 0) {
        query = query.or(`title.ilike.%${searchTerm}%,body.ilike.%${searchTerm}%`);
      }
    }

    // 5. Pengurutan
    let weeklyRank: Map<string, number> | null = null;
    if (params.sort === "terpopuler") {
      query = query.order("comment_count", { ascending: false });
    } else if (params.sort === "belum_terjawab") {
      query = query
        .in("state", ["open", "answered_by_ai"])
        .order("created_at", { ascending: false });
    } else if (params.sort === "weekly_hits") {
      // FRM-07: upvote 7 hari terakhir (materialized view), bukan total.
      const { data: hits } = await supabase
        .from("forum_weekly_hits")
        .select("post_id")
        .order("weekly_upvotes", { ascending: false })
        .limit(100);
      const rank = new Map<string, number>();
      (hits ?? []).forEach((h, i) => {
        if (h.post_id) rank.set(h.post_id, i);
      });
      weeklyRank = rank;
      query = query.in("id", [...rank.keys()]);
    } else {
      // Default: terbaru
      query = query.order("created_at", { ascending: false });
    }

    // Batasi 30 kiriman per halaman feed
    query = query.limit(30);

    const { data: posts, error } = await query;

    if (error || !posts) {
      if (error) logger.warn("forum.listPosts gagal", { code: error.code });
      return [];
    }
    if (weeklyRank) {
      const rank = weeklyRank;
      posts.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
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

    // Tanpa fallback ke `upvote_count` total: FRM-07 menuntut upvote 7 hari
    // terakhir, bukan sepanjang waktu. View kosong → keadaan kosong.
    const { data: hits, error } = await supabase
      .from("forum_weekly_hits")
      .select("post_id, weekly_upvotes")
      .order("weekly_upvotes", { ascending: false })
      .limit(limit);

    if (error || !hits) {
      if (error) logger.warn("forum.weeklyHits gagal", { code: error.code });
      return [];
    }

    const postIds = hits.flatMap((h) => (h.post_id ? [h.post_id] : []));
    if (postIds.length === 0) return [];

    // Materialized view tidak punya foreign key, jadi PostgREST tidak bisa
    // meng-embed `forum_posts` darinya. Detail kiriman diambil terpisah.
    const { data: posts, error: postsError } = await supabase
      .from("forum_posts")
      .select(
        `
        id,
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
      `,
      )
      .in("id", postIds);

    if (postsError || !posts) {
      if (postsError) logger.warn("forum.weeklyHits gagal", { code: postsError.code });
      return [];
    }

    const postById = new Map(posts.map((p) => [p.id, p]));
    // Kiriman yang tidak terbaca (mis. disembunyikan moderator) dilewati.
    return hits.flatMap((h) => {
      const post = h.post_id ? postById.get(h.post_id) : undefined;
      if (!post || !h.post_id) return [];
      return [
        mapWeeklyHitRow({
          post_id: h.post_id,
          weekly_upvotes: Number(h.weekly_upvotes) || 0,
          forum_posts: post,
        }),
      ];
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
        parent_id,
        is_ai,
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

    if (error || !rows) {
      if (error) logger.warn("forum.comments gagal", { code: error.code });
      return [];
    }

    const { data: post } = await supabase
      .from("forum_posts")
      .select("accepted_comment_id")
      .eq("id", postId)
      .maybeSingle();
    const acceptedId = post?.accepted_comment_id ?? null;

    type RawCommentRow = {
      id: string;
      body: string;
      parent_id: string | null;
      is_ai: boolean;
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
      depth: r.parent_id ? 1 : 0,
      parentId: r.parent_id,
      isAccepted: r.id === acceptedId,
      isAiGenerated: r.is_ai,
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

export type OutbreakSignal = {
  categoryName: string;
  postCount: number;
  latestPostId: string;
  latestTitle: string;
};

/**
 * FRM-09 — `Sedang terjadi di sekitarmu`: ≥ 3 pertanyaan kategori yang sama
 * dalam radius 5 km, 7 hari terakhir (`nearby_outbreak_signals`). Titik asal
 * adalah titik pencarian pengguna yang sudah ter-snap.
 */
export async function listOutbreakSignals(origin: {
  lat: number;
  lng: number;
}): Promise<OutbreakSignal[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("nearby_outbreak_signals", {
    p_lat: origin.lat,
    p_lng: origin.lng,
  });
  if (error || !data) {
    if (error) logger.warn("forum.outbreakSignals gagal", { code: error.code });
    return [];
  }
  type SignalRow =
    Database["public"]["Functions"]["nearby_outbreak_signals"]["Returns"][number];
  return (data as SignalRow[]).slice(0, 3).map((row) => ({
    categoryName: row.category_name,
    postCount: Number(row.post_count),
    latestPostId: row.latest_post_id,
    latestTitle: row.latest_title,
  }));
}

/**
 * Forum Assistant diekspor ulang di sini karena `server/queries` satu-satunya
 * pintu server fitur yang boleh diimpor `app/` (ESLint, SPEC.md §6.3). Hanya
 * `app/api/cron/forum-assistant` yang memanggilnya.
 */
export {
  answerForumPost,
  listForumAssistantCandidates,
  type AssistantOutcome,
} from "./assistant";
