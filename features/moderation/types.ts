import type { Database } from "@/types/database";

export type ReportStatus = Database["public"]["Enums"]["report_status"];
export type ReportTarget = Database["public"]["Enums"]["report_target"];

export type ReportView = {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  /** Tautan ke konten yang dilaporkan, bila dapat dibuka langsung. */
  targetHref: string | null;
  reason: string;
  status: ReportStatus;
  reporterName: string;
  handlerName: string | null;
  handledAt: string | null;
  note: string | null;
  createdAt: string;
};

export type FeatureFlagView = {
  key: string;
  enabled: boolean;
  note: string | null;
  updatedAt: string;
};
