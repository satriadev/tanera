import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CloudSun,
  Droplets,
  FileSignature,
  Flame,
  MessageSquare,
  PackageCheck,
  Thermometer,
  Wind,
} from "lucide-react";

import { PageHeader, Section } from "@/components/layout/PageHeader";
import { AiNotice } from "@/components/shared/AiNotice";
import { ListingPreviewCard } from "@/components/shared/ListingPreviewCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireVerifiedPage } from "@/lib/auth/guards";
import { sampleListings } from "@/lib/content/sampleListings";

export const metadata: Metadata = {
  title: "Beranda",
  robots: { index: false },
};

/** Data peraga Weekly Hits (kiriman terpopuler 7 hari terakhir - FRM-07). */
const WEEKLY_HITS = [
  {
    id: "post-wh-1",
    tag: "Tanya Masalah · Hama",
    title: "Wabah Kutu Putih pada Tanaman Cabai di Tembalang: Tips Penanganan Alami",
    authorName: "Pak RT Bambang",
    area: "Tembalang, Semarang",
    weeklyUpvotes: 34,
    commentsCount: 14,
    hasAiAnswer: true,
    snippet:
      "Daun cabai mulai mengeriting putih sejak 3 hari lalu. Semprotan air sabun cair belum maksimal, ada saran racikan organik lain?",
  },
  {
    id: "post-wh-2",
    tag: "Tips Berbagi",
    title: "Metode Kompos Takakura untuk Lahan Sempit Warga Perkotaan",
    authorName: "Sri Kusuma Dewi",
    area: "Banyumanik, Semarang",
    weeklyUpvotes: 27,
    commentsCount: 9,
    hasAiAnswer: false,
    snippet:
      "Kunci bebas bau adalah menjaga kelembapan kardus dan memasukkan starter mikroba tape secara berkala. Simak panduan singkatnya!",
  },
  {
    id: "post-wh-3",
    tag: "Agenda Barter",
    title: "Jadwal Kumpul Barter Panen Sayur & Bibit Warga RT 04 Akhir Pekan",
    authorName: "Bayu Pradana",
    area: "Pedurungan, Semarang",
    weeklyUpvotes: 19,
    commentsCount: 7,
    hasAiAnswer: false,
    snippet:
      "Ayo bawa kelebihan panen tomat, selada, atau bibit kangkung kita ke balai warga Minggu pagi ini pukul 08.00 WIB.",
  },
];

/**
 * Halaman Beranda Pengguna Tanera.
 *
 * Terdiri dari 4 modul utama sesuai spesifikasi:
 *  1. Cuaca & Saran Logistik AI (kondisi lokal & panduan pengemasan panen)
 *  2. Perlu Tindakan (transaksi jual-beli & barter yang menunggu respons)
 *  3. Panen Terdekat (katalog hasil panen warga sekitar berbasis GPS)
 *  4. Weekly Hits (topik terhangat & peringatan hama forum komunitas)
 */
export default async function HomePage() {
  const user = await requireVerifiedPage();
  const greetingName = user.fullName ?? "Warga";

  return (
    <div className="space-y-8 lg:space-y-10">
      <PageHeader
        title={`Selamat datang, ${greetingName}`}
        description="Pantau prakiraan cuaca rute, selesaikan transaksi tetangga, dan telusuri hasil panen segar di sekitar Anda."
      />

      {/* ───────────────────────────────────────────────────────────────────
          1. MODUL CUACA & SARAN LOGISTIK AI
      ──────────────────────────────────────────────────────────────────── */}
      <Section title="Cuaca & Logistik Hari Ini">
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Kartu Status Cuaca Lokal */}
          <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-caption text-muted-foreground">
                  Area jelajah Anda (5 km)
                </span>
                <Badge tone="primary">BMKG Terkini</Badge>
              </div>

              <div className="flex items-baseline gap-3">
                <CloudSun
                  className="size-10 text-surface-brand-foreground"
                  aria-hidden="true"
                />
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-h1">29°</span>
                    <span className="text-body text-muted-foreground">C</span>
                  </div>
                  <p className="text-sm font-medium">Cerah Berawan</p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
              <div className="space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-caption text-muted-foreground">
                  <Thermometer className="size-3.5" aria-hidden="true" />
                  <span>Maks</span>
                </div>
                <p className="text-sm font-semibold">32°C</p>
              </div>
              <div className="space-y-0.5 border-x border-border">
                <div className="flex items-center justify-center gap-1 text-caption text-muted-foreground">
                  <Droplets className="size-3.5" aria-hidden="true" />
                  <span>Lembap</span>
                </div>
                <p className="text-sm font-semibold">74%</p>
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-caption text-muted-foreground">
                  <Wind className="size-3.5" aria-hidden="true" />
                  <span>Angin</span>
                </div>
                <p className="text-sm font-semibold">12 km/j</p>
              </div>
            </div>
          </div>

          {/* Kartu Saran Logistik AI */}
          <div className="lg:col-span-2">
            <AiNotice
              feature="logisticsAdvice"
              source="Berdasarkan prakiraan BMKG rute pengantaran, diperbarui 25 menit lalu."
              className="flex h-full flex-col justify-between"
            >
              <div className="space-y-2">
                <p className="text-body-strong text-foreground">
                  Kondisi cerah dengan potensi gerimis lokal pada sore hari.
                </p>
                <p className="text-sm text-muted-foreground">
                  Untuk pengantaran sayuran daun segar (seperti selada atau bayam),
                  gunakan pembungkus berpori lembap atau kantong ganda agar daun tidak
                  layu terkena terik matahari siang ini.
                </p>
              </div>
            </AiNotice>
          </div>
        </div>
      </Section>

      {/* ───────────────────────────────────────────────────────────────────
          2. MODUL PERLU TINDAKAN (ACTION REQUIRED)
      ──────────────────────────────────────────────────────────────────── */}
      <Section
        title="Perlu Tindakan"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/transaksi" className="gap-1 text-sm font-medium">
              Riwayat transaksi
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {/* Tindakan 1: Kesepakatan Barter Menunggu Dual-Approval */}
          <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-sm transition-colors hover:border-border-strong">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="accent">Menunggu Tanda Tangan</Badge>
                <span className="text-caption text-muted-foreground">15 menit lalu</span>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-md border border-clay-200 bg-barter-soft p-2.5 text-barter-strong">
                  <FileSignature className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-body-strong">
                    Tawaran Barter: 2 kg Tomat Ceri
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Dari <span className="font-medium text-foreground">Bayu Pradana</span>{" "}
                    (ditukar dengan 1 kg Telur Ayam Anda).
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
              <span className="text-caption text-muted-foreground">
                Dual-Approval wajib
              </span>
              <Button asChild size="sm" variant="secondary">
                <Link href="/transaksi">Tinjau Kesepakatan</Link>
              </Button>
            </div>
          </div>

          {/* Tindakan 2: Konfirmasi Penerimaan Escrow */}
          <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-sm transition-colors hover:border-border-strong">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="success">Barang Telah Tiba</Badge>
                <span className="text-caption text-muted-foreground">1 jam lalu</span>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-md border border-brand-200 bg-surface-brand p-2.5 text-surface-brand-foreground">
                  <PackageCheck className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-body-strong">
                    Pesanan #TRX-9481: Cabai Rawit Merah (1 kg)
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Penjual{" "}
                    <span className="font-medium text-foreground">Sri Kusuma Dewi</span>.
                    Dana escrow siap dilepaskan.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
              <span className="text-caption text-muted-foreground">
                Rekening bersama aman
              </span>
              <Button asChild size="sm" variant="primary">
                <Link href="/transaksi">Konfirmasi Terima</Link>
              </Button>
            </div>
          </div>
        </div>
      </Section>

      {/* ───────────────────────────────────────────────────────────────────
          3. MODUL PANEN TERDEKAT (HYPERLOCAL MARKETPLACE)
      ──────────────────────────────────────────────────────────────────── */}
      <Section
        title="Panen Terdekat di Sekitarmu"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/jelajah" className="gap-1 text-sm font-medium">
              Buka katalog lengkap
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sampleListings.slice(0, 4).map((listing) => (
            <ListingPreviewCard key={listing.id} listing={listing} />
          ))}
        </div>
      </Section>

      {/* ───────────────────────────────────────────────────────────────────
          4. MODUL WEEKLY HITS (FORUM KOMUNITAS & SINYAL HAMA)
      ──────────────────────────────────────────────────────────────────── */}
      <Section
        title="Weekly Hits Komunitas"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/forum" className="gap-1 text-sm font-medium">
              Lihat semua diskusi
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-3">
          {WEEKLY_HITS.map((post) => (
            <Link
              key={post.id}
              href={`/forum/${post.id}`}
              className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-sm transition-all hover:border-border-strong hover:shadow-md focus-visible:outline-none"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={post.tag.includes("Hama") ? "warning" : "default"}>
                    {post.tag}
                  </Badge>
                  {post.hasAiAnswer ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-sm border border-info/20 bg-info-soft px-1.5 py-0.5 text-label text-info"
                      title="Dilengkapi jawaban awal dari AI"
                    >
                      <Bot className="size-3" aria-hidden="true" />
                      Ada AI
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <h3 className="line-clamp-2 text-body-strong transition-colors group-hover:text-primary">
                    {post.title}
                  </h3>
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {post.snippet}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-caption text-muted-foreground">
                <span className="max-w-[130px] truncate">{post.area}</span>

                <div className="flex items-center gap-3">
                  <span className="text-numeric flex items-center gap-1 font-medium text-foreground">
                    <Flame className="size-3.5 text-danger" aria-hidden="true" />
                    {post.weeklyUpvotes}
                  </span>
                  <span className="text-numeric flex items-center gap-1">
                    <MessageSquare className="size-3.5" aria-hidden="true" />
                    {post.commentsCount}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}
