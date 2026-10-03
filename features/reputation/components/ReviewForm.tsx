"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormError, FormField } from "@/components/shared/FormField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/RadioGroup";
import { Textarea } from "@/components/ui/Textarea";

import { createReviewSchema } from "../schema";
import { createReview } from "../server/actions";

/**
 * Formulir ulasan — SPEC.md §4.9 (`/transaksi/[id]/ulasan`).
 *
 * Dua skor terpisah karena masuk komponen Trust Score yang berbeda. Skor
 * dipilih dari angka berlabel, bukan bintang — Trust Score Tanera tidak
 * pernah memakai bintang (§7.6).
 */

const SCALE = [
  { value: 1, label: "Sangat buruk" },
  { value: 2, label: "Buruk" },
  { value: 3, label: "Cukup" },
  { value: 4, label: "Baik" },
  { value: 5, label: "Sangat baik" },
];

type Errors = Partial<
  Record<"honestyRating" | "qualityRating" | "body" | "acknowledgeFinal", string>
>;

export function ReviewForm({
  transactionId,
  sellerName,
  usedLogisticsAdvice,
}: {
  transactionId: string;
  sellerName: string;
  usedLogisticsAdvice: boolean;
}) {
  const router = useRouter();
  const [honesty, setHonesty] = useState<number | null>(null);
  const [quality, setQuality] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [adviceHelpful, setAdviceHelpful] = useState<boolean | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = createReviewSchema.safeParse({
      transactionId,
      honestyRating: honesty ?? 0,
      qualityRating: quality ?? 0,
      body,
      aiAdviceHelpful: usedLogisticsAdvice ? adviceHelpful : null,
      acknowledgeFinal: acknowledged,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});

    startTransition(async () => {
      const result = await createReview(parsed.data);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      toast.success(`Ulasan untuk ${sellerName} terkirim`);
      router.push(`/transaksi/${transactionId}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormError message={formError} />

      <RatingField
        id="nilai-kejujuran"
        label="Kejujuran transaksi"
        help="Sesuai kesepakatan, tepat waktu, komunikasi jelas."
        value={honesty}
        onChange={setHonesty}
        error={errors.honestyRating}
      />
      <RatingField
        id="nilai-kualitas"
        label="Kualitas barang"
        help="Kesegaran dan kondisi barang saat Anda terima."
        value={quality}
        onChange={setQuality}
        error={errors.qualityRating}
      />

      <FormField
        id="isi-ulasan"
        label="Ceritakan pengalaman Anda"
        help="Opsional. Contoh: cabainya segar dan dikemas rapi, datang sesuai jadwal."
        error={errors.body}
      >
        <Textarea
          id="isi-ulasan"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={1000}
          rows={4}
          invalid={Boolean(errors.body)}
        />
      </FormField>

      {usedLogisticsAdvice ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Apakah Saran Logistik AI membantu?
          </legend>
          <RadioGroup
            value={adviceHelpful === null ? "" : adviceHelpful ? "ya" : "tidak"}
            onValueChange={(value) => setAdviceHelpful(value === "ya")}
            className="flex flex-wrap gap-4"
          >
            {[
              { value: "ya", label: "Ya, membantu" },
              { value: "tidak", label: "Tidak membantu" },
            ].map((option) => (
              <label
                key={option.value}
                className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
              >
                <RadioGroupItem value={option.value} />
                {option.label}
              </label>
            ))}
          </RadioGroup>
        </fieldset>
      ) : null}

      <Alert tone="warning" title="Ulasan bersifat final">
        Setelah dikirim, ulasan tidak dapat diubah atau dihapus, dan langsung memengaruhi
        Trust Score {sellerName}.
      </Alert>

      <div className="space-y-1.5">
        <label
          htmlFor="ulasan-final"
          className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"
        >
          <Checkbox
            id="ulasan-final"
            checked={acknowledged}
            onCheckedChange={(value) => setAcknowledged(value === true)}
            className="mt-0.5"
          />
          <span>Saya memahami ulasan ini tidak dapat diubah atau dihapus.</span>
        </label>
        {errors.acknowledgeFinal ? (
          <p className="text-sm text-danger">{errors.acknowledgeFinal}</p>
        ) : null}
      </div>

      <Button type="submit" size="lg" block loading={pending} disabled={pending}>
        {pending ? "Mengirim ulasan…" : "Kirim Ulasan"}
      </Button>
    </form>
  );
}

function RatingField({
  id,
  label,
  help,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  help: string;
  value: number | null;
  onChange: (value: number) => void;
  error?: string;
}) {
  return (
    <fieldset className="space-y-2" aria-describedby={`${id}-bantuan`}>
      <div className="flex items-baseline justify-between gap-2">
        <legend className="text-sm font-medium">{label}</legend>
        <span className="text-caption text-muted-foreground">Wajib</span>
      </div>
      <p id={`${id}-bantuan`} className="text-sm text-muted-foreground">
        {help}
      </p>
      <RadioGroup
        value={value === null ? "" : String(value)}
        onValueChange={(next) => onChange(Number(next))}
        className="grid grid-cols-5 gap-2"
        aria-invalid={error ? true : undefined}
      >
        {SCALE.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer flex-col items-center gap-1 rounded-md border border-border p-2 text-center transition-colors hover:border-border-strong has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-surface-brand has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <RadioGroupItem value={String(option.value)} className="sr-only" />
            <span className="text-numeric text-body">{option.value}</span>
            <span className="hidden text-caption text-muted-foreground sm:block">
              {option.label}
            </span>
          </label>
        ))}
      </RadioGroup>
      <p className="text-caption text-muted-foreground sm:hidden">
        1 sangat buruk · 5 sangat baik
      </p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </fieldset>
  );
}
