import { CircleCheck, Hourglass, Lock } from "lucide-react";

import { Money } from "@/components/shared/Money";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { ESCROW_AUTO_RELEASE_EXPLAINER } from "@/lib/copy";
import { formatDateTime } from "@/lib/date";
import { cn } from "@/lib/utils";

import type { EscrowSummary, LedgerEntry } from "../types";

/**
 * Rekening bersama — SPEC.md §4.9: nominal, status dana, kapan dilepas.
 *
 * Menyebut terang-terangan siapa yang dapat melepas dana (pembeli atau
 * otomatis 72 jam). BR-02 bukan hanya aturan sistem, tetapi juga janji yang
 * perlu dibaca kedua pihak.
 */

const ENTRY_LABEL: Record<LedgerEntry["kind"], string> = {
  hold: "Dana ditahan",
  release: "Diteruskan ke penjual",
  fee: "Biaya layanan",
  balance_hold: "Penyeimbang ditahan",
  balance_release: "Penyeimbang diteruskan",
};

export function EscrowPanel({ escrow }: { escrow: EscrowSummary }) {
  if (!escrow.usesEscrow) {
    return (
      <section
        aria-labelledby="rekening-bersama"
        className="space-y-2 rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h2 id="rekening-bersama" className="flex items-center gap-2 text-body-strong">
          <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
          Rekening bersama
        </h2>
        <p className="text-sm text-muted-foreground">
          Barter ini tanpa uang penyeimbang, jadi tidak ada uang yang ditahan. Barter
          selesai setelah kedua pihak saling mengonfirmasi penerimaan.
        </p>
      </section>
    );
  }

  const payee = escrow.payeeName ?? "penerima";
  const state =
    escrow.state === "released"
      ? {
          icon: CircleCheck,
          tone: "text-success",
          text: `Dana sudah diteruskan ke ${payee}`,
        }
      : escrow.state === "held"
        ? { icon: Lock, tone: "text-primary", text: "Dana ditahan Tanera" }
        : {
            icon: Hourglass,
            tone: "text-warning",
            text:
              escrow.status === "cancelled"
                ? "Tidak ada dana. Transaksi dibatalkan."
                : escrow.viewerIsPayer
                  ? "Menunggu pembayaran dari Anda"
                  : `Menunggu pembayaran dari ${escrow.payerName ?? "pembayar"}`,
          };
  const StateIcon = state.icon;

  return (
    <section
      aria-labelledby="rekening-bersama"
      className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <h2 id="rekening-bersama" className="flex items-center gap-2 text-body-strong">
        <Lock className="size-4 text-primary" aria-hidden="true" />
        Rekening bersama
      </h2>

      <p className="flex items-center gap-2 text-sm font-medium">
        <StateIcon className={cn("size-4 shrink-0", state.tone)} aria-hidden="true" />
        {state.text}
      </p>

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">
            {escrow.type === "barter" ? "Uang penyeimbang" : "Dibayar pembeli"}
          </dt>
          <dd>
            <Money amount={escrow.amount} />
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Biaya layanan</dt>
          <dd>
            − <Money amount={escrow.serviceFee} className="font-normal" />
          </dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-border pt-2">
          <dt>Diterima {payee}</dt>
          <dd>
            <Money amount={escrow.amount - escrow.serviceFee} />
          </dd>
        </div>
      </dl>

      {escrow.state === "held" ? (
        <div className="space-y-1 rounded-md bg-surface-muted p-3 text-sm">
          {escrow.autoReleaseAt ? (
            <p className="font-medium">
              Dilepas otomatis {formatDateTime(escrow.autoReleaseAt)} bila belum
              dikonfirmasi.
            </p>
          ) : null}
          <p className="text-muted-foreground">
            {escrow.viewerIsPayer
              ? ESCROW_AUTO_RELEASE_EXPLAINER
              : "Dana diteruskan ke Anda setelah penerima barang mengonfirmasi, atau otomatis 72 jam setelah barang ditandai tiba. Penjual tidak dapat mencairkannya sendiri."}
          </p>
        </div>
      ) : null}

      {escrow.entries.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-label uppercase text-muted-foreground">Buku besar</h3>
          <ol className="space-y-2">
            {escrow.entries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{ENTRY_LABEL[entry.kind]}</span>
                  <span className="block text-caption text-muted-foreground">
                    {entry.reason} · {entry.actorLabel} ·{" "}
                    <RelativeTime value={entry.createdAt} variant="smart" />
                  </span>
                </span>
                <Money amount={entry.amount} className="shrink-0" />
              </li>
            ))}
          </ol>
          <p className="text-caption text-muted-foreground">
            Catatan buku besar hanya dapat ditambah, tidak dapat diubah atau dihapus.
          </p>
        </div>
      ) : null}
    </section>
  );
}
