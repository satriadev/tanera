"use client";

import { useState, useTransition } from "react";
import { CircleCheck, ScanLine, TriangleAlert } from "lucide-react";

import { AiNotice } from "@/components/shared/AiNotice";
import { FormError } from "@/components/shared/FormField";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { ListingQualityOutput } from "@/lib/ai/schemas";

import { checkListingPhoto } from "../server/quality";

/**
 * MKT-15 — pemeriksaan foto listing oleh AI. Opsional dan non-blokir:
 * listing tetap dapat disimpan tanpa menekan tombol ini. Deskripsi usulan
 * hanya dipakai bila supplier menekan `Pakai Deskripsi Ini`.
 */
export function ListingPhotoCheck({
  imagePath,
  title,
  categoryId,
  description,
  onUseDescription,
}: {
  imagePath: string;
  title: string;
  categoryId: string | null;
  description: string;
  onUseDescription: (text: string) => void;
}) {
  const [result, setResult] = useState<ListingQualityOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function check() {
    setError(null);
    startTransition(async () => {
      const res = await checkListingPhoto({ imagePath, title, categoryId, description });
      if (!res.ok) {
        setResult(null);
        setError(
          res.code === "RATE_LIMITED"
            ? res.message
            : "Pemeriksaan foto sedang tidak tersedia. Anda tetap dapat menyimpan listing.",
        );
        return;
      }
      setResult(res.data);
    });
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={check}
        loading={pending}
        disabled={pending}
      >
        {pending ? null : <ScanLine aria-hidden="true" />}
        {pending ? "Memeriksa foto…" : "Periksa Foto Utama"}
      </Button>
      <FormError message={error} />

      {result ? (
        <AiNotice feature="listingQuality">
          <Badge tone={result.photoUsable ? "success" : "warning"}>
            {result.photoUsable ? (
              <CircleCheck aria-hidden="true" />
            ) : (
              <TriangleAlert aria-hidden="true" />
            )}
            {result.photoUsable ? "Foto sudah jelas" : "Foto perlu diperbaiki"}
          </Badge>

          {result.photoNotes.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {result.photoNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}

          <div className="space-y-1">
            <p className="text-body-strong">Yang terlihat di foto</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {result.observations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          {result.suggestedDescription ? (
            <div className="space-y-2">
              <p className="text-body-strong">Usulan deskripsi</p>
              <p className="text-sm">{result.suggestedDescription}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (result.suggestedDescription)
                    onUseDescription(result.suggestedDescription);
                }}
              >
                Pakai Deskripsi Ini
              </Button>
            </div>
          ) : null}
        </AiNotice>
      ) : null}
    </div>
  );
}
