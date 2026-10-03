import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Star,
  ShieldCheck,
  Package,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { TrustScore } from "@/components/shared/TrustScore";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { getReviewEligibility, ReviewForm } from "@/features/reputation";

export const metadata: Metadata = {
  title: "Beri Ulasan · Tanera",
  description: "Beri ulasan untuk transaksi yang telah selesai.",
  robots: { index: false },
};

type Props = {
  params: Promise<{ id: string }>;
};

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Pesan untuk kondisi tidak eligible */
const INELIGIBLE_MESSAGES: Record<string, { title: string; body: string }> = {
  not_buyer: {
    title: "Akses Terbatas",
    body: "Hanya pembeli yang dapat memberikan ulasan untuk transaksi ini.",
  },
  not_completed: {
    title: "Transaksi Belum Selesai",
    body: "Ulasan baru dapat diberikan setelah transaksi berstatus selesai.",
  },
  already_reviewed: {
    title: "Sudah Diulas",
    body: "Anda sudah memberikan ulasan untuk transaksi ini. Satu transaksi hanya menghasilkan satu ulasan dan tidak dapat diubah.",
  },
  window_expired: {
    title: "Masa Ulasan Habis",
    body: "Masa pemberian ulasan 30 hari untuk transaksi ini sudah lewat.",
  },
};

export default async function UlasanPage({ params }: Props) {
  const { id } = await params;

  const eligibility = await getReviewEligibility(id);

  /* Redirect jika tidak login (eligibility tidak bisa fetch user) */
  if (eligibility.reason === "not_buyer" && !eligibility.transactionSummary) {
    redirect(`/auth/masuk?next=/transaksi/${id}/ulasan`);
  }

  const summary = eligibility.transactionSummary;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      {/* Kembali */}
      <Link
        href={`/transaksi/${id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke Transaksi
      </Link>

      {/* Header halaman */}
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-primary">
          <Star className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Beri Ulasan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bagikan pengalaman Anda untuk membantu warga prosumer lain.
          </p>
        </div>
      </div>

      {/* Kondisi tidak eligible */}
      {!eligibility.canReview ? (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 size-5 shrink-0 text-warning-foreground"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {INELIGIBLE_MESSAGES[eligibility.reason]?.title ?? "Tidak Dapat Diulas"}
              </p>
              <p className="text-sm text-muted-foreground">
                {INELIGIBLE_MESSAGES[eligibility.reason]?.body ??
                  "Ulasan tidak dapat diberikan untuk transaksi ini."}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link
              href={`/transaksi/${id}`}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Lihat detail transaksi
            </Link>
          </div>
        </div>
      ) : summary ? (
        <>
          {/* Kartu info transaksi & penjual */}
          <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
            <h2 className="text-sm font-bold text-foreground">Ringkasan Transaksi</h2>

            {/* Produk */}
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground">
                <Package className="size-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Produk</p>
                <p className="truncate text-sm font-semibold text-foreground">
                  {summary.listingTitle}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-3 text-success" aria-hidden="true" />
                  {summary.type === "barter" ? "Barter selesai" : "Transaksi selesai"}
                </p>
              </div>
            </div>

            {/* Garis */}
            <div className="border-t border-border" />

            {/* Penjual yang diulas */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ulasan untuk Penjual
              </p>
              <div className="flex items-center gap-3">
                <Avatar className="size-10 border border-border">
                  {summary.supplier.avatarUrl && (
                    <AvatarImage
                      src={summary.supplier.avatarUrl}
                      alt={summary.supplier.fullName}
                    />
                  )}
                  <AvatarFallback className="bg-brand-50 text-sm font-bold text-primary">
                    {initials(summary.supplier.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <Link
                      href={`/profil/${summary.supplier.username}`}
                      className="text-sm font-semibold text-foreground hover:text-primary"
                    >
                      {summary.supplier.fullName}
                    </Link>
                    <TrustScore score={summary.supplier.trustScore} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    @{summary.supplier.username}
                  </p>
                </div>
                <ShieldCheck
                  className="size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Waktu selesai */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" aria-hidden="true" />
              <span>Selesai </span>
              <RelativeTime value={summary.completedAt} variant="smart" />
            </div>
          </div>

          {/* Form ulasan */}
          <ReviewForm transactionId={id} summary={summary} />
        </>
      ) : (
        notFound()
      )}
    </div>
  );
}
