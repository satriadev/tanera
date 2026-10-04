"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lightbulb, HelpCircle, ChevronDown, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils";
import type { ForumCategory } from "../types";
import { createForumPostAction } from "../server/actions";

interface CreatePostFormProps {
  categories: ForumCategory[];
}

const KIND_OPTIONS = [
  {
    id: "tip" as const,
    label: "Tips Berbagi",
    description: "Bagikan pengalaman, cara tanam, atau temuan menarik seputar bertani.",
    icon: Lightbulb,
    color: "success",
  },
  {
    id: "question" as const,
    label: "Tanya Masalah",
    description: "Ceritakan kendala yang Anda hadapi, warga lain siap membantu.",
    icon: HelpCircle,
    color: "amber",
  },
] as const;

export function CreatePostForm({ categories }: CreatePostFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [kind, setKind] = React.useState<"tip" | "question">("tip");
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<string>("");
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[] | undefined>
  >({});
  const [globalError, setGlobalError] = React.useState<string | null>(null);

  const titleLength = title.length;
  const bodyLength = body.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setGlobalError(null);

    startTransition(async () => {
      const res = await createForumPostAction({
        kind,
        title,
        body,
        categoryId: categoryId || null,
        imagePath: null,
      });

      if (!res.ok) {
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors);
        } else {
          setGlobalError(res.message);
        }
        return;
      }

      router.push(`/forum/${res.data.postId}`);
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Pilih Jenis Kiriman */}
      <fieldset className="space-y-2">
        <legend className="flex w-full items-baseline justify-between gap-2 text-sm font-semibold text-foreground">
          Jenis Kiriman
          <span className="text-caption font-normal text-muted-foreground">Wajib</span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {KIND_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = kind === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKind(opt.id)}
                className={cn(
                  "group relative flex items-start gap-3 rounded-lg border p-4 text-left transition-all",
                  isSelected
                    ? opt.color === "success"
                      ? "border-success/40 bg-success-soft ring-2 ring-success/25"
                      : "border-warning/50 bg-warning-soft ring-2 ring-warning/30"
                    : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted",
                )}
                aria-pressed={isSelected}
              >
                <div
                  className={cn(
                    "mt-0.5 shrink-0 rounded-md p-1.5",
                    isSelected
                      ? opt.color === "success"
                        ? "bg-success-soft text-success"
                        : "bg-warning-soft text-foreground"
                      : "bg-surface-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      isSelected
                        ? opt.color === "success"
                          ? "text-success"
                          : "text-foreground"
                        : "text-foreground",
                    )}
                  >
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-caption leading-relaxed text-muted-foreground">
                    {opt.description}
                  </p>
                </div>
                {isSelected && (
                  <span
                    className={cn(
                      "absolute right-3 top-3 flex size-5 items-center justify-center rounded-full text-primary-foreground",
                      opt.color === "success" ? "bg-success" : "bg-warning",
                    )}
                  >
                    <svg className="size-3" viewBox="0 0 12 12" fill="currentColor">
                      <path
                        d="M10 3L5 8.5 2 5.5"
                        stroke="white"
                        strokeWidth="1.5"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {fieldErrors.kind && (
          <p className="text-caption text-danger">{fieldErrors.kind[0]}</p>
        )}
      </fieldset>

      {/* Judul */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="post-title" className="text-sm font-semibold text-foreground">
            Judul
          </Label>
          <span className="text-caption text-muted-foreground">Wajib</span>
        </div>
        <Input
          id="post-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            kind === "tip"
              ? "Contoh: Cara mengatasi daun cabai yang menguning akibat kekurangan magnesium"
              : "Contoh: Tomat saya tiba-tiba layu meski disiram rutin, kenapa ya?"
          }
          invalid={Boolean(fieldErrors.title?.length)}
          maxLength={140}
          aria-describedby="post-title-count"
        />
        <div className="flex items-center justify-between">
          {fieldErrors.title ? (
            <p className="text-caption text-danger">{fieldErrors.title[0]}</p>
          ) : (
            <p className="text-caption text-muted-foreground">
              {kind === "tip"
                ? "Buat judul yang deskriptif agar mudah ditemukan."
                : "Jelaskan singkat masalah yang ingin ditanyakan."}
            </p>
          )}
          <span
            id="post-title-count"
            className={cn(
              "shrink-0 text-caption tabular-nums",
              titleLength > 120 ? "text-warning" : "text-muted-foreground",
            )}
          >
            {titleLength}/140
          </span>
        </div>
      </div>

      {/* Isi Kiriman */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="post-body" className="text-sm font-semibold text-foreground">
            Isi Kiriman
          </Label>
          <span className="text-caption text-muted-foreground">Wajib</span>
        </div>
        <Textarea
          id="post-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            kind === "tip"
              ? "Ceritakan cara, bahan, langkah-langkah, dan hasilnya. Semakin detail semakin bermanfaat bagi warga lain."
              : "Jelaskan kondisi tanaman, gejala yang muncul, sudah berapa lama, dan sudah dicoba apa saja."
          }
          invalid={Boolean(fieldErrors.body?.length)}
          rows={8}
          maxLength={5000}
          aria-describedby="post-body-count"
          className="min-h-40 resize-y"
        />
        <div className="flex items-center justify-between">
          {fieldErrors.body ? (
            <p className="text-caption text-danger">{fieldErrors.body[0]}</p>
          ) : (
            <span />
          )}
          <span
            id="post-body-count"
            className={cn(
              "text-caption tabular-nums",
              bodyLength > 4500 ? "text-warning" : "text-muted-foreground",
            )}
          >
            {bodyLength}/5000
          </span>
        </div>
      </div>

      {/* Kategori */}
      {categories.length > 0 && (
        <div className="space-y-1.5">
          <Label
            htmlFor="post-category"
            className="text-sm font-semibold text-foreground"
          >
            Kategori{" "}
            <span className="text-caption font-normal text-muted-foreground">
              (opsional)
            </span>
          </Label>
          <div className="relative">
            <select
              id="post-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={cn(
                "w-full appearance-none rounded-md border bg-surface px-3 py-2 pr-9 text-body transition-colors",
                "border-input hover:border-border-strong",
                "focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
                !categoryId && "text-stone-400",
              )}
            >
              <option value="">Pilih kategori pangan...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="text-caption text-muted-foreground">
            Pilih kategori yang paling sesuai agar kiriman lebih mudah ditemukan.
          </p>
        </div>
      )}

      {/* Global error */}
      {globalError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{globalError}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
          disabled={isPending}
          className="w-full sm:w-auto"
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={isPending || !title.trim() || !body.trim()}
          className="w-full gap-2 font-semibold sm:w-auto"
        >
          {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isPending ? "Menyimpan..." : "Kirim ke Forum"}
        </Button>
      </div>
    </form>
  );
}
