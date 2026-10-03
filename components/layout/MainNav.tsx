"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { mainNav, secondaryNav, type NavItem } from "@/lib/config/nav";
import { cn } from "@/lib/utils";

/**
 * Navigasi aplikasi, dua tampilan dari satu sumber data.
 *
 *   SidebarNav  — ≥ 1024 px, dengan deskripsi dan kelompok sekunder
 *   BottomNav   — < 1024 px, lima item sejajar, setinggi ibu jari
 *
 * Client Component karena menandai item aktif dari `usePathname`.
 */

/** Cocok bila rute sama persis, atau berada di bawahnya. */
function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

function UnreadDot({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-caption font-semibold text-primary-foreground">
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Jumlah belum dibaca per rute. Kosong sampai modulnya dikerjakan. */
export type UnreadCounts = Partial<Record<string, number>>;

function SidebarItem({
  item,
  active,
  unread,
}: {
  item: NavItem;
  active: boolean;
  unread?: number;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-start gap-3 rounded-md px-3 py-2.5 transition-colors",
        active
          ? "bg-surface-brand text-surface-brand-foreground"
          : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
      )}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={cn("text-sm", active && "font-semibold")}>{item.label}</span>
          <UnreadDot count={item.showUnreadCount ? unread : undefined} />
        </span>
        {item.description ? (
          <span className="mt-0.5 line-clamp-1 block text-caption text-muted-foreground">
            {item.description}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function SidebarNav({ unread = {} }: { unread?: UnreadCounts }) {
  const isActive = useIsActive();

  return (
    <div className="space-y-6">
      <nav aria-label="Navigasi utama">
        <p className="px-3 pb-2 text-label uppercase text-muted-foreground">Utama</p>
        <div className="space-y-0.5">
          {mainNav.map((item) => (
            <SidebarItem
              key={item.href}
              item={item}
              active={isActive(item.href)}
              unread={unread[item.href]}
            />
          ))}
        </div>
      </nav>

      <nav aria-label="Navigasi lainnya">
        <p className="px-3 pb-2 text-label uppercase text-muted-foreground">Lainnya</p>
        <div className="space-y-0.5">
          {secondaryNav.map((item) => (
            <SidebarItem
              key={item.href}
              item={item}
              active={isActive(item.href)}
              unread={unread[item.href]}
            />
          ))}
        </div>
      </nav>
    </div>
  );
}

export function BottomNav({ unread = {} }: { unread?: UnreadCounts }) {
  const isActive = useIsActive();

  return (
    <nav
      aria-label="Navigasi utama"
      className="pb-safe fixed inset-x-0 bottom-0 z-sticky border-t border-border bg-surface lg:hidden"
    >
      <ul className="flex h-bottomnav items-stretch">
        {mainNav.map((item) => {
          const active = isActive(item.href);
          const count = item.showUnreadCount ? unread[item.href] : undefined;
          const Icon = item.icon;

          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span className="relative">
                  <Icon className="size-5" aria-hidden="true" />
                  {count ? (
                    <span
                      className="absolute -right-2 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.625rem] font-semibold leading-4 text-danger-foreground"
                      aria-label={`${count} belum dibaca`}
                    >
                      {count > 9 ? "9+" : count}
                    </span>
                  ) : null}
                </span>
                <span className={cn("text-caption", active && "font-semibold")}>
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
