import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { callAi } from "@/lib/ai/call";
import { findProhibitedMaterials } from "@/lib/ai/guards";
import { buildForumAssistantPrompt } from "@/lib/ai/prompts/forumAssistant";
import { forumAssistantSchema, type ForumAssistantOutput } from "@/lib/ai/schemas";
import { env } from "@/lib/config/env";
import { logger } from "@/lib/logger";
import type { Database } from "@/types/database";

/**
 * Forum Assistant — FRM-04, FRM-05, SPEC.md §9.7 dan §10.5.
 *
 * Kandidat: `question`, `state = 'open'`, tanpa komentar, belum pernah
 * dijawab AI, berumur 30 menit sampai 7 hari, upaya < 3. Kiriman `tip`
 * tidak pernah dijawab AI.
 *
 * Urutan per kiriman:
 *   1. naikkan `ai_attempts` dengan syarat nilai lama (klaim — dua cron
 *      yang tumpang tindih tidak menjawab dua kali)
 *   2. panggil AI → validasi skema → tolak bila menyebut bahan terlarang
 *   3. tandai `ai_answered_at` DENGAN SYARAT masih tanpa komentar — warga
 *      yang menjawab di sela waktu itu selalu menang (F2)
 *   4. sisipkan komentar AI (`author_id = NULL`, `is_ai = true`); trigger
 *      menetapkan `state = 'answered_by_ai'` (BUKAN terjawab, FRM-05)
 *
 * Dipanggil hanya dari `app/api/cron/forum-assistant` dengan klien service
 * role. Komentar AI tidak pernah memunculkan peristiwa Trust Score (BR-07).
 */

type Supabase = SupabaseClient<Database>;

export type AssistantOutcome = "answered" | "skipped" | "failed";

const MAX_ATTEMPTS = 3;
const BATCH = 10;

/** Komentar AI dalam teks polos — UI tidak merender markdown. */
function composeAnswer(output: ForumAssistantOutput): string | null {
  const parts: string[] = [];
  if (output.canAnswer && output.answer) {
    parts.push(output.answer.trim());
    if (output.steps?.length) {
      parts.push(output.steps.map((step, i) => `${i + 1}. ${step.trim()}`).join("\n"));
    }
  } else if (output.clarifyingQuestions?.length) {
    parts.push(
      "Agar warga dapat membantu lebih tepat, mohon lengkapi informasi berikut:",
      output.clarifyingQuestions.map((q, i) => `${i + 1}. ${q.trim()}`).join("\n"),
    );
  }
  const body = parts.join("\n\n");
  // `forum_comments_body_length`: 2–3000 karakter.
  return body.length >= 2 ? body.slice(0, 3000) : null;
}

export async function listForumAssistantCandidates(
  supabase: Supabase,
): Promise<string[]> {
  const now = Date.now();
  const { data, error } = await supabase
    .from("forum_posts")
    .select("id")
    .eq("kind", "question")
    .eq("state", "open")
    .eq("comment_count", 0)
    .is("ai_answered_at", null)
    .lt("ai_attempts", MAX_ATTEMPTS)
    .lt("created_at", new Date(now - 30 * 60_000).toISOString())
    .gt("created_at", new Date(now - 7 * 86_400_000).toISOString())
    .order("created_at")
    .limit(BATCH);
  if (error) {
    logger.error("forum.assistant: kandidat gagal dibaca", { code: error.code });
    return [];
  }
  return data.map((row) => row.id);
}

export async function answerForumPost(
  supabase: Supabase,
  postId: string,
): Promise<AssistantOutcome> {
  const { data: post } = await supabase
    .from("forum_posts")
    .select("id, author_id, title, body, ai_attempts, categories(name)")
    .eq("id", postId)
    .maybeSingle();
  if (!post) return "skipped";

  // 1 — klaim upaya.
  const { data: claimed } = await supabase
    .from("forum_posts")
    .update({ ai_attempts: post.ai_attempts + 1 })
    .eq("id", postId)
    .eq("ai_attempts", post.ai_attempts)
    .lt("ai_attempts", MAX_ATTEMPTS)
    .select("id")
    .maybeSingle();
  if (!claimed) return "skipped";

  // 2
  const category = Array.isArray(post.categories)
    ? post.categories[0]
    : (post.categories as unknown as { name: string } | null);
  const result = await callAi({
    feature: "forum-assistant",
    userId: null,
    prompt: buildForumAssistantPrompt({
      title: post.title,
      body: post.body,
      categoryName: category?.name ?? null,
    }),
    schema: forumAssistantSchema,
    timeoutMs: 20_000,
    temperature: 0.3,
    client: supabase,
  });
  if (!result.ok) return "failed";

  const body = composeAnswer(result.data);
  if (!body) return "failed";
  const prohibited = findProhibitedMaterials([body]);
  if (prohibited.length > 0) {
    logger.warn("forum.assistant: jawaban menyebut bahan terlarang — ditolak", {
      postId,
      found: prohibited,
    });
    return "failed";
  }

  // 3 — warga menang bila sudah ada komentar.
  const { data: marked } = await supabase
    .from("forum_posts")
    .update({ ai_answered_at: new Date().toISOString() })
    .eq("id", postId)
    .eq("comment_count", 0)
    .is("ai_answered_at", null)
    .select("id")
    .maybeSingle();
  if (!marked) return "skipped";

  // 4
  const { error } = await supabase.from("forum_comments").insert({
    post_id: postId,
    author_id: null,
    is_ai: true,
    ai_model: env.server.GEMINI_MODEL,
    body,
  });
  if (error) {
    logger.error("forum.assistant: komentar gagal disimpan", { code: error.code });
    // Lepas tanda agar upaya berikutnya dapat mencoba lagi.
    await supabase.from("forum_posts").update({ ai_answered_at: null }).eq("id", postId);
    return "failed";
  }

  await supabase.rpc("create_notification", {
    p_user_id: post.author_id,
    p_kind: "forum_ai_answer",
    p_title: "Pertanyaan Anda mendapat jawaban awal",
    p_link_path: `/forum/${postId}`,
  });
  return "answered";
}
