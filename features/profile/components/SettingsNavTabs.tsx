"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, MapPin, ShieldCheck, CreditCard, Bell } from "lucide-react";

import { settingsNav } from "@/lib/config/nav";
import { cn } from "@/lib/utils";

const ICONS = {
  "/pengaturan/profil": User,
  "/pengaturan/lokasi": MapPin,
  "/pengaturan/pembayaran": CreditCard,
  "/pengaturan/notifikasi": Bell,
  "/pengaturan/keamanan": ShieldCheck,
};

export function SettingsNavTabs() {
  const pathname = usePathname();

  return (
    <div className="no-scrollbar w-full overflow-x-auto border-b border-border bg-surface">
      <nav className="flex min-w-max items-center gap-1 px-1 pb-[-1px] sm:gap-2 sm:px-0">
        {settingsNav.map((item) => {
          const isActive = pathname === item.href;
          const Icon = ICONS[item.href as keyof typeof ICONS] || User;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-all sm:px-4",
                isActive
                  ? "border-primary bg-brand-50/50 font-semibold text-primary"
                  : "border-transparent text-muted-foreground hover:bg-surface-muted/60 hover:text-foreground",
              )}
            >
              <Icon
                className={cn(
                  "size-4",
                  isActive ? "text-primary" : "text-muted-foreground",
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
