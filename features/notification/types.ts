import type { Database } from "@/types/database";

export type NotificationKind = Database["public"]["Enums"]["notification_kind"];

export type NotificationView = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  /** Jalur internal tujuan, mis. `/transaksi/…`. Dijamin diawali `/`. */
  linkPath: string;
  read: boolean;
  createdAt: string;
};

/** Empat kelompok yang dapat dimatikan pengguna — `notification_preferences`. */
export type NotificationPreferenceKey = "transaction" | "chat" | "forum" | "weather";

export type NotificationPreferences = Record<NotificationPreferenceKey, boolean>;
