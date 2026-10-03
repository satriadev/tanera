import Link from "next/link";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { TransactionStatusBadge } from "@/components/shared/TransactionStatusBadge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils";

import type { ChatThreadSummary, ThreadRoleFilter } from "../types";

/**
 * Daftar ruang negosiasi. Satu baris = satu pasangan pengguna + satu listing
 * (DEAL-01). Baris dengan pesan belum dibaca ditebalkan DAN diberi angka —
 * bukan hanya titik berwarna.
 */
export function ThreadList({ threads }: { threads: ChatThreadSummary[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {threads.map((thread) => (
        <li key={thread.id}>
          <ThreadRow thread={thread} />
        </li>
      ))}
    </ul>
  );
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function ThreadRow({ thread }: { thread: ChatThreadSummary }) {
  const unread = thread.unreadCount > 0;

  return (
    <Link
      href={`/obrolan/${thread.id}`}
      className="flex gap-3 p-4 transition-colors hover:bg-surface-muted sm:px-5"
    >
      <Avatar className="size-10">
        {thread.counterpart.avatarUrl ? (
          <AvatarImage src={thread.counterpart.avatarUrl} alt="" />
        ) : null}
        <AvatarFallback>{initials(thread.counterpart.fullName)}</AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className={cn("truncate text-sm", unread ? "font-semibold" : "font-medium")}>
            {thread.counterpart.fullName}
          </p>
          {thread.lastMessage ? (
            <RelativeTime
              value={thread.lastMessage.at}
              variant="smart"
              className="shrink-0"
            />
          ) : null}
        </div>

        <p className="truncate text-caption text-muted-foreground">
          {thread.viewerRole === "supplier" ? "Menanyakan" : "Anda menanyakan"}{" "}
          {thread.listing.title}
        </p>

        <div className="flex items-center justify-between gap-3">
          <p
            className={cn(
              "truncate text-sm",
              unread ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {thread.lastMessage
              ? `${thread.lastMessage.fromViewer ? "Anda: " : ""}${thread.lastMessage.preview}`
              : "Belum ada pesan"}
          </p>
          {unread ? (
            <span
              className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-caption font-semibold text-primary-foreground"
              aria-label={`${thread.unreadCount} pesan belum dibaca`}
            >
              {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
            </span>
          ) : null}
        </div>

        {thread.transaction ? (
          <TransactionStatusBadge status={thread.transaction.status} />
        ) : null}
      </div>
    </Link>
  );
}

const FILTERS: { value: ThreadRoleFilter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "beli", label: "Saya membeli" },
  { value: "jual", label: "Saya menjual" },
];

export function ThreadFilters({ active }: { active: ThreadRoleFilter }) {
  return (
    <nav aria-label="Saring obrolan">
      <ul className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const selected = filter.value === active;
          return (
            <li key={filter.value}>
              <Link
                href={
                  filter.value === "semua" ? "/obrolan" : `/obrolan?peran=${filter.value}`
                }
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center rounded-sm border px-3 text-sm transition-colors sm:h-control-sm",
                  selected
                    ? "border-brand-200 bg-surface-brand font-medium text-surface-brand-foreground"
                    : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
                )}
              >
                {filter.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
