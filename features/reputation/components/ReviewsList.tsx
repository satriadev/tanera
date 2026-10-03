import { Star, MessageSquare } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Separator } from "@/components/ui/Separator";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { TrustScore } from "@/components/shared/TrustScore";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type { PublicReview } from "../types";

function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Menampilkan 1–5 bintang (warna + teks, bukan hanya ikon). */
function RatingStars({ rating, label }: { rating: number; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-caption text-muted-foreground">{label}</span>
      <div className="flex items-center gap-0.5" aria-label={`${rating} dari 5`}>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={cn(
              "size-3.5",
              i < rating ? "fill-warning text-warning-foreground" : "text-border-strong",
            )}
            aria-hidden="true"
          />
        ))}
      </div>
      <span className="text-numeric text-caption text-muted-foreground">{rating}/5</span>
    </div>
  );
}

/**
 * Satu ulasan. Sengaja memakai <div>, bukan <li>: pembungkus <li> sudah
 * disediakan oleh ReviewsList, dan <li> tidak boleh bersarang di dalam <li>.
 */
function ReviewItem({ review }: { review: PublicReview }) {
  return (
    <div className="space-y-3">
      {/* Header: reviewer + timestamp */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar className="size-8 shrink-0">
            {review.reviewer.avatarUrl ? (
              <AvatarImage
                src={review.reviewer.avatarUrl}
                alt={review.reviewer.fullName}
              />
            ) : null}
            <AvatarFallback className="bg-surface-brand text-caption text-surface-brand-foreground">
              {initials(review.reviewer.fullName)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-medium text-foreground">
                {review.reviewer.fullName}
              </p>
              <TrustScore score={review.reviewer.trustScore} />
            </div>
            <p className="text-caption text-muted-foreground">
              @{review.reviewer.username}
            </p>
          </div>
        </div>

        <RelativeTime
          value={review.createdAt}
          className="text-caption text-muted-foreground sm:shrink-0"
        />
      </div>

      {/* Rating */}
      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        <RatingStars rating={review.honestyRating} label="Kejujuran" />
        <RatingStars rating={review.qualityRating} label="Kualitas" />
      </div>

      {/* Ulasan teks (opsional) */}
      {review.body ? (
        <blockquote className="rounded-md border-l-2 border-primary/40 bg-surface-muted py-2 pl-4 pr-3 text-sm leading-relaxed text-foreground">
          {review.body}
        </blockquote>
      ) : null}
    </div>
  );
}

export function ReviewsList({ reviews }: { reviews: PublicReview[] }) {
  const totalReviews = reviews.length;
  const avgHonesty =
    totalReviews > 0
      ? (reviews.reduce((acc, r) => acc + r.honestyRating, 0) / totalReviews).toFixed(1)
      : null;
  const avgQuality =
    totalReviews > 0
      ? (reviews.reduce((acc, r) => acc + r.qualityRating, 0) / totalReviews).toFixed(1)
      : null;

  return (
    <Card className="border-border bg-surface">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="size-5 text-primary" aria-hidden="true" />
            <CardTitle className="text-h3">Ulasan dari Pembeli</CardTitle>
          </div>
          {totalReviews > 0 ? (
            <span className="text-numeric text-sm text-muted-foreground">
              {totalReviews} ulasan
            </span>
          ) : null}
        </div>

        {totalReviews > 0 ? (
          <CardDescription className="mt-2 flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="text-caption text-muted-foreground">
                Rata-rata kejujuran
              </span>
              <span className="text-numeric text-sm font-medium text-foreground">
                {avgHonesty}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="text-caption text-muted-foreground">
                Rata-rata kualitas
              </span>
              <span className="text-numeric text-sm font-medium text-foreground">
                {avgQuality}
              </span>
            </span>
          </CardDescription>
        ) : (
          <CardDescription>
            Ulasan ditulis pembeli setelah transaksi selesai. Setiap transaksi
            menghasilkan satu ulasan — tidak dapat diubah atau dihapus.
          </CardDescription>
        )}
      </CardHeader>

      <CardContent>
        {reviews.length === 0 ? (
          <EmptyState
            title="Belum ada ulasan"
            description="Ulasan akan muncul di sini setelah pembeli menyelesaikan transaksi dengan penjual ini."
          />
        ) : (
          <ul className="space-y-6" role="list">
            {reviews.map((review, idx) => (
              <li key={review.id}>
                <ReviewItem review={review} />
                {idx < reviews.length - 1 ? <Separator className="mt-6" /> : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
