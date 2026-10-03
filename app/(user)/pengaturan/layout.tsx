import { PageHeader } from "@/components/layout/PageHeader";
import { SettingsNavTabs } from "@/features/profile";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan"
        description="Kelola profil, jangkauan wilayah, dan keamanan akun Anda di Tanera."
      />

      <div className="space-y-6">
        <SettingsNavTabs />
        <div className="max-w-4xl">{children}</div>
      </div>
    </div>
  );
}
