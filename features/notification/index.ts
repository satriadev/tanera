/**
 * Kontrak publik fitur Notifikasi — SPEC.md §4.4 (`/notifikasi`,
 * `/pengaturan/notifikasi`). Sumber data: Supabase.
 */

export { NotificationList } from "./components/NotificationList";
export { MarkAllReadButton } from "./components/MarkAllReadButton";
export { NotificationPreferencesForm } from "./components/NotificationPreferencesForm";

export {
  countUnreadNotifications,
  getNotificationPreferences,
  listNotifications,
} from "./server/queries";

export type { NotificationPreferences, NotificationView } from "./types";
