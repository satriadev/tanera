"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth/guards";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { rpcErrorCode } from "@/lib/trade/helpers";

import {
  acceptAnswerSchema,
  createForumCommentSchema,
  createForumPostSchema,
  toggleVoteSchema,
} from "../schema";

/**
 * Server Action forum — FRM-01 sampai FRM-06.
 *
 * Forum terbuka untuk semua pengguna yang masuk, tanpa syarat verifikasi
 * email (AUTH-02), jadi tahap 1 memakai `requireUser`.
 *
 * Yang TIDAK ditulis aplikasi: `upvote_count`, `comment_count`, dan `state`
 * kiriman dipelihara trigger; upvote lewat `toggle_vote()` dan jawaban
 * terpilih lewat `accept_forum_answer()` agar poin edukasi Trust Score
 * tercatat atomik (BR-07: komentar AI tidak pernah memberi poin).
 */

export async function createForumPostAction(
  input: unknown,
): Promise<ActionResult<{ postId: string }>> {
  const user = await requireUser(); // 1

  const parsed = createForumPostSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }
  const { kind, title, body, categoryId, imagePath, diagnosisId } = parsed.data;
  const supabase = await createClient();

  // 3 — gambar harus unggahan penulis sendiri (`<user_id>/…` di bucket
  //     `forum-images`); diagnosis yang dilampirkan harus miliknya.
  if (imagePath && !imagePath.startsWith(`${user.id}/`)) return err("FORBIDDEN");
  if (diagnosisId) {
    const { data: diagnosis } = await supabase
      .from("plant_diagnoses")
      .select("id")
      .eq("id", diagnosisId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!diagnosis) return err("FORBIDDEN");
  }

  const { data, error } = await supabase
    .from("forum_posts")
    .insert({
      author_id: user.id,
      kind,
      title: title.trim(),
      body: body.trim(),
      category_id: categoryId ?? null,
      image_path: imagePath ?? null,
      diagnosis_id: diagnosisId ?? null,
    }) // 4 — `approx_point` disalin trigger dari lokasi penulis (FRM-09)
    .select("id")
    .single();
  if (error || !data) {
    rpcErrorCode("forum.createPost", error);
    return err("FORUM_POST_FAILED");
  }

  revalidatePath("/forum"); // 5
  return ok({ postId: data.id });
}

/** FRM-02 — komentar dan balasan; kedalaman maks 2 ditegakkan trigger. */
export async function addForumCommentAction(
  input: unknown,
): Promise<ActionResult<{ commentId: string }>> {
  const user = await requireUser(); // 1

  const parsed = createForumCommentSchema.safeParse(input); // 2
  if (!parsed.success) {
    return err("VALIDATION_FAILED", z.flattenError(parsed.error).fieldErrors);
  }
  const { postId, parentId, body } = parsed.data;
  const supabase = await createClient();

  // 3 — balasan hanya untuk komentar warga tingkat pertama di kiriman yang sama.
  if (parentId) {
    const { data: parent } = await supabase
      .from("forum_comments")
      .select("post_id, parent_id")
      .eq("id", parentId)
      .maybeSingle();
    if (!parent || parent.post_id !== postId) return err("NOT_FOUND");
    if (parent.parent_id !== null) return err("FORUM_COMMENT_DEPTH");
  }

  const { data, error } = await supabase
    .from("forum_comments")
    .insert({
      // 4
      post_id: postId,
      author_id: user.id,
      parent_id: parentId ?? null,
      body: body.trim(),
    })
    .select("id")
    .single();
  if (error || !data) {
    return err(
      rpcErrorCode("forum.addComment", error, {
        "23514": "FORUM_COMMENT_DEPTH",
        "23503": "NOT_FOUND",
      }),
    );
  }

  revalidatePath(`/forum/${postId}`); // 5
  revalidatePath("/forum");
  return ok({ commentId: data.id });
}

/**
 * FRM-06 — penulis menandai satu komentar WARGA sebagai Jawaban Terpilih.
 * Tidak dapat dibatalkan: poin edukasi sudah diberikan ke penjawab. Memilih
 * komentar lain memindahkan tanda (penjawab baru juga mendapat poin).
 */
export async function acceptForumAnswerAction(
  input: unknown,
): Promise<ActionResult<{ accepted: true }>> {
  const user = await requireUser(); // 1

  const parsed = acceptAnswerSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");
  const { postId, commentId } = parsed.data;
  const supabase = await createClient();

  // 3 — dicek ulang di `accept_forum_answer()`.
  const { data: post } = await supabase
    .from("forum_posts")
    .select("author_id, accepted_comment_id")
    .eq("id", postId)
    .maybeSingle();
  if (!post) return err("NOT_FOUND");
  if (post.author_id !== user.id) return err("FORUM_NOT_AUTHOR");
  if (post.accepted_comment_id === commentId) return ok({ accepted: true });

  const { data: comment } = await supabase
    .from("forum_comments")
    .select("is_ai, author_id, post_id")
    .eq("id", commentId)
    .maybeSingle();
  if (!comment || comment.post_id !== postId) return err("NOT_FOUND");
  if (comment.is_ai) return err("FORUM_ACCEPT_AI_ANSWER"); // BR-07
  if (comment.author_id === user.id) return err("FORBIDDEN");

  const { error } = await supabase.rpc("accept_forum_answer", {
    // 4
    p_post_id: postId,
    p_comment_id: commentId,
  });
  if (error) {
    return err(
      rpcErrorCode("forum.acceptAnswer", error, {
        "42501": "FORUM_NOT_AUTHOR",
        "23001": "FORUM_ACCEPT_AI_ANSWER",
      }),
    );
  }

  revalidatePath(`/forum/${postId}`); // 5
  revalidatePath("/forum");
  return ok({ accepted: true });
}

/** FRM-03 — upvote kiriman atau komentar; satu pengguna satu upvote. */
export async function toggleVoteAction(
  input: unknown,
): Promise<ActionResult<{ upvoted: boolean }>> {
  await requireUser(); // 1

  const parsed = toggleVoteSchema.safeParse(input); // 2
  if (!parsed.success) return err("VALIDATION_FAILED");
  const { targetType, targetId, postId } = parsed.data;
  const supabase = await createClient();

  // 3 — sasaran harus ada dan terlihat (RLS). Upvote komentar sendiri
  //     tidak memberi poin; itu ditangani `toggle_vote()`.
  const target =
    targetType === "post"
      ? await supabase.from("forum_posts").select("id").eq("id", targetId).maybeSingle()
      : await supabase
          .from("forum_comments")
          .select("id")
          .eq("id", targetId)
          .eq("post_id", postId)
          .maybeSingle();
  if (!target.data) return err("NOT_FOUND");

  const { data: upvoted, error } = await supabase.rpc("toggle_vote", {
    // 4
    p_target_type: targetType,
    p_target_id: targetId,
  });
  if (error) return err(rpcErrorCode("forum.toggleVote", error));

  revalidatePath(`/forum/${postId}`); // 5
  if (targetType === "post") revalidatePath("/forum");
  return ok({ upvoted: upvoted === true });
}
