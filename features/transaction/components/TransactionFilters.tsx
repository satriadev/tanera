import Link from "next/link";

import { cn } from "@/lib/utils";

import type { TransactionCounts, TransactionListFilter } from "../types";
import { TRANSACTION_TABS } from "../utils";

/**
 * Filter daftar transaksi lewat query string — tetap berfungsi tanpa
 * JavaScript, dapat dibagikan, dan tombol kembali peramban bekerja.
 *
 * Bentuk tab mengikuti `components/ui/Tabs` agar terlihat satu sistem, tetapi
 * dirender sebagai tautan karena setiap pilihan memuat ulang data di server.
 */

const ROLE_OPTIONS = [
  { value: "semua", label: "Semua peran" },
  { value: "beli", label: "Saya membeli" },
  { value: "jual", label: "Saya menjual" },
] as const;

const TYPE_OPTIONS = [
  { value: "semua", label: "Semua jenis" },
  { value: "jual-beli", label: "Jual-Beli" },
  { value: "barter", label: "Barter" },
] as const;

function hrefFor(
  filter: TransactionListFilter,
  patch: Partial<TransactionListFilter>,
): string {
  const next = { ...filter, ...patch };
  const params = new URLSearchParams();
  if (next.tab !== "perlu-tindakan") params.set("tab", next.tab);
  if (next.role !== "semua") params.set("peran", next.role);
  if (next.type !== "semua") params.set("jenis", next.type);
  const query = params.toString();
  return query ? `/transaksi?${query}` : "/transaksi";
}

export function TransactionFilters({
  filter,
  counts,
}: {
  filter: TransactionListFilter;
  counts: TransactionCounts;
}) {
  return (
    <div className="space-y-3">
      <nav aria-label="Kelompok transaksi" className="overflow-x-auto">
        <ul className="inline-flex h-control items-center gap-1 rounded-md border border-border bg-surface-muted p-1">
          {TRANSACTION_TABS.map((tab) => {
            const active = filter.tab === tab.value;
            return (
              <li key={tab.value}>
                <Link
                  href={hrefFor(filter, { tab: tab.value })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3 py-1.5 text-sm transition-colors",
                    active
                      ? "bg-surface font-semibold text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                  <span className="text-numeric text-caption text-muted-foreground">
                    {counts[tab.value]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-wrap gap-2">
        <ChipGroup
          label="Peran"
          options={ROLE_OPTIONS}
          active={filter.role}
          hrefOf={(value) => hrefFor(filter, { role: value })}
        />
        <ChipGroup
          label="Jenis"
          options={TYPE_OPTIONS}
          active={filter.type}
          hrefOf={(value) => hrefFor(filter, { type: value })}
        />
      </div>
    </div>
  );
}

function ChipGroup<T extends string>({
  label,
  options,
  active,
  hrefOf,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  active: T;
  hrefOf: (value: T) => string;
}) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === active;
        return (
          <li key={option.value}>
            <Link
              href={hrefOf(option.value)}
              aria-current={selected ? "true" : undefined}
              className={cn(
                "inline-flex h-11 items-center rounded-sm border px-3 text-sm transition-colors sm:h-control-sm",
                selected
                  ? "border-brand-200 bg-surface-brand font-medium text-surface-brand-foreground"
                  : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              {option.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
