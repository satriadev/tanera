import Image from "next/image";
import { CheckCheck, CircleAlert, Info } from "lucide-react";

import { AgreementCard } from "@/components/shared/AgreementCard";
import { Button } from "@/components/ui/Button";
import { formatTime } from "@/lib/date";
import { cn } from "@/lib/utils";

import type { ChatMessage } from "../types";

/**
 * Satu pesan. Empat bentuk, satu komponen — DEAL-02:
 *   teks/gambar  → gelembung (milik sendiri di kanan, permukaan brand)
 *   sistem       → baris di tengah, netral, tanpa gelembung
 *   kesepakatan  → kartu kesepakatan, sejajar pengirimnya
 *
 * Tanpa `"use client"` sendiri: dirender di dalam `ChatRoom`.
 */
export function MessageItem({
  message,
  read,
  onRetry,
}: {
  message: ChatMessage;
  /** Penanda `Dibaca` — hanya di pesan terakhir milik sendiri. */
  read: boolean;
  onRetry?: () => void;
}) {
  if (message.kind === "system") {
    return (
      <li className="flex justify-center px-2">
        <p className="flex max-w-prose items-start gap-2 rounded-md bg-surface-muted px-3 py-2 text-center text-caption text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {message.body}
            <span className="ml-2 whitespace-nowrap">
              {formatTime(message.createdAt)}
            </span>
          </span>
        </p>
      </li>
    );
  }

  const own = message.fromViewer;

  return (
    <li className={cn("flex flex-col gap-1", own ? "items-end" : "items-start")}>
      {message.kind === "agreement" && message.agreement ? (
        <AgreementCard agreement={message.agreement} />
      ) : (
        <div
          className={cn(
            "max-w-[85%] overflow-hidden rounded-lg border sm:max-w-[70%]",
            own
              ? "border-brand-200 bg-surface-brand text-foreground"
              : "border-border bg-surface text-foreground",
            message.delivery === "failed" && "border-danger/40",
          )}
        >
          {message.imageUrl ? (
            <a href={message.imageUrl} target="_blank" rel="noreferrer" className="block">
              <Image
                src={message.imageUrl}
                alt={message.body ? `Gambar: ${message.body}` : "Gambar yang dikirim"}
                width={480}
                height={360}
                unoptimized
                className="h-auto max-h-80 w-full object-cover"
              />
            </a>
          ) : null}
          {message.body ? (
            <p className="whitespace-pre-line break-words px-3 py-2 text-body">
              {message.body}
            </p>
          ) : null}
        </div>
      )}

      <p className="flex items-center gap-2 px-1 text-caption text-muted-foreground">
        {message.delivery === "sending" ? (
          "Mengirim…"
        ) : message.delivery === "failed" ? (
          <>
            <CircleAlert className="size-4 text-danger" aria-hidden="true" />
            <span className="text-danger">Gagal terkirim</span>
            {onRetry ? (
              <Button variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
                Coba lagi
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
            {own && read ? (
              <span className="inline-flex items-center gap-1">
                <CheckCheck className="size-4" aria-hidden="true" />
                Dibaca
              </span>
            ) : null}
          </>
        )}
      </p>
    </li>
  );
}
