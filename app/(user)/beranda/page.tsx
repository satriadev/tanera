import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessagesSquare, Receipt, Sprout } from "lucide-react";

import { PageHeader, Section } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { TrustScore } from "@/components/shared/TrustScore";
import { Button } from "@/components/ui/Button";
import { OutbreakSignals, WeeklyHitsList, getWeeklyHits } from "@/features/forum";
import { listOutbreakSignals } from "@/features/forum/server/queries";
import {
  MarketplaceCard,
  getNearbyListings,
  parseMarketplaceParams,
} from "@/features/marketplace";
import { TransactionList, listTransactions } from "@/features/transaction";
import { requireOnboardedPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Beranda",
  robots: { index: false },
};

/**
 * Beranda — SPEC.md §4.9, urut dari atas: transaksi perlu tindakan (paling
 * atas bila ada) · panen terdekat (gulir horizontal) · Weekly Hits ·
 * ringkasan reputasi.
 *
 * "Sedang terjadi di sekitarmu" (FRM-09) tampil hanya bila ada sinyal.
 * Belum ditampilkan karena datanya belum ada, bukan diganti angka contoh:
 * cuaca singkat untuk lokasi pengguna.
 */
export default async function HomePage() {
  const user = await requireOnboardedPage();

  const [actions, nearby, hits] = await Promise.all([
    listTransactions({ tab: "perlu-tindakan", role: "semua", type: "semua" }),
    getNearbyListings(parseMarketplaceParams({})),
    getWeeklyHits(3),
  ]);
  const actionItems = actions.items.slice(0, 3);
  const signals = nearby.origin ? await listOutbreakSignals(nearby.origin) : [];

  return (
    <div className="space-y-8 lg:space-y-10">
      <PageHeader
        title={`Selamat datang, ${user.fullName ?? "Warga"}`}
        description="Yang perlu Anda selesaikan hari ini dan panen tetangga di sekitar Anda."
      />

      {actionItems.length > 0 ? (
        <Section
          title="Perlu Tindakan"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/transaksi">
                Semua transaksi
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          }
        >
          <TransactionList items={actionItems} />
        </Section>
      ) : null}

      {signals.length > 0 ? (
        <Section
          title="Sedang Terjadi di Sekitar Anda"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/forum">
                Buka forum
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          }
        >
          <OutbreakSignals signals={signals} />
        </Section>
      ) : null}

      <Section
        title="Panen Terdekat"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/jelajah">
              Buka katalog
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        }
      >
        {nearby.items.length === 0 ? (
          <EmptyState
            icon={Sprout}
            title="Belum ada panen di sekitar Anda"
            description="Atur lokasi Anda agar katalog dapat menampilkan panen tetangga terdekat."
            action={{ label: "Atur Lokasi", href: "/pengaturan/lokasi" }}
          />
        ) : (
          <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {nearby.items.slice(0, 8).map((listing) => (
              <li key={listing.id} className="w-60 shrink-0 snap-start">
                <MarketplaceCard listing={listing} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Weekly Hits Komunitas"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/forum">
              Buka forum
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        }
      >
        {hits.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title="Belum ada diskusi minggu ini"
            description="Kiriman yang paling banyak didukung warga dalam 7 hari terakhir akan muncul di sini."
            action={{ label: "Buat Kiriman", href: "/forum/baru" }}
          />
        ) : (
          <WeeklyHitsList hits={hits} />
        )}
      </Section>

      <Section title="Reputasi Anda">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Trust Score</p>
            <TrustScore score={user.trustScore} className="text-h3" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/transaksi">
                <Receipt aria-hidden="true" />
                Riwayat Transaksi
              </Link>
            </Button>
            {user.username ? (
              <Button asChild variant="ghost" size="sm">
                <Link href={`/profil/${user.username}`}>Lihat Profil Publik</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
