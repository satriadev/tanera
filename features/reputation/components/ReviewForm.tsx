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
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Star,
  AlertCircle,
  Info,
  CheckCircle2,
  Loader2,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils";
import type { TransactionSummaryForReview } from "../review-types";
import { submitReviewAction } from "../server/review-actions";

interface ReviewFormProps {
  transactionId: string;
  summary: TransactionSummaryForReview;
}

/* ── Bintang interaktif ───────────────────────────────────────────────────── */

const SCORE_LABELS: Record<number, string> = {
  1: "Sangat Buruk",
  2: "Kurang Baik",
  3: "Cukup",
  4: "Baik",
  5: "Sangat Baik",
};

interface StarRatingProps {
  id: string;
  value: number;
  onChange: (v: number) => void;
  label: string;
  description: string;
  error?: string;
}

function StarRating({ id, value, onChange, label, description, error }: StarRatingProps) {
  const [hovered, setHovered] = React.useState(0);
  const display = hovered || value;

  return (
    <div className="space-y-2">
      <div>
        <Label htmlFor={id} className="text-sm font-semibold text-foreground">
          {label} <span className="text-danger">*</span>
        </Label>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
        {/* Bintang */}
        <div
          id={id}
          role="radiogroup"
          aria-label={label}
          className="flex items-center gap-0.5 sm:gap-1"
          onMouseLeave={() => setHovered(0)}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} bintang — ${SCORE_LABELS[star]}`}
              onClick={() => onChange(star)}
              onMouseEnter={() => setHovered(star)}
              className={cn(
                "rounded-sm p-0.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "active:scale-110",
              )}
            >
              <Star
                className={cn(
                  "size-7 transition-colors sm:size-8 md:size-9",
                  star <= display
                    ? "fill-warning text-warning-foreground"
                    : "fill-transparent text-border-strong",
                )}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>

        {/* Label skor */}
        <div className="shrink-0">
          {display > 0 ? (
            <span
              className={cn(
                "inline-block rounded-md px-2 py-0.5 text-xs font-semibold transition-colors sm:text-sm",
                display >= 4
                  ? "bg-success/10 text-success"
                  : display === 3
                    ? "bg-warning/10 text-warning-foreground"
                    : "bg-danger/10 text-danger",
              )}
            >
              {SCORE_LABELS[display]} ({display}/5)
            </span>
          ) : (
            <span className="text-xs text-muted-foreground sm:text-sm">Pilih skor</span>
          )}
        </div>
      </div>

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-danger">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

/* ── Form utama ───────────────────────────────────────────────────────────── */

export function ReviewForm({ transactionId, summary }: ReviewFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [honestyRating, setHonestyRating] = React.useState(0);
  const [qualityRating, setQualityRating] = React.useState(0);
  const [body, setBody] = React.useState("");
  const [aiAdviceHelpful, setAiAdviceHelpful] = React.useState<boolean | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[] | undefined>
  >({});
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setGlobalError(null);

    startTransition(async () => {
      const res = await submitReviewAction({
        transactionId,
        honestyRating,
        qualityRating,
        body: body.trim() || null,
        aiAdviceHelpful: summary.hadAiLogisticsAdvice ? aiAdviceHelpful : null,
      });

      if (!res.ok) {
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors);
        } else {
          setGlobalError(res.message);
        }
        return;
      }

      setIsSuccess(true);
      // Redirect setelah 2 detik
      setTimeout(() => {
        router.push(`/transaksi/${transactionId}`);
      }, 2000);
    });
  };

  const canSubmit = honestyRating > 0 && qualityRating > 0;

  /* Keadaan sukses */
  if (isSuccess) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-primary/30 bg-brand-50 px-6 py-10 text-center">
        <div className="flex size-16 items-center justify-center rounded-full border-4 border-primary/20 bg-brand-100">
          <CheckCircle2 className="size-8 text-primary" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">Ulasan Terkirim</h2>
          <p className="text-sm text-muted-foreground">
            Terima kasih. Ulasan Anda membantu warga prosumer lain membuat keputusan yang
            lebih baik. Anda akan dialihkan kembali ke halaman transaksi.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Skor Kejujuran Transaksi */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <StarRating
          id="honesty-rating"
          value={honestyRating}
          onChange={setHonestyRating}
          label="Kejujuran Transaksi"
          description="Apakah barang sesuai deskripsi? Apakah penjual jujur dan tepat waktu?"
          error={fieldErrors.honestyRating?.[0]}
        />
      </div>

      {/* Skor Kualitas Barang */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <StarRating
          id="quality-rating"
          value={qualityRating}
          onChange={setQualityRating}
          label="Kualitas Barang"
          description="Bagaimana kondisi dan kualitas barang yang Anda terima?"
          error={fieldErrors.qualityRating?.[0]}
        />
      </div>

      {/* Ulasan teks (opsional) */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <Label htmlFor="review-body" className="text-sm font-semibold text-foreground">
            Ulasan Teks{" "}
            <span className="text-xs font-normal text-muted-foreground">(opsional)</span>
          </Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ceritakan pengalaman Anda agar warga lain dapat membuat keputusan lebih baik.
          </p>
        </div>
        <Textarea
          id="review-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Contoh: Tomat organik yang dikirim segar dan sesuai foto. Penjual responsif dan pengiriman tepat waktu."
          rows={4}
          maxLength={1000}
          className="resize-none"
          aria-describedby="review-body-count"
        />
        <div className="flex justify-end">
          <span
            id="review-body-count"
            className={cn(
              "text-xs tabular-nums",
              body.length > 800 ? "text-warning-foreground" : "text-muted-foreground",
            )}
          >
            {body.length}/1000
          </span>
        </div>
      </div>

      {/* Pertanyaan Saran Logistik AI (hanya jika ada) */}
      {summary.hadAiLogisticsAdvice && (
        <div className="space-y-3 rounded-xl border border-info/20 bg-info/5 p-5">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Tentang Saran Logistik AI
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Transaksi ini mendapatkan rekomendasi rute pengantaran dari AI. Apakah
                saran tersebut membantu?
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setAiAdviceHelpful(true)}
              aria-pressed={aiAdviceHelpful === true}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all",
                aiAdviceHelpful === true
                  ? "border-success bg-success/10 text-success"
                  : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              <ThumbsUp className="size-4" aria-hidden="true" />
              Ya, membantu
            </button>
            <button
              type="button"
              onClick={() => setAiAdviceHelpful(false)}
              aria-pressed={aiAdviceHelpful === false}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all",
                aiAdviceHelpful === false
                  ? "border-danger bg-danger/5 text-danger"
                  : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              <ThumbsDown className="size-4" aria-hidden="true" />
              Tidak membantu
            </button>
          </div>
        </div>
      )}

      {/* Peringatan tidak dapat diubah */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/5 px-4 py-3"
      >
        <AlertCircle
          className="mt-0.5 size-4 shrink-0 text-warning-foreground"
          aria-hidden="true"
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Perhatian:</span> Ulasan yang
          sudah dikirim tidak dapat diubah atau dihapus. Pastikan penilaian Anda sudah
          benar sebelum mengirim.
        </p>
      </div>

      {/* Global error */}
      {globalError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{globalError}</span>
        </div>
      )}

      {/* Tombol aksi */}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
          disabled={isPending}
          className="w-full sm:w-auto"
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={isPending || !canSubmit}
          className="w-full gap-2 font-semibold sm:w-auto"
        >
          {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isPending ? "Mengirim..." : "Kirim Ulasan"}
        </Button>
      </div>
    </form>
  );
}
