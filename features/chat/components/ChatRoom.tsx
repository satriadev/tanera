"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowLeft, PanelRight, WifiOff } from "lucide-react";

import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { TransactionStatusBadge } from "@/components/shared/TransactionStatusBadge";
import { UserChip } from "@/components/shared/UserChip";
import { Button } from "@/components/ui/Button";
import { FALLBACK_NOTICES } from "@/lib/copy";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";

import { useThreadMessages } from "../hooks/useThreadMessages";
import { sendMessage } from "../server/actions";
import type { ChatMessage, ChatThreadDetail } from "../types";
import { dayKey } from "../utils";
import { Alert } from "@/components/ui/Alert";

import { ChatComposer } from "./ChatComposer";
import { MessageItem } from "./MessageItem";

/**
 * Ruang negosiasi — DEAL-01 dan DEAL-02.
 *
 * Tata letak:
 *   ≥ 1024 px  pesan di kiri, panel konteks (transaksi, kesepakatan) di kanan
 *   < 1024 px  panel konteks dilipat di atas pesan, dibuka tombol `Detail`
 *
 * Panel konteks datang dari halaman sebagai `aside` (Server Component), jadi
 * isinya — status transaksi, tombol kesepakatan — tetap dirender server dan
 * dimuat ulang lewat `router.refresh()` saat ada kejadian baru.
 */
export function ChatRoom({
  thread,
  aside,
  blockedNotice = null,
}: {
  thread: ChatThreadDetail;
  aside: React.ReactNode;
  /** AUTH-10: bila diisi, kolom tulis diganti pemberitahuan ini. */
  blockedNotice?: string | null;
}) {
  const { messages, setMessages, append, counterpartReadAt, online } = useThreadMessages(
    thread.id,
    thread.messages,
    thread.counterpartLastReadAt,
  );
  const [showContext, setShowContext] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  const lastMessage = messages[messages.length - 1];

  // Gulir ke pesan terbaru saat dibuka, saat pengguna sendiri mengirim, dan
  // saat pesan baru datang selama pengguna masih di dekat bawah halaman.
  // Jarak diukur tanpa tinggi pesan yang baru dirender — kalau tidak, pesan
  // panjang membuat pengguna yang sudah di bawah dianggap "jauh".
  useEffect(() => {
    const newestHeight =
      bottomRef.current?.previousElementSibling?.lastElementChild?.getBoundingClientRect()
        .height;
    const distance =
      document.documentElement.scrollHeight -
      (window.innerHeight + window.scrollY) -
      (newestHeight ?? 0);
    if (firstScroll.current || lastMessage?.fromViewer || distance <= 240) {
      // Dasar dokumen, bukan `bottomRef`: kotak tulis `sticky` di bawahnya
      // akan menutupi pesan terakhir bila hanya penanda yang digulir ke tepi.
      window.scrollTo({ top: document.documentElement.scrollHeight });
      firstScroll.current = false;
    }
  }, [messages.length, lastMessage?.fromViewer]);

  async function deliver(localId: string, input: { body: string; image: string | null }) {
    const result = await sendMessage({ threadId: thread.id, ...input }).catch(() => null);
    setMessages((current) =>
      current.map((m) =>
        m.id === localId
          ? result?.ok
            ? result.data
            : { ...m, delivery: "failed" as const }
          : m,
      ),
    );
  }

  function handleSend(input: { body: string; image: string | null }) {
    const localId = `lokal-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: localId,
      kind: input.image ? "image" : "text",
      body: input.body || null,
      imageUrl: input.image,
      fromViewer: true,
      senderName: null,
      createdAt: new Date().toISOString(),
      agreement: null,
      delivery: "sending",
    };
    append([optimistic]);
    void deliver(localId, input);
  }

  function retry(message: ChatMessage) {
    setMessages((current) =>
      current.map((m) =>
        m.id === message.id ? { ...m, delivery: "sending" as const } : m,
      ),
    );
    void deliver(message.id, { body: message.body ?? "", image: message.imageUrl });
  }

  const lastOwnId = [...messages].reverse().find((m) => m.fromViewer && !m.delivery)?.id;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section
        aria-label={`Obrolan dengan ${thread.counterpart.fullName}`}
        className="min-w-0"
      >
        {/* Kepala ruang */}
        <header className="sticky top-topbar z-dropdown -mx-4 border-b border-border bg-surface px-4 py-3 md:-mx-6 md:px-6 lg:mx-0 lg:rounded-t-lg lg:border lg:px-5">
          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="ghost"
              size="icon-sm"
              aria-label="Kembali ke daftar obrolan"
            >
              <Link href="/obrolan">
                <ArrowLeft aria-hidden="true" />
              </Link>
            </Button>
            <div className="min-w-0 flex-1">
              <UserChip user={thread.counterpart} showArea />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
            <span className="min-w-0 truncate text-sm font-medium">
              {thread.listing.title}
            </span>
            <TradeModeLabel mode={thread.listing.tradeMode} />
            {thread.transaction ? (
              <TransactionStatusBadge status={thread.transaction.status} />
            ) : null}
          </div>
        </header>

        {!online ? (
          <p
            role="status"
            className="mt-4 flex items-center gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm"
          >
            <WifiOff className="size-4 text-warning" aria-hidden="true" />
            {FALLBACK_NOTICES.realtimeReconnecting}
          </p>
        ) : null}

        {/* Pesan */}
        <div className="lg:rounded-b-lg lg:border lg:border-t-0 lg:border-border lg:bg-surface">
          {messages.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-body-strong">Belum ada pesan</p>
              <p className="mx-auto mt-1 max-w-prose text-sm text-muted-foreground">
                Mulai dengan menanyakan kesegaran, jumlah, atau waktu pengambilan. Riwayat
                obrolan ini menjadi catatan negosiasi Anda.
              </p>
            </div>
          ) : (
            <ol
              className="space-y-3 py-4 lg:px-5"
              aria-live="polite"
              aria-relevant="additions"
            >
              {messages.map((message, index) => {
                const previous = messages[index - 1];
                const newDay =
                  !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
                return (
                  <Fragment key={message.id}>
                    {newDay ? (
                      <li className="flex items-center gap-3 py-2" aria-hidden="true">
                        <span className="h-px flex-1 bg-border" />
                        <span className="text-caption text-muted-foreground">
                          {dayLabel(message.createdAt)}
                        </span>
                        <span className="h-px flex-1 bg-border" />
                      </li>
                    ) : null}
                    <MessageItem
                      message={message}
                      read={
                        message.id === lastOwnId &&
                        counterpartReadAt !== null &&
                        counterpartReadAt >= message.createdAt
                      }
                      onRetry={
                        message.delivery === "failed" ? () => retry(message) : undefined
                      }
                    />
                  </Fragment>
                );
              })}
            </ol>
          )}
          <div ref={bottomRef} />

          <div className="sticky bottom-bottomnav z-dropdown -mx-4 md:-mx-6 lg:bottom-0 lg:mx-0">
            {blockedNotice ? (
              <Alert tone="warning" title="Pesan tidak dapat dikirim">
                {blockedNotice}
              </Alert>
            ) : (
              <ChatComposer onSend={handleSend} />
            )}
          </div>
        </div>
      </section>

      {/* Panel konteks — dirender SEKALI. Di mobile tampil di atas pesan dan
          dilipat; di desktop menjadi kolom kanan yang menempel. */}
      <aside
        aria-label="Detail transaksi"
        className="order-first space-y-3 lg:sticky lg:top-[calc(theme(spacing.topbar)+1.5rem)] lg:order-none"
      >
        <Button
          variant="secondary"
          block
          className="lg:hidden"
          aria-expanded={showContext}
          aria-controls="konteks-obrolan"
          onClick={() => setShowContext((value) => !value)}
        >
          <PanelRight aria-hidden="true" />
          {showContext ? "Sembunyikan detail transaksi" : "Lihat detail transaksi"}
        </Button>
        <div
          id="konteks-obrolan"
          className={cn("space-y-4 lg:block", showContext ? "block" : "hidden")}
        >
          {aside}
        </div>
      </aside>
    </div>
  );
}

function dayLabel(iso: string): string {
  const key = dayKey(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (key === dayKey(today.toISOString())) return "Hari ini";
  if (key === dayKey(yesterday.toISOString())) return "Kemarin";
  return formatDate(iso);
}
