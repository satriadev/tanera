"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  CloudRain,
  FileSignature,
  Lock,
  MessageCircle,
  MessagesSquare,
  Receipt,
  Repeat,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { cn } from "@/lib/utils";

import { markNotificationRead } from "../server/actions";
import type { NotificationKind, NotificationView } from "../types";

/**
 * Daftar notifikasi. Setiap baris adalah tautan ke tujuannya; membukanya
 * sekaligus menandai sudah dibaca (tanpa menunggu server — navigasi tidak
 * boleh tertahan oleh penandaan).
 *
 * Belum dibaca ditandai TIGA cara: titik, huruf tebal, dan teks tersembunyi
 * "Belum dibaca" untuk pembaca layar.
 *
 * Ikon mengikuti SPEC.md §7.8 — satu konsep satu ikon. Jawaban AI forum
 * memakai ikon forum, bukan `sparkle` (hanya untuk `<AiNotice>`).
 */

const KIND_ICON: Record<NotificationKind, LucideIcon> = {
  transaction_action: Receipt,
  agreement_signed: FileSignature,
  payment_received: Banknote,
  escrow_released: Lock,
  delivery_update: Truck,
  new_message: MessageCircle,
  barter_offer: Repeat,
  forum_reply: MessagesSquare,
  forum_ai_answer: MessagesSquare,
  weather_alert: CloudRain,
  badge_earned: ShieldCheck,
};

export function NotificationList({
  notifications,
}: {
  notifications: NotificationView[];
}) {
  const [, startTransition] = useTransition();
  const [items, markReadLocally] = useOptimistic(
    notifications,
    (current: NotificationView[], id: string) =>
      current.map((item) => (item.id === id ? { ...item, read: true } : item)),
  );

  function open(item: NotificationView) {
    if (item.read) return;
    startTransition(async () => {
      markReadLocally(item.id);
      await markNotificationRead({ notificationId: item.id });
    });
  }

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {items.map((item) => {
        const Icon = KIND_ICON[item.kind];
        return (
          <li key={item.id}>
            <Link
              href={item.linkPath}
              onClick={() => open(item)}
              className={cn(
                "flex gap-3 px-4 py-3 transition-colors hover:bg-surface-muted",
                "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary/20",
                !item.read && "bg-surface-brand",
              )}
            >
              <Icon
                className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="flex items-start gap-2">
                  <span className={cn("text-sm", !item.read && "font-semibold")}>
                    {item.title}
                  </span>
                  {!item.read ? (
                    <>
                      <span
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Belum dibaca</span>
                    </>
                  ) : null}
                </span>
                {item.body ? (
                  <span className="block text-sm text-muted-foreground">{item.body}</span>
                ) : null}
                <RelativeTime value={item.createdAt} className="block text-caption" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
