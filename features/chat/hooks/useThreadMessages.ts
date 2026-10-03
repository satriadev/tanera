"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchMessagesSince, markThreadRead } from "../server/actions";
import type { ChatMessage } from "../types";

/**
 * Pesan satu ruang obrolan, diperbarui terus — DEAL-02.
 *
 * Jalur utama yang dituju adalah Supabase Realtime (`chat_messages` sudah
 * masuk publikasi Realtime di migrasi 001400). Selama data masih tiruan,
 * hook ini memakai jalur cadangan SPEC.md §9.10: polling 10 detik, dengan
 * indikator `Menyambung ulang…` bila gagal.
 *
 * BE — pasang langganan di efek di bawah:
 *   const channel = createClient()
 *     .channel(`thread:${threadId}`)
 *     .on("postgres_changes",
 *         { event: "INSERT", schema: "public", table: "chat_messages",
 *           filter: `thread_id=eq.${threadId}` },
 *         () => void pull())
 *     .subscribe((status) => setOnline(status === "SUBSCRIBED"));
 * Muatan Realtime TIDAK dipakai langsung: ia baris mentah tanpa kartu
 * kesepakatan dan URL gambar bertanda tangan, jadi tetap ambil lewat `pull`.
 */

const POLL_INTERVAL_MS = 10_000;

export function useThreadMessages(
  threadId: string,
  initial: ChatMessage[],
  initialCounterpartReadAt: string | null,
) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [counterpartReadAt, setCounterpartReadAt] = useState(initialCounterpartReadAt);
  const [online, setOnline] = useState(true);
  const latestRef = useRef<string>(new Date(0).toISOString());

  // Data server yang lebih baru (mis. setelah router.refresh) menggantikan
  // salinan lokal, kecuali pesan yang masih dikirim. Pola "menyesuaikan
  // state saat props berubah" — dilakukan saat render, bukan di efek.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (initial !== seenInitial) {
    setSeenInitial(initial);
    setMessages((current) => [
      ...initial,
      ...current.filter((m) => m.delivery !== undefined),
    ]);
  }

  // Penanda waktu pesan terakhir yang sudah dikonfirmasi server.
  useEffect(() => {
    const confirmed = messages.filter((m) => m.delivery === undefined).at(-1);
    if (confirmed && confirmed.createdAt > latestRef.current)
      latestRef.current = confirmed.createdAt;
  }, [messages]);

  const append = useCallback((incoming: ChatMessage[]) => {
    if (incoming.length === 0) return;
    setMessages((current) => {
      const known = new Set(current.map((m) => m.id));
      const fresh = incoming.filter((m) => !known.has(m.id));
      return fresh.length > 0 ? [...current, ...fresh] : current;
    });
  }, []);

  const pull = useCallback(async () => {
    const result = await fetchMessagesSince({ threadId, after: latestRef.current }).catch(
      () => null,
    );
    if (!result || !result.ok) {
      setOnline(false);
      return;
    }
    setOnline(true);
    setCounterpartReadAt(result.data.counterpartLastReadAt);
    const fromOthers = result.data.messages.filter((m) => !m.fromViewer);
    append(result.data.messages);

    if (fromOthers.length > 0) {
      void markThreadRead({ threadId });
      // Pesan sistem dan kartu kesepakatan mengubah status transaksi —
      // panel samping (dirender server) perlu dimuat ulang.
      if (fromOthers.some((m) => m.kind === "system" || m.kind === "agreement"))
        router.refresh();
    }
  }, [append, router, threadId]);

  useEffect(() => {
    void markThreadRead({ threadId });
    const timer = window.setInterval(() => void pull(), POLL_INTERVAL_MS);
    const onFocus = () => void pull();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [pull, threadId]);

  return { messages, setMessages, append, counterpartReadAt, online };
}
