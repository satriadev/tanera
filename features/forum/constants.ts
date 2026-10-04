import type { ForumSortOption, ForumTabOption, ForumStatusOption } from "./types";

export const FORUM_TABS: readonly {
  id: ForumTabOption;
  label: string;
  description: string;
}[] = [
  { id: "semua", label: "Semua", description: "Seluruh diskusi komunitas" },
  { id: "tips", label: "Tips Berbagi", description: "Pengalaman & metode bertani warga" },
  {
    id: "tanya",
    label: "Tanya Masalah",
    description: "Kendala hama, penyakit & budidaya",
  },
] as const;

export const FORUM_SORT_OPTIONS: readonly {
  id: ForumSortOption;
  label: string;
}[] = [
  { id: "terbaru", label: "Terbaru" },
  { id: "weekly_hits", label: "Weekly Hits 🔥" },
  { id: "belum_terjawab", label: "Belum Terjawab" },
  { id: "terpopuler", label: "Paling Ramai" },
] as const;

export const FORUM_STATUS_OPTIONS: readonly {
  id: ForumStatusOption;
  label: string;
}[] = [
  { id: "semua", label: "Semua Status" },
  { id: "terjawab", label: "Sudah Terjawab" },
  { id: "belum_terjawab", label: "Menunggu Bantuan" },
  { id: "ai_only", label: "Baru Dijawab AI" },
] as const;
