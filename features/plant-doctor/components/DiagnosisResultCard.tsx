"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle, MessageSquare, ThumbsUp, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { AiNotice } from "@/components/shared/AiNotice";
import { cn } from "@/lib/utils";
import { markDiagnosisHelpful, askCommunityFromDiagnosis } from "../server/actions";
import type { DiagnosisDetail } from "../types";

/**
 * Hasil diagnosis Plant Doctor.
 *
 * Menampilkan:
 * - Keyakinan rendah / bukan tanaman → panduan foto ulang + tawaran forum (DOC-05)
 * - Diagnosis lengkap → nama kondisi, penyebab, 3 langkah, pencegahan (DOC-03)
 * - Mode kualitas: kelayakan jual, daya simpan, catatan penanganan (DOC-09)
 * - Penafian wajib tidak dapat ditutup (DOC-08) via <AiNotice>
 * SPEC.md §4.9, Fase 10.2 & 10.3.
 */

type DiagnosisResultCardProps = {
  diagnosis: DiagnosisDetail;
  signedImageUrl: string | null;
};

const SELLABILITY_LABELS = {
  layak_jual: { label: "Layak jual", color: "text-success" },
  layak_dengan_catatan: { label: "Layak dengan catatan", color: "text-warning" },
  tidak_disarankan: { label: "Tidak disarankan dijual", color: "text-danger" },
} as const;

const CONFIDENCE_LABEL = (confidence: number) => {
  if (confidence >= 0.8) return "Keyakinan tinggi";
  if (confidence >= 0.6) return "Keyakinan sedang";
  return "Keyakinan rendah";
};

export function DiagnosisResultCard({
  diagnosis,
  signedImageUrl,
}: DiagnosisResultCardProps) {
  const router = useRouter();
  const [isMarkedHelpful, setIsMarkedHelpful] = useState(diagnosis.markedHelpful);
  const [isPendingHelpful, startHelpfulTransition] = useTransition();
  const [isPendingForum, startForumTransition] = useTransition();
  const [forumError, setForumError] = useState<string | null>(null);

  const handleMarkHelpful = () => {
    if (isMarkedHelpful) return;
    startHelpfulTransition(async () => {
      await markDiagnosisHelpful({ diagnosisId: diagnosis.id });
      setIsMarkedHelpful(true);
    });
  };

  const handleAskCommunity = () => {
    setForumError(null);
    startForumTransition(async () => {
      const title = diagnosis.conditionName
        ? `Tanaman saya kemungkinan ${diagnosis.conditionName} — minta pendapat warga`
        : "Kondisi tanaman saya — minta bantuan warga";

      const body = diagnosis.causeSummary
        ? `Berdasarkan foto, AI menduga: ${diagnosis.causeSummary}\n\nApakah ada yang pernah mengalami hal serupa?`
        : "Saya tidak mendapat diagnosis yang jelas dari foto. Ada yang bisa membantu?";

      const result = await askCommunityFromDiagnosis({
        diagnosisId: diagnosis.id,
        title,
        body,
      });

      if (result.ok) {
        router.push(`/forum/${result.data.postId}`);
      } else {
        // Stub belum tersedia — arahkan ke forum umum
        setForumError(null);
        router.push("/forum/baru");
      }
    });
  };

  const isLowConfidence = diagnosis.lowConfidence;
  const feature = diagnosis.mode === "harvest_quality" ? "harvestQuality" : "plantDoctor";

  return (
    <AiNotice feature={feature} className="space-y-5">
      {/* Gambar diagnosis — tidak pernah publik */}
      {signedImageUrl ? (
        <div className="overflow-hidden rounded-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={signedImageUrl}
            alt="Foto tanaman yang didiagnosis"
            className="max-h-72 w-full bg-surface-muted object-contain"
          />
        </div>
      ) : null}

      {/* Keyakinan rendah / bukan tanaman — DOC-05 */}
      {isLowConfidence ? (
        <LowConfidencePanel
          retakeGuidance={diagnosis.retakeGuidance}
          onAskCommunity={handleAskCommunity}
          isForumPending={isPendingForum}
          forumError={forumError}
        />
      ) : diagnosis.mode === "harvest_quality" ? (
        /* Mode kualitas panen — DOC-09 */
        <HarvestQualityPanel diagnosis={diagnosis} />
      ) : (
        /* Mode diagnosis penyakit */
        <DiseaseDiagnosisPanel diagnosis={diagnosis} />
      )}

      {/* Aksi bawah — hanya bila ada diagnosis */}
      {!isLowConfidence ? (
        <div className="flex flex-wrap gap-2 border-t border-info/20 pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkHelpful}
            disabled={isMarkedHelpful || isPendingHelpful}
            id="mark-helpful-btn"
          >
            <ThumbsUp className="size-4" aria-hidden="true" />
            {isMarkedHelpful ? "Sudah ditandai membantu" : "Tandai Membantu"}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleAskCommunity}
            disabled={isPendingForum}
            loading={isPendingForum}
            id="ask-community-btn"
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            Tanyakan ke Warga
          </Button>
        </div>
      ) : null}

      {forumError ? <p className="text-sm text-danger">{forumError}</p> : null}
    </AiNotice>
  );
}

/* --- Sub-panel ------------------------------------------------------------ */

function LowConfidencePanel({
  retakeGuidance,
  onAskCommunity,
  isForumPending,
  forumError,
}: {
  retakeGuidance: string[] | null;
  onAskCommunity: () => void;
  isForumPending: boolean;
  forumError: string | null;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 text-warning">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="text-sm font-medium">
          Gambar belum cukup jelas untuk didiagnosis. Tidak ada diagnosis yang
          ditampilkan.
        </p>
      </div>

      {retakeGuidance && retakeGuidance.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Tips foto ulang:</p>
          <ul className="space-y-1">
            {retakeGuidance.map((tip, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-muted-foreground"
              >
                <Camera
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={onAskCommunity}
          disabled={isForumPending}
          loading={isForumPending}
          id="ask-community-low-confidence-btn"
        >
          <MessageSquare className="size-4" aria-hidden="true" />
          Tanyakan ke Warga
        </Button>
      </div>

      {forumError ? <p className="text-sm text-danger">{forumError}</p> : null}
    </div>
  );
}

function DiseaseDiagnosisPanel({ diagnosis }: { diagnosis: DiagnosisDetail }) {
  const confidencePct = Math.round(diagnosis.confidence * 100);

  return (
    <div className="space-y-4">
      {/* Nama kondisi + keyakinan */}
      <div>
        <h3 className="text-h3 text-foreground">{diagnosis.conditionName}</h3>
        <p
          className={cn(
            "mt-1 text-sm",
            confidencePct >= 80 ? "text-success" : "text-warning",
          )}
        >
          {CONFIDENCE_LABEL(diagnosis.confidence)} ({confidencePct}%)
        </p>
      </div>

      {/* Penyebab */}
      {diagnosis.causeSummary ? (
        <div>
          <p className="text-sm font-medium text-foreground">Kemungkinan penyebab</p>
          <p className="mt-1 text-sm text-muted-foreground">{diagnosis.causeSummary}</p>
        </div>
      ) : null}

      {/* 3 langkah penanganan */}
      {diagnosis.steps && diagnosis.steps.length === 3 ? (
        <div>
          <p className="text-sm font-medium text-foreground">Langkah penanganan</p>
          <ol className="mt-2 space-y-3">
            {diagnosis.steps.map((step) => (
              <li
                key={step.order}
                className="rounded-md border border-border bg-surface p-3"
              >
                <div className="flex items-start gap-2">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                    {step.order}
                  </span>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm text-foreground">{step.action}</p>
                    {step.materials.length > 0 ? (
                      <p className="text-caption text-muted-foreground">
                        Bahan: {step.materials.join(", ")}
                      </p>
                    ) : null}
                    <p className="text-caption text-muted-foreground">
                      Waktu: {step.timing}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {/* Pencegahan */}
      {diagnosis.prevention ? (
        <div>
          <p className="text-sm font-medium text-foreground">Pencegahan</p>
          <p className="mt-1 text-sm text-muted-foreground">{diagnosis.prevention}</p>
        </div>
      ) : null}
    </div>
  );
}

function HarvestQualityPanel({ diagnosis }: { diagnosis: DiagnosisDetail }) {
  const sellability = diagnosis.sellability
    ? SELLABILITY_LABELS[diagnosis.sellability]
    : null;

  return (
    <div className="space-y-4">
      {/* Kelayakan jual */}
      {sellability ? (
        <div className="flex items-center gap-2">
          <CheckCircle
            className={cn("size-4 shrink-0", sellability.color)}
            aria-hidden="true"
          />
          <span className={cn("text-sm font-medium", sellability.color)}>
            {sellability.label}
          </span>
        </div>
      ) : null}

      {/* Daya simpan */}
      {diagnosis.shelfLifeDays !== null ? (
        <div>
          <p className="text-sm font-medium text-foreground">Perkiraan daya simpan</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {diagnosis.shelfLifeDays} hari (dalam kondisi penyimpanan normal)
          </p>
        </div>
      ) : null}

      {/* Pengamatan */}
      {diagnosis.observations && diagnosis.observations.length > 0 ? (
        <div>
          <p className="text-sm font-medium text-foreground">Catatan pengamatan</p>
          <ul className="mt-1 space-y-1">
            {diagnosis.observations.map((item, i) => (
              <li key={i} className="text-sm text-muted-foreground">
                • {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Catatan penanganan */}
      {diagnosis.handlingNotes && diagnosis.handlingNotes.length > 0 ? (
        <div>
          <p className="text-sm font-medium text-foreground">Saran penanganan</p>
          <ul className="mt-1 space-y-1">
            {diagnosis.handlingNotes.map((item, i) => (
              <li key={i} className="text-sm text-muted-foreground">
                • {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
