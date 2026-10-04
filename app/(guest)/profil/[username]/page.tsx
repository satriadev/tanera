import { notFound } from "next/navigation";
import type { Metadata } from "next";

import {
  BadgeGrid,
  PublicProfileHeader,
  ReviewsList,
  TrustScoreCard,
  TrustScoreHistory,
  getPublicProfileByUsername,
  listOwnTrustScoreEvents,
} from "@/features/reputation";
import { BlockUserButton, getBlockStatus } from "@/features/profile";
import { getCurrentUser } from "@/lib/auth/session";
import { siteConfig } from "@/lib/config/site";

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicProfileByUsername(username);

  if (!profile) {
    return { title: "Profil tidak ditemukan" };
  }

  const displayName = profile.fullName ?? `@${profile.username}`;
  const description = profile.bio
    ? profile.bio.slice(0, 160)
    : `Lihat profil reputasi ${displayName} di ${siteConfig.name} — Trust Score, lencana, dan ulasan dari pembeli.`;

  return {
    title: `${displayName} (@${profile.username})`,
    description,
    openGraph: {
      title: `${displayName} — Profil`,
      description,
      type: "profile",
      username: profile.username,
    },
  };
}

/**
 * Halaman profil publik — `/profil/[username]`.
 *
 * Layout responsif:
 *  - Mobile (< 768 px): satu kolom penuh, berurutan dari atas ke bawah.
 *  - Tablet (768–1023 px): Trust Score + Lencana sejajar (2 kolom), ulasan di bawah.
 *  - Desktop (≥ 1024 px): sidebar 320 px kiri (Trust Score + Lencana) + ulasan kanan.
 */
export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params;
  const profile = await getPublicProfileByUsername(username);

  if (!profile) {
    notFound();
  }
  // AUTH-07: null bila yang membuka bukan pemilik profil.
  const ownEvents = await listOwnTrustScoreEvents(profile.id);
  // AUTH-10: tombol blokir hanya untuk pengunjung yang masuk, bukan pemilik.
  const viewer = await getCurrentUser();
  const block =
    viewer && viewer.id !== profile.id ? await getBlockStatus(profile.id) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 md:py-12">
      {/* Identitas penjual */}
      <PublicProfileHeader profile={profile} />
      {block ? (
        <div className="mt-3 flex justify-end">
          <BlockUserButton
            userId={profile.id}
            displayName={profile.fullName ?? `@${profile.username}`}
            blocked={block.byMe}
          />
        </div>
      ) : null}

      {/*
        Responsif:
        Mobile:  satu kolom — Trust Score → Lencana → Ulasan
        Tablet:  Trust Score + Lencana berdampingan (md:grid-cols-2), ulasan di bawah
        Desktop: sidebar kiri + kolom utama berdampingan (lg:grid-cols-[320px_1fr])
      */}
      <div className="mt-6 space-y-6 lg:mt-6 lg:space-y-0">
        {/* Desktop: 2 kolom; Mobile/Tablet: 1 kolom */}
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          {/* Kolom kiri (sidebar) — Trust Score + Lencana */}
          <div className="grid gap-6 md:grid-cols-2 lg:block lg:space-y-6">
            <TrustScoreCard profile={profile} />
            <BadgeGrid badges={profile.badges} />
          </div>

          {/* Kolom kanan — Riwayat skor (hanya pemilik) + Ulasan */}
          <div className="space-y-6">
            {ownEvents ? <TrustScoreHistory events={ownEvents} /> : null}
            <ReviewsList reviews={profile.reviews} />
          </div>
        </div>
      </div>
    </div>
  );
}
