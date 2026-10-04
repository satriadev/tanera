"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Minus, PackageOpen, Plus, Repeat } from "lucide-react";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/shared/FormField";
import { ImageSlot } from "@/components/shared/ImageSlot";
import { Money } from "@/components/shared/Money";
import { Quantity } from "@/components/shared/Quantity";
import { TradeModeLabel } from "@/components/shared/TradeModeLabel";
import { UserChip } from "@/components/shared/UserChip";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
  assessBarter,
  lineValue,
  type BalancePayment,
  formatGapPercent,
} from "@/lib/barter";
import { cn } from "@/lib/utils";

import { assessBarterOffer, submitBarterOffer } from "../server/actions";
import type { ArbiterRecommendation, ArbiterResult, BarterComposerData } from "../types";
import { ArbiterPanel } from "./ArbiterPanel";

/**
 * Komposer barter — `/barter/baru`, SPEC.md §4.9.
 *
 * Tiga wilayah: yang diminta · yang ditawarkan (pemilih inventaris) · panel
 * arbiter. Angka panel dihitung seketika di klien dengan fungsi yang sama
 * dengan server (`lib/barter.ts`); penjelasan AI diminta ulang 400 ms setelah
 * pilihan berhenti berubah (SPEC.md §9.5).
 *
 * Penawaran TIDAK dikunci oleh putusan: `Tidak seimbang` hanya meminta satu
 * konfirmasi (BR-05).
 */

const DEBOUNCE_MS = 400;

function toNumber(value: string): number {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function BarterComposer({ data }: { data: BarterComposerData }) {
  const router = useRouter();
  const { listing, supplier, inventory } = data;

  const [requestedQuantity, setRequestedQuantity] = useState("1");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [balance, setBalance] = useState<BalancePayment | null>(null);
  const [message, setMessage] = useState("");
  const [ai, setAi] = useState<ArbiterResult["ai"] | undefined>();
  const [arbiterLoading, setArbiterLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selection = useMemo(
    () => ({
      listingId: listing.id,
      requestedQuantity: toNumber(requestedQuantity),
      items: Object.entries(selected)
        .map(([inventoryItemId, quantity]) => ({
          inventoryItemId,
          quantity: toNumber(quantity),
        }))
        .filter((item) => item.quantity > 0),
    }),
    [listing.id, requestedQuantity, selected],
  );

  // Angka dari kode — seketika, tanpa menunggu server.
  const lines = useMemo(() => {
    const requested = {
      key: listing.id,
      name: listing.title,
      quantity: selection.requestedQuantity,
      unit: listing.unit,
      valuePerUnit: listing.referenceValuePerUnit,
      value: lineValue({
        quantity: selection.requestedQuantity,
        valuePerUnit: listing.referenceValuePerUnit,
      }),
    };
    const offered = selection.items.flatMap((item) => {
      const option = inventory.find((i) => i.id === item.inventoryItemId);
      if (!option) return [];
      return [
        {
          key: option.id,
          name: option.name,
          quantity: item.quantity,
          unit: option.unit,
          valuePerUnit: option.valuePerUnit,
          value: lineValue({
            quantity: item.quantity,
            valuePerUnit: option.valuePerUnit,
          }),
        },
      ];
    });
    return { requested, offered };
  }, [inventory, listing, selection]);

  const assessment = assessBarter(
    lines.offered.reduce((sum, line) => sum + line.value, 0),
    lines.requested.value,
    balance,
  );

  // Penjelasan AI — debounce 400 ms. Hasil lama tetap tampil (diredupkan)
  // selama permintaan baru berjalan, agar panel tidak berkedip.
  useEffect(() => {
    if (selection.items.length === 0 || selection.requestedQuantity <= 0) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setArbiterLoading(true);
      const result = await assessBarterOffer(selection).catch(() => null);
      if (cancelled) return;
      setArbiterLoading(false);
      // Kegagalan apa pun → `null`: panel tetap jalan dengan angka dari kode.
      setAi(result?.ok ? result.data.ai : null);
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selection]);

  function toggleItem(id: string, checked: boolean) {
    setSelected((current) => {
      const next = { ...current };
      if (checked) next[id] = "1";
      else delete next[id];
      return next;
    });
    setBalance(null);
  }

  function applyRecommendation(recommendation: ArbiterRecommendation) {
    if (recommendation.kind === "adjust_quantity") {
      if (recommendation.side === "requested")
        setRequestedQuantity(String(recommendation.toQuantity));
      else
        setSelected((current) => ({
          ...current,
          [recommendation.itemRef]: String(recommendation.toQuantity),
        }));
      setBalance(null);
      toast.success("Jumlah disesuaikan dengan rekomendasi");
    } else if (recommendation.kind === "balance_payment") {
      setBalance({ amount: recommendation.amount, payer: recommendation.payer });
      toast.success("Uang penyeimbang ditambahkan");
    }
  }

  function validate(): boolean {
    const next: Record<string, string | undefined> = {};
    if (selection.requestedQuantity <= 0)
      next.requested = "Jumlah yang diminta harus lebih dari nol";
    if (selection.requestedQuantity > listing.quantityAvailable) {
      next.requested = `Maksimum ${listing.quantityAvailable} ${listing.unit} yang tersedia`;
    }
    if (selection.items.length === 0)
      next.items = "Pilih minimal satu barang dari inventaris Anda";
    for (const item of selection.items) {
      const option = inventory.find((i) => i.id === item.inventoryItemId);
      if (option && item.quantity > option.quantity) {
        next[`item-${option.id}`] = `Stok Anda hanya ${option.quantity} ${option.unit}`;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function requestSubmit() {
    setFormError(null);
    if (!validate()) return;
    if (assessment.verdict === "unbalanced") {
      setConfirmOpen(true);
      return;
    }
    submit(false);
  }

  function submit(warningAcknowledged: boolean) {
    startTransition(async () => {
      const result = await submitBarterOffer({
        ...selection,
        balance,
        warningAcknowledged,
        message,
      });
      if (!result.ok) {
        setConfirmOpen(false);
        setFormError(result.message);
        return;
      }
      toast.success("Penawaran barter terkirim");
      router.push(`/obrolan/${result.data.threadId}`);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="space-y-6">
        {/* Wilayah 1 — yang diminta */}
        <section
          aria-labelledby="yang-diminta"
          className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
        >
          <h2 id="yang-diminta" className="text-body-strong">
            Yang Anda minta
          </h2>
          <div className="flex gap-4">
            <ImageSlot
              image={{ src: listing.imagePath, alt: listing.title }}
              ratio="1/1"
              showHint={false}
              sizes="96px"
              className="size-20 shrink-0 sm:size-24"
            />
            <div className="min-w-0 space-y-1">
              <TradeModeLabel mode={listing.tradeMode} />
              <p className="text-body-strong">{listing.title}</p>
              <p className="text-sm text-muted-foreground">
                {listing.categoryName} · tersedia{" "}
                <Quantity
                  value={listing.quantityAvailable}
                  unit={listing.unit}
                  className="font-normal"
                />
              </p>
              <UserChip user={supplier} size="sm" showArea />
            </div>
          </div>

          <FormField
            id="jumlah-diminta"
            label={`Jumlah yang Anda minta (${listing.unit})`}
            required
            error={errors.requested}
          >
            <QuantityStepper
              id="jumlah-diminta"
              value={requestedQuantity}
              onChange={(value) => {
                setRequestedQuantity(value);
                setBalance(null);
              }}
              max={listing.quantityAvailable}
              invalid={Boolean(errors.requested)}
            />
          </FormField>
          <p className="text-sm text-muted-foreground">
            Nilai acuan{" "}
            <Money
              amount={listing.referenceValuePerUnit}
              unit={listing.unit}
              className="font-normal"
            />
          </p>
        </section>

        {/* Wilayah 2 — yang ditawarkan */}
        <section
          aria-labelledby="yang-ditawarkan"
          className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
        >
          <div className="space-y-1">
            <h2 id="yang-ditawarkan" className="text-body-strong">
              Yang Anda tawarkan
            </h2>
            <p className="text-sm text-muted-foreground">
              Hanya barang dari inventaris Anda, dan tidak lebih dari stoknya.
            </p>
          </div>

          {inventory.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border-strong px-4 py-8 text-center">
              <PackageOpen className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-body-strong">Inventaris Anda masih kosong</p>
              <p className="max-w-prose text-sm text-muted-foreground">
                Barter hanya dapat ditawarkan dari barang yang tercatat di inventaris.
              </p>
              <Button asChild variant="secondary">
                <Link href="/panen/inventaris/baru">Tambah ke Inventaris</Link>
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {inventory.map((item) => {
                const checked = item.id in selected;
                const fieldId = `tawar-${item.id}`;
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "rounded-md border p-3 transition-colors",
                      checked ? "border-clay-200 bg-barter-soft" : "border-border",
                    )}
                  >
                    <label
                      htmlFor={`pilih-${item.id}`}
                      className="flex min-h-11 cursor-pointer items-start gap-3"
                    >
                      <Checkbox
                        id={`pilih-${item.id}`}
                        checked={checked}
                        onCheckedChange={(value) => toggleItem(item.id, value === true)}
                        className="mt-0.5"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{item.name}</span>
                        <span className="block text-caption text-muted-foreground">
                          Stok{" "}
                          <Quantity
                            value={item.quantity}
                            unit={item.unit}
                            className="font-normal"
                          />{" "}
                          · acuan{" "}
                          <Money
                            amount={item.valuePerUnit}
                            unit={item.unit}
                            className="font-normal"
                          />
                        </span>
                      </span>
                    </label>
                    {checked ? (
                      <FormField
                        id={fieldId}
                        label={`Jumlah ${item.name} (${item.unit})`}
                        error={errors[`item-${item.id}`]}
                        className="mt-3 pl-8"
                      >
                        <QuantityStepper
                          id={fieldId}
                          value={selected[item.id] ?? "1"}
                          onChange={(value) => {
                            setSelected((current) => ({ ...current, [item.id]: value }));
                            setBalance(null);
                          }}
                          max={item.quantity}
                          invalid={Boolean(errors[`item-${item.id}`])}
                        />
                      </FormField>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          {errors.items ? <p className="text-sm text-danger">{errors.items}</p> : null}
        </section>

        <section
          aria-label="Pesan pembuka"
          className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
        >
          <FormField
            id="pesan-pembuka-isi"
            label="Pesan pembuka"
            help={`Contoh: Daun bawangnya baru panen kemarin, bisa saya antar sore ini.`}
          >
            <Textarea
              id="pesan-pembuka-isi"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              rows={3}
            />
          </FormField>
        </section>
      </div>

      {/* Wilayah 3 — panel arbiter + kirim */}
      <div className="space-y-4 lg:sticky lg:top-[calc(theme(spacing.topbar)+1.5rem)]">
        <ArbiterPanel
          requested={lines.requested}
          offered={lines.offered}
          assessment={assessment}
          balance={balance}
          supplierName={supplier.fullName}
          ai={selection.items.length > 0 ? ai : undefined}
          aiLoading={arbiterLoading}
          referenceSource={listing.referenceSource}
          onApply={applyRecommendation}
          onClearBalance={() => setBalance(null)}
        />

        <FormError message={formError} />

        <Button
          variant="barter"
          size="lg"
          block
          onClick={requestSubmit}
          loading={pending}
          disabled={pending}
        >
          {pending ? null : <Repeat aria-hidden="true" />}
          {pending ? "Mengirim penawaran…" : "Kirim Penawaran Barter"}
        </Button>
        <p className="text-caption text-muted-foreground">
          Penawaran membuka ruang negosiasi dengan {supplier.fullName}. Belum ada yang
          terikat sampai kesepakatan disetujui kedua pihak.
        </p>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nilai pertukaran tidak seimbang</DialogTitle>
            <DialogDescription>
              Selisihnya {formatGapPercent(assessment.gapPercent)}. Anda tetap boleh
              mengajukan penawaran ini.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Alert tone="warning">
              Penilaian adalah rekomendasi, bukan larangan. Bila tetap dikirim, sistem
              mencatat bahwa peringatan ini sudah Anda lihat.
            </Alert>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" disabled={pending}>
                Ubah Penawaran
              </Button>
            </DialogClose>
            <Button
              variant="barter"
              onClick={() => submit(true)}
              loading={pending}
              disabled={pending}
            >
              {pending ? "Mengirim…" : "Tetap Kirim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QuantityStepper({
  id,
  value,
  onChange,
  max,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  invalid?: boolean;
}) {
  const current = toNumber(value);
  return (
    <div className="flex max-w-xs items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Kurangi"
        onClick={() => onChange(String(Math.max(1, current - 1)))}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        invalid={invalid}
        className="text-center"
      />
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Tambah"
        onClick={() => onChange(String(Math.min(max, current + 1)))}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
