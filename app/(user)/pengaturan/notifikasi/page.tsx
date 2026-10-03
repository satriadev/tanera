import type { Metadata } from "next";

import { ErrorState } from "@/components/shared/ErrorState";
import {
  NotificationPreferencesForm,
  getNotificationPreferences,
} from "@/features/notification";

export const metadata: Metadata = {
  title: "Pengaturan Notifikasi",
  robots: { index: false },
};

export default async function SettingsNotificationsPage() {
  const result = await getNotificationPreferences();

  return (
    <section aria-labelledby="judul-notifikasi" className="space-y-4">
      <div className="space-y-1">
        <h2 id="judul-notifikasi" className="text-h3">
          Notifikasi
        </h2>
        <p className="text-sm text-muted-foreground">
          Pilih kabar yang ingin Anda terima. Perubahan langsung tersimpan.
        </p>
      </div>
      {result.ok ? (
        <NotificationPreferencesForm preferences={result.data} />
      ) : (
        <ErrorState code={result.code} />
      )}
    </section>
  );
}
