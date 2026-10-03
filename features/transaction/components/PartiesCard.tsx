import Link from "next/link";
import { Lock, MapPin, MessageCircle, Phone } from "lucide-react";

import { UserChip } from "@/components/shared/UserChip";
import { Button } from "@/components/ui/Button";
import { CONTACT_LOCKED_EXPLAINER } from "@/lib/copy";

import type { TransactionDetail } from "../types";

/**
 * Pihak transaksi + kontak — SPEC.md §4.9 dan §9.9.
 *
 * Telepon dan alamat lengkap baru tampil setelah kesepakatan terkunci. Sebelum
 * itu yang tampil hanya label area, dengan penjelasan mengapa — bukan kotak
 * kosong tanpa keterangan.
 */
export function PartiesCard({ transaction }: { transaction: TransactionDetail }) {
  const counterpartRole = transaction.viewerRole === "supplier" ? "Pembeli" : "Penjual";
  const contact = transaction.contact;

  return (
    <section
      aria-labelledby="pihak"
      className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <h2 id="pihak" className="text-body-strong">
        {counterpartRole}
      </h2>

      <UserChip user={transaction.counterpart} showArea />

      {contact ? (
        <dl className="space-y-2 text-sm">
          <div className="flex items-start gap-2">
            <dt className="sr-only">Telepon</dt>
            <Phone
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <dd>
              <a
                href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                className="text-primary hover:underline"
              >
                {contact.phone}
              </a>
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <dt className="sr-only">Alamat</dt>
            <MapPin
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <dd>{contact.address}</dd>
          </div>
        </dl>
      ) : (
        <p className="flex items-start gap-2 rounded-md bg-surface-muted p-3 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {transaction.status === "cancelled"
            ? "Kontak tidak dibuka karena transaksi dibatalkan."
            : CONTACT_LOCKED_EXPLAINER}
        </p>
      )}

      {transaction.threadId ? (
        <Button asChild variant="secondary" block>
          <Link href={`/obrolan/${transaction.threadId}`}>
            <MessageCircle aria-hidden="true" />
            Buka Obrolan
          </Link>
        </Button>
      ) : null}
    </section>
  );
}
