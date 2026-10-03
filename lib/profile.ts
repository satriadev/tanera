import type { Tables } from "@/types/database";
import type { UserSummary } from "@/types/domain";

/**
 * Pemetaan baris `profiles` → `UserSummary` yang dipakai lintas fitur
 * (obrolan, transaksi, kesepakatan).
 *
 * Kolom di bawah adalah satu-satunya yang boleh dibaca untuk menampilkan
 * pihak lain. `phone` sengaja TIDAK ada — nomor telepon hanya terbuka lewat
 * `get_counterparty_address()` setelah kesepakatan terkunci (SPEC.md §9.9).
 */

export const PROFILE_SUMMARY_COLUMNS =
  "id, username, full_name, avatar_url, trust_score, area_label, completed_transactions";

export type ProfileSummaryRow = Pick<
  Tables<"profiles">,
  | "id"
  | "username"
  | "full_name"
  | "avatar_url"
  | "trust_score"
  | "area_label"
  | "completed_transactions"
>;

export function toUserSummary(row: ProfileSummaryRow | undefined | null): UserSummary {
  return {
    id: row?.id ?? "",
    username: row?.username ?? "",
    fullName: row?.full_name ?? "Warga Tanera",
    avatarUrl: row?.avatar_url ?? null,
    trustScore: row?.trust_score ?? 60,
    badges: [],
    areaLabel: row?.area_label ?? null,
  };
}
