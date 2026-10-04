import type { Metadata } from "next";
import { Bell } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  MarkAllReadButton,
  NotificationList,
  listNotifications,
} from "@/features/notification";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Notifikasi",
  robots: { index: false },
};

export default async function NotificationsPage() {
  await requireOnboardedPage();
  const result = await listNotifications();
  const hasUnread = result.ok && result.data.some((n) => !n.read);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Notifikasi"
        description="Kabar terbaru dari transaksi, pesan, dan komunitas Anda."
      />

      {!result.ok ? (
        <ErrorState code={result.code} />
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada notifikasi"
          description="Kabar tentang transaksi, pesan, dan balasan forum akan muncul di sini."
          action={{ label: "Atur Notifikasi", href: "/pengaturan/notifikasi" }}
        />
      ) : (
        <div className="space-y-3">
          {hasUnread ? (
            <div className="flex justify-end">
              <MarkAllReadButton />
            </div>
          ) : null}
          <NotificationList notifications={result.data} />
        </div>
      )}
    </div>
  );
}
