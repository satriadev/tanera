import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, PenLine } from "lucide-react";
import { requireVerifiedPage } from "@/lib/auth/guards";
import { listForumCategories, CreatePostForm } from "@/features/forum";

export const metadata: Metadata = {
  title: "Buat Kiriman · Forum Komunitas Tanera",
  description:
    "Bagikan tips berkebun, tanya masalah budidaya, atau diskusikan pengalaman bertani Anda bersama warga prosumer Tanera.",
  robots: { index: false },
};

export default async function ForumBaruPage() {
  await requireVerifiedPage("/forum/baru");

  const categories = await listForumCategories();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header halaman */}
      <div className="space-y-4">
        <Link
          href="/forum"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke Forum
        </Link>

        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-primary">
            <PenLine className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Buat Kiriman
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Bagikan pengetahuan atau tanyakan kendala Anda kepada sesama warga prosumer.
            </p>
          </div>
        </div>
      </div>

      {/* Panduan singkat */}
      <div className="rounded-lg border border-border bg-surface-muted px-4 py-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Tips kiriman yang baik:</span>{" "}
          Tulis judul yang jelas dan spesifik. Sertakan kondisi tanaman, gejala yang
          muncul, dan apa yang sudah dicoba. Kiriman yang detail mendapat respons lebih
          cepat.
        </p>
      </div>

      {/* Form */}
      <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <CreatePostForm categories={categories} />
      </div>
    </div>
  );
}
