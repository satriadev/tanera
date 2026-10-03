import { z } from "zod";

export const resolveReportSchema = z.object({
  reportId: z.uuid(),
  status: z.enum(["actioned", "dismissed"]),
  note: z
    .string()
    .trim()
    .min(3, "Tulis alasan singkat, minimal 3 karakter")
    .max(500, "Catatan maksimal 500 karakter"),
});
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;

export const createReportSchema = z.object({
  targetType: z.enum(["listing", "forum_post", "forum_comment", "user"]),
  // Bukan z.uuid(): katalog tiruan memakai ID seperti `lst-01-cabai-rawit`;
  // database tetap menolak ID yang bukan UUID.
  targetId: z.string().min(1).max(64),
  reason: z
    .string()
    .trim()
    .min(10, "Jelaskan masalahnya, minimal 10 karakter")
    .max(500, "Alasan maksimal 500 karakter"),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;
