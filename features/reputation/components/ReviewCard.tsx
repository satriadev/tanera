import { MessageSquareQuote } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";

import type { ReviewView } from "../types";

/** Ulasan yang sudah dikirim — terlihat pembeli dan penjual, tanpa tombol ubah (BR-11). */
export function ReviewCard({
  review,
  title = "Ulasan pembeli",
}: {
  review: ReviewView;
  title?: string;
}) {
  return (
    <section
      aria-labelledby="ulasan-transaksi"
      className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <h2 id="ulasan-transaksi" className="flex items-center gap-2 text-body-strong">
        <MessageSquareQuote className="size-4 text-muted-foreground" aria-hidden="true" />
        {title}
      </h2>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-md border border-border p-3">
          <dt className="text-muted-foreground">Kejujuran transaksi</dt>
          <dd className="text-numeric text-h3">{review.honestyRating}/5</dd>
        </div>
        <div className="rounded-md border border-border p-3">
          <dt className="text-muted-foreground">Kualitas barang</dt>
          <dd className="text-numeric text-h3">{review.qualityRating}/5</dd>
        </div>
      </dl>
      {review.body ? (
        <p className="whitespace-pre-line text-body">{review.body}</p>
      ) : null}
      <p className="text-caption text-muted-foreground">
        oleh {review.reviewerName} · <RelativeTime value={review.createdAt} />
      </p>
    </section>
  );
}
