import type { ReportStatus, ReportTarget } from "./types";

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Menunggu",
  actioned: "Ditindaklanjuti",
  dismissed: "Diabaikan",
};

export const REPORT_TARGET_LABEL: Record<ReportTarget, string> = {
  listing: "Listing",
  forum_post: "Kiriman forum",
  forum_comment: "Komentar forum",
  user: "Pengguna",
};

/** Nama yang dapat dibaca untuk kunci `feature_flags`. */
export const FEATURE_FLAG_LABEL: Record<string, string> = {
  ai_plant_doctor: "AI Dokter Tanaman",
  ai_barter_arbiter: "AI Penilai Barter",
  ai_logistics_advice: "AI Saran Logistik",
  ai_forum_assistant: "AI Asisten Forum",
  ai_listing_quality: "AI Kualitas Listing",
};
