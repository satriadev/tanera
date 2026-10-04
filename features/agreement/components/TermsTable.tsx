import { Repeat } from "lucide-react";

import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { cn } from "@/lib/utils";

import type { ParsedTerms } from "../types";

/**
 * Isi kesepakatan dalam bentuk tabel — dipakai dokumen, ringkasan di halaman
 * transaksi, dan pratinjau komposer, supaya ketiganya tidak pernah berbeda.
 *
 * Di bawah 640 px kolom Jumlah dan Harga dilipat ke baris keterangan di
 * bawah nama barang, supaya tabel muat di 360 px tanpa digulir.
 * `overflow-x-auto` tetap dipasang sebagai pengaman (SPEC.md §7.7).
 */
export function TermsTable({
  terms,
  supplierName,
  buyerName,
  className,
}: {
  terms: ParsedTerms;
  supplierName: string;
  buyerName: string;
  className?: string;
}) {
  if (terms.kind === "sale") {
    const sellerReceives = terms.totalAmount - terms.serviceFee;
    return (
      <div className={cn("overflow-x-auto", className)}>
        <table className="w-full text-sm">
          <caption className="sr-only">Rincian jual-beli</caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th
                scope="col"
                className="py-2 pr-3 text-label uppercase text-muted-foreground"
              >
                Barang
              </th>
              <th
                scope="col"
                className="hidden py-2 pr-3 text-right text-label uppercase text-muted-foreground sm:table-cell"
              >
                Jumlah
              </th>
              <th
                scope="col"
                className="hidden py-2 pr-3 text-right text-label uppercase text-muted-foreground sm:table-cell"
              >
                Harga
              </th>
              <th
                scope="col"
                className="py-2 text-right text-label uppercase text-muted-foreground"
              >
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <td className="py-3 pr-3">
                {terms.itemName}
                <span className="mt-0.5 block text-caption text-muted-foreground sm:hidden">
                  <Quantity
                    value={terms.quantity}
                    unit={terms.unit}
                    className="font-normal"
                  />{" "}
                  ×{" "}
                  <Money
                    amount={terms.unitPrice}
                    unit={terms.unit}
                    className="font-normal"
                  />
                </span>
              </td>
              <td className="hidden py-3 pr-3 text-right sm:table-cell">
                <Quantity value={terms.quantity} unit={terms.unit} />
              </td>
              <td className="hidden py-3 pr-3 text-right sm:table-cell">
                <Money amount={terms.unitPrice} unit={terms.unit} />
              </td>
              <td className="py-3 text-right">
                <Money amount={terms.totalAmount} />
              </td>
            </tr>
          </tbody>
        </table>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="font-semibold">Dibayar pembeli</dt>
            <dd>
              <Money amount={terms.totalAmount} className="text-body" />
            </dd>
          </div>
          <div className="flex justify-between gap-3 text-muted-foreground">
            <dt>Biaya layanan Tanera, dipotong dari dana penjual</dt>
            <dd className="shrink-0">
              − <Money amount={terms.serviceFee} className="font-normal" />
            </dd>
          </div>
          <div className="flex justify-between gap-3 text-muted-foreground">
            <dt>Diterima penjual setelah konfirmasi</dt>
            <dd className="shrink-0">
              <Money amount={sellerReceives} className="font-normal" />
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  const supplierTotal = terms.supplierSide.reduce((sum, item) => sum + item.value, 0);
  const buyerTotal = terms.buyerSide.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <BarterSide
          title={`Diserahkan ${supplierName}`}
          items={terms.supplierSide}
          total={supplierTotal}
        />
        <Repeat
          className="mx-auto size-5 text-barter md:mt-10"
          aria-label="ditukar dengan"
        />
        <BarterSide
          title={`Diserahkan ${buyerName}`}
          items={terms.buyerSide}
          total={buyerTotal}
        />
      </div>

      {terms.balancePayment ? (
        <p className="rounded-md border border-clay-200 bg-barter-soft p-3 text-sm text-barter-strong">
          Uang penyeimbang <Money amount={terms.balancePayment.amount} /> dibayar{" "}
          <span className="font-semibold">{terms.balancePayment.payerName}</span> melalui
          rekening bersama Tanera.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Tanpa uang penyeimbang. Barter selesai setelah kedua pihak saling mengonfirmasi
          penerimaan.
        </p>
      )}
    </div>
  );
}

function BarterSide({
  title,
  items,
  total,
}: {
  title: string;
  items: { name: string; quantity: number; unit: string; value: number }[];
  total: number;
}) {
  return (
    <div className="rounded-md border border-border p-3">
      <p className="text-label uppercase text-muted-foreground">{title}</p>
      <ul className="mt-2 space-y-1 text-sm">
        {items.map((item) => (
          <li key={item.name} className="flex justify-between gap-3">
            <span className="min-w-0">
              {item.name}{" "}
              <Quantity
                value={item.quantity}
                unit={item.unit}
                className="font-normal text-muted-foreground"
              />
            </span>
            <Money amount={item.value} className="font-normal" />
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between gap-3 border-t border-border pt-2 text-sm">
        <span className="text-muted-foreground">Nilai acuan</span>
        <Money amount={total} />
      </p>
    </div>
  );
}
