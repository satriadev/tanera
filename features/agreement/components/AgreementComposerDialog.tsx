"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { FilePen, FileSignature, MapPin, Truck } from "lucide-react";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/shared/FormField";
import { Money } from "@/components/shared/Money";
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
  DialogTrigger,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/RadioGroup";
import { Textarea } from "@/components/ui/Textarea";
import {
  assessBarter,
  lineValue,
  suggestBalancePayment,
  formatGapPercent,
} from "@/lib/barter";
import { AGREEMENT_REVISION_EXPLAINER, BARTER_VERDICT_LABELS } from "@/lib/copy";
import { formatPricePerUnit, formatRupiah, serviceFee } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { DeliveryMethod } from "@/types/domain";

import { agreementFormSchema } from "../schema";
import { saveAgreement } from "../server/actions";
import type { AgreementComposerData } from "../types";

/**
 * Komposer `Buat Kesepakatan` / `Ubah Detail` — DEAL-03 dan DEAL-05.
 *
 * Semua angka di ringkasan dihitung kode di sini untuk pratinjau, lalu
 * dihitung ULANG di server sebelum disimpan. Untuk barter, putusan nilai
 * diperbarui setiap kuantitas berubah; `Tidak seimbang` tidak menghalangi
 * (BR-05) tetapi wajib dikonfirmasi sekali.
 */

type Errors = Record<string, string | undefined>;

function toNumber(value: string): number {
  return Number(value.replace(",", "."));
}

export function AgreementComposerDialog({
  composer,
  triggerVariant,
  triggerBlock = false,
}: {
  composer: AgreementComposerData;
  triggerVariant?: "primary" | "secondary";
  triggerBlock?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const d = composer.defaults;
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(d.deliveryMethod);
  const [scheduledDate, setScheduledDate] = useState(d.scheduledDate);
  const [scheduledTime, setScheduledTime] = useState(d.scheduledTime);
  const [note, setNote] = useState(d.note);

  // Jual-beli
  const [quantity, setQuantity] = useState(String(d.sale?.quantity ?? 1));
  const [unitPrice, setUnitPrice] = useState(String(d.sale?.unitPrice ?? 0));

  // Barter
  const [supplierQuantity, setSupplierQuantity] = useState(
    String(d.barter?.supplierQuantity ?? 1),
  );
  const [buyerQuantities, setBuyerQuantities] = useState<Record<string, string>>(
    Object.fromEntries(
      (d.barter?.buyerItems ?? []).map((item) => [item.key, String(item.quantity)]),
    ),
  );
  const [balanceAmount, setBalanceAmount] = useState(
    String(d.barter?.balanceAmount ?? 0),
  );
  const [balancePayer, setBalancePayer] = useState<"buyer" | "supplier">(
    d.barter?.balancePayer ?? "buyer",
  );
  const [acknowledged, setAcknowledged] = useState(false);

  const isRevise = composer.mode === "revise";
  const variant = triggerVariant ?? (isRevise ? "secondary" : "primary");

  const sale = useMemo(() => {
    const q = toNumber(quantity);
    const p = toNumber(unitPrice);
    const total = Number.isFinite(q * p) ? Math.round(q * p) : 0;
    const fee = serviceFee(total, composer.serviceFeePercent);
    return { total, fee, sellerReceives: total - fee };
  }, [quantity, unitPrice, composer.serviceFeePercent]);

  const barter = useMemo(() => {
    if (!composer.barter) return null;
    const requested = lineValue({
      quantity: toNumber(supplierQuantity) || 0,
      valuePerUnit: composer.barter.supplierItem.valuePerUnit,
    });
    const offered = composer.barter.buyerItems.reduce(
      (sum, item) =>
        sum +
        lineValue({
          quantity: toNumber(buyerQuantities[item.key] ?? "0") || 0,
          valuePerUnit: item.valuePerUnit,
        }),
      0,
    );
    const amount = Math.max(0, Math.round(toNumber(balanceAmount) || 0));
    const balance = amount > 0 ? { amount, payer: balancePayer } : null;
    return {
      requested,
      offered,
      assessment: assessBarter(offered, requested, balance),
      suggestion: suggestBalancePayment(offered, requested),
    };
  }, [composer.barter, supplierQuantity, buyerQuantities, balanceAmount, balancePayer]);

  function submit() {
    setFormError(null);
    const input = {
      transactionId: composer.transactionId,
      baseAgreementId: composer.baseAgreementId,
      deliveryMethod,
      scheduledDate,
      scheduledTime,
      note,
      sale:
        composer.type === "sale"
          ? { quantity: toNumber(quantity), unitPrice: Math.round(toNumber(unitPrice)) }
          : null,
      barter:
        composer.type === "barter"
          ? {
              supplierQuantity: toNumber(supplierQuantity),
              buyerItems: Object.entries(buyerQuantities).map(([key, value]) => ({
                key,
                quantity: toNumber(value) || 0,
              })),
              balanceAmount: Math.round(toNumber(balanceAmount) || 0),
              balancePayer,
              warningAcknowledged: acknowledged,
            }
          : null,
    };

    const parsed = agreementFormSchema.safeParse(input);
    const next: Errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        next[key] ??= issue.message;
      }
    }
    if (composer.type === "sale" && toNumber(quantity) > composer.listing.maxQuantity) {
      next["sale.quantity"] =
        `Maksimum ${composer.listing.maxQuantity} ${composer.listing.unit} yang tersedia`;
    }
    if (barter?.assessment.verdict === "unbalanced" && !acknowledged) {
      next["barter.warningAcknowledged"] =
        "Konfirmasi bahwa Anda memahami pertukaran ini tidak seimbang";
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !parsed.success) return;

    startTransition(async () => {
      const result = await saveAgreement(parsed.data);
      if (!result.ok) {
        setFormError(result.message);
        if (result.fieldErrors) {
          setErrors(
            Object.fromEntries(
              Object.entries(result.fieldErrors).map(([key, messages]) => [
                key,
                messages?.[0],
              ]),
            ),
          );
        }
        return;
      }
      setOpen(false);
      toast.success(`Kesepakatan versi ${result.data.version} dibuat. Tinjau lalu ACC.`);
      router.push(`/transaksi/${result.data.transactionId}/kesepakatan`);
    });
  }

  const pickupLabel =
    composer.type === "barter" ? "Saling ambil sendiri" : "Pembeli ambil sendiri";
  const deliveryLabel =
    composer.type === "barter" ? "Masing-masing mengantar" : "Diantar penjual";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} block={triggerBlock}>
          {isRevise ? (
            <FilePen aria-hidden="true" />
          ) : (
            <FileSignature aria-hidden="true" />
          )}
          {isRevise ? "Ubah Detail" : "Buat Kesepakatan"}
        </Button>
      </DialogTrigger>

      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>
            {isRevise
              ? `Ubah kesepakatan versi ${composer.baseVersion}`
              : "Buat dokumen kesepakatan"}
          </DialogTitle>
          <DialogDescription>
            {composer.listing.title} · {composer.supplierName} dan {composer.buyerName}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-6">
          {isRevise ? (
            <Alert
              tone={composer.baseHasSignatures ? "warning" : "info"}
              title="Versi baru akan dibuat"
            >
              {AGREEMENT_REVISION_EXPLAINER}
            </Alert>
          ) : null}

          <FormError message={formError} />

          {/* --- Barang & nilai ------------------------------------------ */}
          {composer.type === "sale" ? (
            <fieldset className="space-y-4">
              <legend className="text-body-strong">Barang dan harga</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="kesepakatan-jumlah"
                  label={`Jumlah (${composer.listing.unit})`}
                  required
                  help={`Tersedia ${composer.listing.maxQuantity} ${composer.listing.unit}`}
                  error={errors["sale.quantity"]}
                >
                  <Input
                    id="kesepakatan-jumlah"
                    inputMode="decimal"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    invalid={Boolean(errors["sale.quantity"])}
                  />
                </FormField>
                <FormField
                  id="kesepakatan-harga"
                  label={`Harga per ${composer.listing.unit} (Rp)`}
                  required
                  help={
                    composer.listing.pricePerUnit
                      ? `Harga listing ${formatPricePerUnit(composer.listing.pricePerUnit, composer.listing.unit)}`
                      : undefined
                  }
                  error={errors["sale.unitPrice"]}
                >
                  <Input
                    id="kesepakatan-harga"
                    inputMode="numeric"
                    value={unitPrice}
                    onChange={(event) =>
                      setUnitPrice(event.target.value.replace(/\D/g, ""))
                    }
                    invalid={Boolean(errors["sale.unitPrice"])}
                  />
                </FormField>
              </div>

              <dl className="space-y-2 rounded-md border border-border bg-surface-muted p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="font-medium">Dibayar pembeli</dt>
                  <dd>
                    <Money amount={sale.total} />
                  </dd>
                </div>
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <dt>
                    Biaya layanan {composer.serviceFeePercent}%, dipotong dari dana
                    penjual
                  </dt>
                  <dd>
                    − <Money amount={sale.fee} className="font-normal" />
                  </dd>
                </div>
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <dt>Diterima penjual</dt>
                  <dd>
                    <Money amount={sale.sellerReceives} className="font-normal" />
                  </dd>
                </div>
              </dl>
            </fieldset>
          ) : composer.barter && barter ? (
            <fieldset className="space-y-4">
              <legend className="text-body-strong">Barang yang ditukar</legend>

              <FormField
                id="barter-jumlah-diminta"
                label={`${composer.barter.supplierItem.name} dari ${composer.supplierName} (${composer.barter.supplierItem.unit})`}
                required
                help={`Tersedia ${composer.listing.maxQuantity} ${composer.listing.unit}`}
                error={errors["barter.supplierQuantity"]}
              >
                <Input
                  id="barter-jumlah-diminta"
                  inputMode="decimal"
                  value={supplierQuantity}
                  onChange={(event) => setSupplierQuantity(event.target.value)}
                  invalid={Boolean(errors["barter.supplierQuantity"])}
                />
              </FormField>

              <div className="space-y-3">
                <p className="text-sm font-medium">Dari {composer.buyerName}</p>
                {composer.barter.buyerItems.map((item) => (
                  <FormField
                    key={item.key}
                    id={`barter-item-${item.key}`}
                    label={`${item.name} (${item.unit})`}
                    help={
                      item.maxQuantity !== null
                        ? `Stok inventaris Anda ${item.maxQuantity} ${item.unit}`
                        : "Isi 0 untuk mengeluarkan barang ini dari pertukaran"
                    }
                  >
                    <Input
                      id={`barter-item-${item.key}`}
                      inputMode="decimal"
                      value={buyerQuantities[item.key] ?? "0"}
                      onChange={(event) =>
                        setBuyerQuantities((prev) => ({
                          ...prev,
                          [item.key]: event.target.value,
                        }))
                      }
                    />
                  </FormField>
                ))}
                {errors["barter.buyerItems"] ? (
                  <p className="text-sm text-danger">{errors["barter.buyerItems"]}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="barter-penyeimbang"
                  label="Uang penyeimbang (Rp)"
                  help="Isi 0 bila tanpa uang penyeimbang"
                  error={errors["barter.balanceAmount"]}
                >
                  <Input
                    id="barter-penyeimbang"
                    inputMode="numeric"
                    value={balanceAmount}
                    onChange={(event) =>
                      setBalanceAmount(event.target.value.replace(/\D/g, ""))
                    }
                    invalid={Boolean(errors["barter.balanceAmount"])}
                  />
                </FormField>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium" id="pembayar-label">
                    Dibayar oleh
                  </p>
                  <RadioGroup
                    aria-labelledby="pembayar-label"
                    value={balancePayer}
                    onValueChange={(value) =>
                      setBalancePayer(value === "supplier" ? "supplier" : "buyer")
                    }
                    className="flex flex-wrap gap-4"
                  >
                    {(["buyer", "supplier"] as const).map((role) => (
                      <label
                        key={role}
                        className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
                      >
                        <RadioGroupItem value={role} />
                        {role === "buyer" ? composer.buyerName : composer.supplierName}
                      </label>
                    ))}
                  </RadioGroup>
                </div>
              </div>

              <div className="space-y-3 rounded-md border border-border bg-surface-muted p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">
                    Nilai dari {composer.supplierName}
                  </span>
                  <Money amount={barter.requested} />
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">
                    Nilai dari {composer.buyerName}
                  </span>
                  <Money amount={barter.offered} />
                </div>
                <div className="flex justify-between gap-3 border-t border-border pt-2">
                  <span className="font-medium">
                    {BARTER_VERDICT_LABELS[barter.assessment.verdict]}
                  </span>
                  <span>
                    selisih <Money amount={barter.assessment.gapAmount} /> (
                    {formatGapPercent(barter.assessment.gapPercent)})
                  </span>
                </div>
                {barter.assessment.verdict !== "balanced" && barter.suggestion ? (
                  <Button
                    type="button"
                    variant="barter"
                    size="sm"
                    onClick={() => {
                      setBalanceAmount(String(barter.suggestion?.amount ?? 0));
                      setBalancePayer(barter.suggestion?.payer ?? "buyer");
                    }}
                  >
                    Tutup selisih: penyeimbang {formatRupiah(barter.suggestion.amount)}
                  </Button>
                ) : null}
              </div>

              {barter.assessment.verdict === "unbalanced" ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="akui-tidak-seimbang"
                    className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-warning/30 bg-warning-soft p-3 text-sm"
                  >
                    <Checkbox
                      id="akui-tidak-seimbang"
                      checked={acknowledged}
                      onCheckedChange={(value) => setAcknowledged(value === true)}
                      className="mt-0.5"
                    />
                    <span>
                      Saya memahami nilai pertukaran ini tidak seimbang dan tetap ingin
                      menyepakatinya.
                    </span>
                  </label>
                  {errors["barter.warningAcknowledged"] ? (
                    <p className="text-sm text-danger">
                      {errors["barter.warningAcknowledged"]}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </fieldset>
          ) : null}

          {/* --- Pengantaran -------------------------------------------- */}
          <fieldset className="space-y-4">
            <legend className="text-body-strong">Pengantaran</legend>
            <RadioGroup
              aria-label="Cara pengantaran"
              value={deliveryMethod}
              onValueChange={(value) =>
                setDeliveryMethod(
                  value === "buyer_pickup" ? "buyer_pickup" : "seller_delivery",
                )
              }
              className="grid gap-3 sm:grid-cols-2"
            >
              {(
                [
                  {
                    value: "seller_delivery",
                    label: deliveryLabel,
                    icon: Truck,
                    hint: "Pengirim mengantar ke alamat mitra.",
                  },
                  {
                    value: "buyer_pickup",
                    label: pickupLabel,
                    icon: MapPin,
                    hint: "Barang diambil di alamat pengirim.",
                  },
                ] as const
              ).map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors",
                    deliveryMethod === option.value
                      ? "border-primary bg-surface-brand"
                      : "border-border hover:border-border-strong",
                  )}
                >
                  <RadioGroupItem value={option.value} className="mt-0.5" />
                  <span className="space-y-0.5">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <option.icon className="size-4" aria-hidden="true" />
                      {option.label}
                    </span>
                    <span className="block text-caption text-muted-foreground">
                      {option.hint}
                    </span>
                  </span>
                </label>
              ))}
            </RadioGroup>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="kesepakatan-tanggal"
                label="Tanggal"
                required
                error={errors.scheduledDate}
              >
                <Input
                  id="kesepakatan-tanggal"
                  type="date"
                  value={scheduledDate}
                  onChange={(event) => setScheduledDate(event.target.value)}
                  invalid={Boolean(errors.scheduledDate)}
                />
              </FormField>
              <FormField
                id="kesepakatan-jam"
                label="Jam (WIB)"
                required
                error={errors.scheduledTime}
              >
                <Input
                  id="kesepakatan-jam"
                  type="time"
                  value={scheduledTime}
                  onChange={(event) => setScheduledTime(event.target.value)}
                  invalid={Boolean(errors.scheduledTime)}
                />
              </FormField>
            </div>

            <FormField
              id="kesepakatan-catatan"
              label="Catatan"
              help="Contoh: titip ke warung depan gang bila tidak ada orang di rumah."
              error={errors.note}
            >
              <Textarea
                id="kesepakatan-catatan"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={300}
                rows={3}
                invalid={Boolean(errors.note)}
              />
            </FormField>
          </fieldset>
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              Batal
            </Button>
          </DialogClose>
          <Button onClick={submit} loading={pending} disabled={pending}>
            {pending ? "Menyimpan…" : isRevise ? "Simpan Versi Baru" : "Buat Kesepakatan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
