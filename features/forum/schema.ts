import { z } from "zod";
import { FORUM_POST_KINDS } from "@/types/domain";

export const forumFilterSchema = z.object({
  tab: z.enum(["semua", "tips", "tanya"]).optional().default("semua"),
  sort: z
    .enum(["terbaru", "weekly_hits", "belum_terjawab", "terpopuler"])
    .optional()
    .default("terbaru"),
  category: z.string().optional(),
  status: z
    .enum(["semua", "terjawab", "belum_terjawab", "ai_only"])
    .optional()
    .default("semua"),
  q: z.string().optional(),
});

export type ForumFilterInput = z.infer<typeof forumFilterSchema>;

export const createForumPostSchema = z.object({
  kind: z.enum(FORUM_POST_KINDS, {
    message: "Pilih jenis kiriman (Tips Berbagi atau Tanya Masalah)",
  }),
  title: z
    .string()
    .min(5, "Judul minimal 5 karakter")
    .max(140, "Judul maksimal 140 karakter"),
  body: z
    .string()
    .min(10, "Isi kiriman minimal 10 karakter")
    .max(5000, "Isi kiriman maksimal 5000 karakter"),
  categoryId: z.string().uuid("Kategori tidak valid").optional().nullable(),
  imagePath: z.string().optional().nullable(),
  /** DOC-07: kiriman `Tanyakan ke Warga` dari hasil Dokter Tanaman. */
  diagnosisId: z.string().uuid("Diagnosis tidak valid").optional().nullable(),
});

export type CreateForumPostInput = z.infer<typeof createForumPostSchema>;

export const createForumCommentSchema = z.object({
  postId: z.string().uuid("Post ID tidak valid"),
  parentId: z.string().uuid().optional().nullable(),
  body: z
    .string()
    .min(5, "Komentar minimal 5 karakter")
    .max(2000, "Komentar maksimal 2000 karakter"),
});

export type CreateForumCommentInput = z.infer<typeof createForumCommentSchema>;

export const toggleVoteSchema = z.object({
  targetType: z.enum(["post", "comment"]),
  targetId: z.uuid(),
  /** Untuk invalidasi halaman detail. */
  postId: z.uuid(),
});

export const acceptAnswerSchema = z.object({
  postId: z.uuid(),
  commentId: z.uuid(),
});
