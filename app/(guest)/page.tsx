import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail, MapPin, Phone, Quote } from "lucide-react";

import { CoverageMapPanel } from "@/components/shared/CoverageMapPanel";
import { EmptyState } from "@/components/shared/EmptyState";
import { ImageSlot, LogoSlot } from "@/components/shared/ImageSlot";
import { ListingPreviewCard } from "@/components/shared/ListingPreviewCard";
import { Button } from "@/components/ui/Button";
import {
  about,
  contactInfo,
  features,
  hero,
  heroTitlePlain,
  howItWorks,
  howItWorksImage,
  partners,
  problems,
  safeguards,
  testimonials,
} from "@/lib/content/landing";
import { listCoverageAreas, listLatestPublicListings } from "@/features/marketplace";
import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";
import Image from "next/image";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} - ${heroTitlePlain}`,
  },
  description: siteConfig.description,
};

/**
 * Halaman landing.
 *
 * Dua aturan yang menjaga halaman ini tidak berubah jadi dinding teks:
 *
 *  1. Satu bagian membawa SATU gagasan. Penjelasan panjang pindah ke
 *     halaman tersendiri, tidak ditumpuk di sini.
 *  2. "Cara memakai" hanya ada sekali, di bagian Cara Kerja. Tiap fitur
 *     menerangkan apa dan kenapa, bukan langkah-langkahnya — enam daftar
 *     langkah yang saling tumpang tindih tidak akan dibaca siapa pun.
 *
 * Seluruh teks dan gambar berasal dari `lib/content/landing.ts`.
 */

/** Pembungkus bagian: jarak, lebar, dan judul yang seragam. */
function Section({
  id,
  eyebrow,
  title,
  lead,
  children,
  tinted = false,
  bordered = true,
}: {
  id?: string;
  eyebrow?: string;
  title?: string;
  lead?: string;
  children: React.ReactNode;
  tinted?: boolean;
  bordered?: boolean;
}) {
  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-topbar",
        bordered && "border-t border-border",
        tinted && "bg-surface-brand",
      )}
    >
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
        {title ? (
          <div className="max-w-prose space-y-3">
            {eyebrow ? (
              <p className="text-label uppercase text-muted-foreground">{eyebrow}</p>
            ) : null}
            <h2 className="text-h2">{title}</h2>
            {lead ? <p className="text-body text-muted-foreground">{lead}</p> : null}
          </div>
        ) : null}
        <div className={cn(title && "mt-10")}>{children}</div>
      </div>
    </section>
  );
}

/**
 * Satu fitur = satu bagian penuh, gambar dan teks berselang-seling.
 *
 * Selang-seling dihitung dari indeks, bukan ditulis manual per fitur —
 * menambah atau menghapus fitur tidak boleh merusak ritmenya.
 */
function FeatureBand({
  feature,
  flipped,
}: {
  feature: (typeof features)[number];
  flipped: boolean;
}) {
  const Icon = feature.icon;

  return (
    <section id={feature.id} className="scroll-mt-topbar border-t border-border">
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          {/* Teks */}
          <div className={cn("space-y-5", flipped && "lg:order-2")}>
            <p className="flex items-center gap-2 text-label uppercase text-muted-foreground">
              <Icon className="size-4 text-primary" aria-hidden="true" />
              {feature.eyebrow}
            </p>

            <h3 className="text-h2">{feature.title}</h3>
            <p className="text-body text-muted-foreground">{feature.body}</p>

            <ul className="space-y-2.5 pt-1">
              {feature.points.map((point) => (
                <li key={point} className="flex gap-3 text-sm">
                  <span
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span className="text-muted-foreground">{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <Image 
              src={feature.image} 
              alt="Fitur"
              width={1200}
              height={800}
              priority={true} 
              sizes="(min-width: 1024px) 55vw, 100vw"
            />
        </div>
      </div>
    </section>
  );
}

export default async function LandingPage() {
  const [latestListings, coverageAreas] = await Promise.all([
    listLatestPublicListings(6),
    listCoverageAreas(8),
  ]);

  // Mitra dan cerita warga masih dummy. Bagiannya hilang sendiri bila
  // arraynya dikosongkan, jadi markup tidak perlu disentuh saat diganti.
  const visiblePartners = partners;
  const visibleTestimonials = testimonials;

  return (
    <>
      {/* ───────────────────────── Pembuka ───────────────────────── */}
      <section className="scroll-mt-topbar">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            <div className="space-y-6">
              {/* Segmen ber-`accent` diwarnai primer. Pemecahannya ada di
                  `hero.title` pada lib/content/landing.ts — warnanya tidak
                  ditentukan di sini. */}
              <h1 className="text-display">
                {hero.title.map((segment) =>
                  segment.accent ? (
                    <span key={segment.text} className="text-primary">
                      {segment.text}
                    </span>
                  ) : (
                    <Fragment key={segment.text}>{segment.text}</Fragment>
                  ),
                )}
              </h1>
              <p className="max-w-prose text-body text-muted-foreground">{hero.lead}</p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link href="/auth/daftar">Mulai gratis</Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link href="/jelajah">Lihat panen di sekitar</Link>
                </Button>
              </div>
            </div>

            <Image 
              src={hero.image} 
              alt="Hero Image"
              width={1200}  // Contoh resolusi rasio 3
              height={800}  // Contoh resolusi rasio 2
              priority={true} 
              sizes="(min-width: 1024px) 55vw, 100vw"
            />
          </div>
        </div>
      </section>

      {/* ───────────────────────── Masalah ───────────────────────── */}
      <Section
        id="masalah"
        eyebrow="Masalah"
        title="Pangan sudah tumbuh di gang, yang belum ada adalah jalannya"
        tinted
      >
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {problems.map((item) => (
            <div key={item.problem} className="space-y-2">
              <dt className="text-h3">{item.problem}</dt>
              <dd className="text-sm text-muted-foreground">{item.impact}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* ───────────────────────── Cara kerja ─────────────────────────
          Satu-satunya tempat langkah pemakaian dijelaskan. */}
      <Section
        id="cara-kerja"
        eyebrow="Cara kerja"
        title="Enam langkah, dari pot sampai dapur tetangga"
        lead="Setiap langkah punya pengamannya sendiri, jadi tidak ada tahap yang bergantung pada saling percaya saja."
      >
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <ol className="space-y-7">
            {howItWorks.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="text-numeric flex size-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-primary text-sm text-white">
                  {index + 1}
                </span>
                <div className="space-y-1">
                  <h3 className="text-body-strong">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <Image 
              src={"/assets/images/step.webp"} 
              alt="Cara Kerja"
              width={1200}
              height={800}
              priority={true} 
              sizes="(min-width: 1024px) 55vw, 100vw"
            />
        </div>
      </Section>

      {/* ───────────────────────── Fitur ─────────────────────────
          Judul pengantar, lalu satu bagian penuh per fitur. */}
      <section id="fitur" className="scroll-mt-topbar border-t border-border">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-16 md:px-6 md:pt-24">
          <div className="max-w-prose space-y-3">
            <p className="text-label uppercase text-muted-foreground">Fitur</p>
            <h2 className="text-h2">Enam hal yang membuatnya berjalan</h2>
          </div>
        </div>
      </section>

      {features.map((feature, index) => (
        <FeatureBand key={feature.id} feature={feature} flipped={index % 2 === 1} />
      ))}

      {/* ───────────────────────── Pengaman ───────────────────────── */}
      <Section
        eyebrow="Pengaman"
        title="Kenapa aman bertransaksi dengan orang yang belum dikenal"
        tinted
      >
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {safeguards.map(({ icon: Icon, title, body }) => (
            <div key={title} className="space-y-2">
              <Icon className="size-5 text-primary" aria-hidden="true" />
              <dt className="text-body-strong">{title}</dt>
              <dd className="text-sm text-muted-foreground">{body}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* ───────────────────────── Panen terkini ───────────────────────── */}
      <Section
        id="panen"
        eyebrow="Panen terkini"
        title="Yang sedang tersedia di sekitar"
        lead="Jarak yang tampil adalah perkiraan — alamat tidak pernah ditampilkan."
      >
        {latestListings.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latestListings.map((listing) => (
              <ListingPreviewCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Belum ada panen yang ditawarkan"
            description="Jadilah warga pertama yang membagikan hasil kebunnya."
          />
        )}

        <div className="mt-10">
          <Button asChild size="lg">
            <Link href="/jelajah">
              Lihat semua panen
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Section>

      {/* ───────────────────────── Peta sebaran ───────────────────────── */}
      <Section
        id="sebaran"
        eyebrow="Sebaran"
        title="Area yang sudah terjangkau"
        lead="Lingkaran menandai area, bukan alamat. Besarnya mengikuti banyaknya panen yang tersedia."
        tinted
      >
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="h-[440px] overflow-hidden rounded-lg border border-border">
            <CoverageMapPanel areas={coverageAreas} />
          </div>

          <div className="space-y-4">
            {coverageAreas.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface px-4 py-3.5 text-sm text-muted-foreground">
                Belum ada area dengan panen aktif.
              </p>
            ) : null}
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface empty:hidden">
              {coverageAreas.map((area) => (
                <li
                  key={area.area}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <MapPin className="size-4 text-primary" aria-hidden="true" />
                    {area.area}
                  </span>
                  <span className="text-numeric text-sm text-muted-foreground">
                    {area.listings} panen
                  </span>
                </li>
              ))}
            </ul>

            <Button asChild variant="secondary" block>
              <Link href="/jelajah">
                Lihat lebih detail
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </Section>

      {/* ───────────────────────── Cerita warga ───────────────────────── */}
      {visibleTestimonials.length > 0 ? (
        <Section id="cerita" eyebrow="Cerita warga" title="Kata mereka yang memakainya">
          <div className="grid gap-6 md:grid-cols-3">
            {visibleTestimonials.map((item) => (
              <figure key={item.name} className="flex h-full flex-col gap-5">
                <Quote className="size-5 text-primary" aria-hidden="true" />
                <blockquote className="flex-1 text-body">“{item.quote}”</blockquote>
                <figcaption className="flex items-center gap-3 border-t border-border pt-5">
                  <ImageSlot
                    image={item.avatar}
                    ratio="1/1"
                    sizes="48px"
                    showHint={false}
                    className="size-12 shrink-0 rounded-full"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-body-strong">{item.name}</span>
                    <span className="block truncate text-caption text-muted-foreground">
                      {item.role}
                    </span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </Section>
      ) : null}

      {/* ───────────────────────── Mitra ───────────────────────── */}
      {visiblePartners.length > 0 ? (
        <Section id="mitra" eyebrow="Mitra" title="Yang berjalan bersama kami" tinted>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {visiblePartners.map((partner) => (
              <li key={partner.name} className="space-y-3">
                <LogoSlot image={partner.logo} />
                <div className="space-y-0.5">
                  <p className="text-sm">{partner.name}</p>
                  <p className="text-caption text-muted-foreground">{partner.role}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {/* ───────────────────────── Tentang ───────────────────────── */}
      <Section id="tentang">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Image 
              src={"/assets/images/about.webp"} 
              alt="About"
              width={1200}
              height={800}
              priority={true} 
              sizes="(min-width: 1024px) 55vw, 100vw"
            />

          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-label uppercase text-muted-foreground">Tentang</p>
              <h2 className="text-h2">{about.heading}</h2>
              <p className="text-body text-muted-foreground">{about.lead}</p>
              <p className="text-body text-muted-foreground">{about.body}</p>
            </div>

            <dl className="space-y-5 border-t border-border pt-6">
              {about.principles.map((principle) => (
                <div key={principle.title} className="space-y-1">
                  <dt className="text-body-strong">{principle.title}</dt>
                  <dd className="text-sm text-muted-foreground">{principle.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Section>

      {/* ───────────────────────── Kontak ───────────────────────── */}
      <Section
        eyebrow="Kontak"
        title="Ada pertanyaan, atau ingin menjadi mitra?"
        lead={contactInfo.responseTime}
        tinted
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <a
            href={`mailto:${contactInfo.email}`}
            className="flex items-start gap-3 rounded-lg border border-border bg-surface p-5 transition-shadow hover:border-border-strong hover:shadow-sm"
          >
            <Mail className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block text-body-strong">Email</span>
              <span className="block text-sm text-muted-foreground">
                {contactInfo.email}
              </span>
            </span>
          </a>

          <a
            href={`tel:${contactInfo.phone.replace(/\s/g, "")}`}
            className="flex items-start gap-3 rounded-lg border border-border bg-surface p-5 transition-shadow hover:border-border-strong hover:shadow-sm"
          >
            <Phone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block text-body-strong">Telepon</span>
              <span className="block text-sm text-muted-foreground">
                {contactInfo.phone}
              </span>
            </span>
          </a>

          <div className="flex items-start gap-3 rounded-lg border border-border bg-surface p-5">
            <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block text-body-strong">Wilayah pilot</span>
              <span className="block text-sm text-muted-foreground">
                {contactInfo.address}
              </span>
            </span>
          </div>
        </div>
      </Section>

      {/* ───────────────────────── Ajakan penutup ───────────────────────── */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-28">
          <div className="max-w-prose space-y-5">
            <h2 className="text-h2">Mulai dari satu pot cabai</h2>
            <p className="text-body text-muted-foreground">
              Tidak perlu lahan luas atau rekening bisnis. Cukup ada yang bisa dibagikan,
              dan tetangga yang membutuhkannya.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/auth/daftar">Buat akun</Link>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link href="/jelajah">
                  Lihat katalog dulu
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
