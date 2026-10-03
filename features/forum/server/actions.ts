"use server";

import { revalidatePath } from "next/cache";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { ok, err, type ActionResult } from "@/lib/result";
import { createForumPostSchema, createForumCommentSchema } from "../schema";

/**
 * Membuat kiriman forum baru (FRM-02).
 * Sesuai pola 5 tahap Server Action di CLAUDE.md.
 */
export async function createForumPostAction(
  input: unknown,
): Promise<ActionResult<{ postId: string }>> {
  try {
    const user = await requireVerifiedUser();

    const parsed = createForumPostSchema.safeParse(input);
    if (!parsed.success) {
      return err("VALIDATION_FAILED", {
        ...Object.fromEntries(
          Object.entries(parsed.error.flatten().fieldErrors).map(([k, v]) => [
            k,
            v ?? [],
          ]),
        ),
      });
    }

    const { kind, title, body, categoryId, imagePath, diagnosisId } = parsed.data;
    const supabase = await createClient();

    // Otorisasi: diagnosis yang dilampirkan harus milik penulis sendiri.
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
        state: "open",
      })
      .select("id")
      .single();

    if (error || !data) {
      return err("FORUM_POST_FAILED");
    }

    revalidatePath("/forum");
    return ok({ postId: data.id });
  } catch {
    return err("UNKNOWN");
  }
}

/**
 * Menambahkan komentar / balasan pada kiriman forum (FRM-05).
 * Kedalaman maksimum 2 ditegakkan di sini.
 */
export async function addForumCommentAction(
  input: unknown,
): Promise<ActionResult<{ commentId: string }>> {
  try {
    const user = await requireVerifiedUser();

    const parsed = createForumCommentSchema.safeParse(input);
    if (!parsed.success) {
      return err("VALIDATION_FAILED", {
        ...Object.fromEntries(
          Object.entries(parsed.error.flatten().fieldErrors).map(([k, v]) => [
            k,
            v ?? [],
          ]),
        ),
      });
    }

    const { postId, parentId, body } = parsed.data;
    const supabase = await createClient();

    // Hitung kedalaman: jika ada parent, cek depth-nya
    let depth = 0;
    if (parentId) {
      const { data: parent } = await supabase
        .from("forum_comments")
        .select("depth")
        .eq("id", parentId)
        .maybeSingle();

      if (!parent) return err("NOT_FOUND");

      depth = (parent.depth ?? 0) + 1;
      if (depth > 1) {
        return err("FORUM_COMMENT_DEPTH");
      }
    }

    const { data, error } = await supabase
      .from("forum_comments")
      .insert({
        post_id: postId,
        author_id: user.id,
        parent_id: parentId ?? null,
        body: body.trim(),
        depth,
      })
      .select("id")
      .single();

    if (error || !data) {
      return err("UNKNOWN");
    }

    revalidatePath(`/forum/${postId}`);
    revalidatePath("/forum");
    return ok({ commentId: data.id });
  } catch {
    return err("UNKNOWN");
  }
}

/**
 * Menandai / membatalkan komentar sebagai Jawaban Terpilih (FRM-06).
 * Hanya bisa dilakukan penulis kiriman, dan hanya pada komentar non-AI.
 */
export async function acceptForumAnswerAction(
  postId: string,
  commentId: string,
): Promise<ActionResult<{ accepted: boolean }>> {
  try {
    const user = await requireVerifiedUser();
    const supabase = await createClient();

    // Verifikasi: user adalah penulis post
    const { data: post } = await supabase
      .from("forum_posts")
      .select("author_id, accepted_comment_id")
      .eq("id", postId)
      .maybeSingle();

    if (!post) return err("NOT_FOUND");
    if (post.author_id !== user.id) return err("FORUM_NOT_AUTHOR");

    // Verifikasi: komentar bukan dari AI
    const { data: comment } = await supabase
      .from("forum_comments")
      .select("is_ai_generated")
      .eq("id", commentId)
      .maybeSingle();

    if (!comment) return err("NOT_FOUND");
    if (comment.is_ai_generated) return err("FORUM_ACCEPT_AI_ANSWER");

    // Toggle: jika sudah diterima, batalkan
    const isCurrentlyAccepted = post.accepted_comment_id === commentId;

    if (isCurrentlyAccepted) {
      // Batalkan jawaban terpilih
      const { error } = await supabase
        .from("forum_posts")
        .update({
          accepted_comment_id: null,
          state: "open",
        })
        .eq("id", postId);

      if (error) return err("UNKNOWN");

      await supabase
        .from("forum_comments")
        .update({ is_accepted: false })
        .eq("id", commentId);

      revalidatePath(`/forum/${postId}`);
      revalidatePath("/forum");
      return ok({ accepted: false });
    } else {
      // Tandai sebagai jawaban terpilih (pakai RPC jika tersedia)
      const { error: postError } = await supabase
        .from("forum_posts")
        .update({
          accepted_comment_id: commentId,
          state: "answered_by_community",
        })
        .eq("id", postId);

      if (postError) return err("UNKNOWN");

      // Reset accepted di semua komentar lain, set di yang ini
      await supabase
        .from("forum_comments")
        .update({ is_accepted: false })
        .eq("post_id", postId);

      await supabase
        .from("forum_comments")
        .update({ is_accepted: true })
        .eq("id", commentId);

      revalidatePath(`/forum/${postId}`);
      revalidatePath("/forum");
      return ok({ accepted: true });
    }
  } catch {
    return err("UNKNOWN");
  }
}

/**
 * Melakukan upvote / un-upvote pada kiriman forum (FRM-03).
 */
export async function togglePostVoteAction(
  postId: string,
): Promise<ActionResult<{ upvoted: boolean }>> {
  try {
    const user = await requireVerifiedUser();
    const supabase = await createClient();

    // 1. Cek apakah vote sudah ada
    const { data: existingVote } = await supabase
      .from("forum_votes")
      .select("target_id")
      .eq("user_id", user.id)
      .eq("target_type", "post")
      .eq("target_id", postId)
      .maybeSingle();

    if (existingVote) {
      const { error } = await supabase
        .from("forum_votes")
        .delete()
        .eq("user_id", user.id)
        .eq("target_type", "post")
        .eq("target_id", postId);

      if (error) return err("UNKNOWN");

      revalidatePath("/forum");
      revalidatePath(`/forum/${postId}`);
      return ok({ upvoted: false });
    } else {
      const { error } = await supabase.from("forum_votes").insert({
        user_id: user.id,
        target_type: "post",
        target_id: postId,
      });

      if (error) return err("UNKNOWN");

      revalidatePath("/forum");
      revalidatePath(`/forum/${postId}`);
      return ok({ upvoted: true });
    }
  } catch {
    return err("UNKNOWN");
  }
}

/**
 * Melakukan upvote / un-upvote pada komentar forum.
 */
export async function toggleCommentVoteAction(
  commentId: string,
  postId: string,
): Promise<ActionResult<{ upvoted: boolean }>> {
  try {
    const user = await requireVerifiedUser();
    const supabase = await createClient();

    const { data: existingVote } = await supabase
      .from("forum_votes")
      .select("target_id")
      .eq("user_id", user.id)
      .eq("target_type", "comment")
      .eq("target_id", commentId)
      .maybeSingle();

    if (existingVote) {
      const { error } = await supabase
        .from("forum_votes")
        .delete()
        .eq("user_id", user.id)
        .eq("target_type", "comment")
        .eq("target_id", commentId);

      if (error) return err("UNKNOWN");

      revalidatePath(`/forum/${postId}`);
      return ok({ upvoted: false });
    } else {
      const { error } = await supabase.from("forum_votes").insert({
        user_id: user.id,
        target_type: "comment",
        target_id: commentId,
      });

      if (error) return err("UNKNOWN");

      revalidatePath(`/forum/${postId}`);
      return ok({ upvoted: true });
    }
  } catch {
    return err("UNKNOWN");
  }
}
