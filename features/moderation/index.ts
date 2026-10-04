/**
 * Kontrak publik fitur Moderasi — SPEC.md §4.5. Hanya untuk peran
 * `moderator`; rute `(admin)` memberi 404 kepada pengguna lain.
 *
 * Aman untuk Client Component: kueri (`server-only`) tidak diekspor di sini.
 * Halaman di `app/` mengimpornya dari `@/features/moderation/server/queries`.
 */

export { FeatureFlagList } from "./components/FeatureFlagList";
export { ReportButton } from "./components/ReportButton";
export { ReportList } from "./components/ReportList";

export { REPORT_STATUS_LABEL } from "./constants";
export { createReport } from "./server/actions";

export type { FeatureFlagView, ReportStatus, ReportView } from "./types";
