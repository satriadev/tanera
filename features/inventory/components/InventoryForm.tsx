"use client";

import { useState, useEffect, useTransition, useRef, useId } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ImagePlus, Trash2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField, FormError } from "@/components/shared/FormField";
import { LISTING_UNIT_OPTIONS } from "@/features/listing";
import { inventoryFormSchema, type InventoryFormInput } from "../schema";
import { createInventoryItem, updateInventoryItem } from "../server/actions";
import { useInventoryImageUpload } from "../hooks/useInventoryImageUpload";
import type { InventoryItem } from "../types";

type Category = {
  id: string;
  name: string;
  parentId: string | null;
  defaultUnit: string;
  sortOrder: number;
};

export function InventoryForm({
  userId,
  categories,
  initialData,
}: {
  userId: string;
  categories: Category[];
  initialData?: InventoryItem;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const isEditing = Boolean(initialData);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors },
  } = useForm<InventoryFormInput>({
    resolver: zodResolver(inventoryFormSchema),
    defaultValues: {
      name: initialData?.name ?? "",
      categoryId: initialData?.categoryId ?? "",
      unit: (initialData?.unit as InventoryFormInput["unit"]) ?? "kg",
      quantity: initialData?.quantity ?? undefined,
      referenceValuePerUnit: initialData?.referenceValuePerUnit ?? undefined,
      note: initialData?.note ?? "",
      imagePath: initialData?.imagePath ?? null,
    },
  });

  const watchedCategoryId = watch("categoryId");

  // Hook upload gambar inventaris
  const {
    storagePath,
    previewUrl,
    isUploading,
    error: uploadError,
    uploadFile,
    removeImage,
  } = useInventoryImageUpload({
    userId,
    initialPath: initialData?.imagePath,
    initialPreviewUrl: initialData?.imageUrl,
  });

  // Sinkron storagePath ke Form
  useEffect(() => {
    setValue("imagePath", storagePath ?? null, { shouldValidate: false });
  }, [storagePath, setValue]);

  // Autoselect default unit saat category berubah
  useEffect(() => {
    if (!watchedCategoryId || isEditing) return;
    const cat = categories.find((c) => c.id === watchedCategoryId);
    if (cat?.defaultUnit) {
      setValue("unit", cat.defaultUnit as InventoryFormInput["unit"]);
    }
  }, [watchedCategoryId, categories, isEditing, setValue]);

  function onSubmit(values: InventoryFormInput) {
    if (isUploading) {
      toast.error("Harap tunggu hingga unggah foto selesai.");
      return;
    }

    setFormError(null);
    startTransition(async () => {
      const result =
        isEditing && initialData
          ? await updateInventoryItem(initialData.id, values)
          : await createInventoryItem(values);

      if (result.ok) {
        toast.success(
          isEditing ? "Barang inventaris diperbarui" : "Barang inventaris ditambahkan",
        );
        router.push("/panen/inventaris");
        router.refresh();
      } else {
        if (result.code === "VALIDATION_FAILED" && result.fieldErrors) {
          for (const [field, msgs] of Object.entries(result.fieldErrors)) {
            if (msgs && msgs.length > 0) {
              setError(field as keyof InventoryFormInput, {
                type: "server",
                message: msgs.join(", "),
              });
            }
          }
          setFormError("Periksa kembali isian form yang ditandai merah.");
        } else {
          setFormError(result.message || "Gagal menyimpan barang inventaris.");
          toast.error(result.message || "Gagal menyimpan barang inventaris.");
        }
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-6">
      {formError && <FormError message={formError} />}

      {/* Kelompok: Foto Barang */}
      <section className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-6">
        <h2 className="text-h3">Foto Barang</h2>
        <div className="space-y-3">
          {previewUrl ? (
            <div className="relative h-40 w-40 overflow-hidden rounded-md border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Pratinjau foto inventaris"
                className="h-full w-full object-cover"
              />
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="absolute right-1 top-1 size-7 p-0"
                onClick={removeImage}
                aria-label="Hapus foto"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isUploading}
              className="flex h-32 w-40 flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-border-strong bg-surface text-caption text-muted-foreground transition-colors hover:border-primary hover:bg-surface-muted disabled:opacity-50"
            >
              <ImagePlus className="size-6" aria-hidden="true" />
              <span>Unggah Foto</span>
            </button>
          )}

          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Unggah foto barang inventaris"
            onChange={(e) => {
              if (e.target.files?.[0]) {
                uploadFile(e.target.files[0]);
                e.target.value = "";
              }
            }}
          />

          {uploadError && (
            <p className="flex items-center gap-1 text-sm text-danger" role="alert">
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              {uploadError}
            </p>
          )}

          <p className="text-caption text-muted-foreground">
            Opsional · JPEG, PNG, atau WebP · Maks. 2 MB (dikompres otomatis)
          </p>
        </div>
      </section>

      {/* Kelompok: Informasi Barang */}
      <section className="space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-6">
        <h2 className="text-h3">Informasi Barang</h2>

        <FormField
          id="inv-name"
          label="Nama Barang"
          required
          error={errors.name?.message}
        >
          <Input
            id="inv-name"
            {...register("name")}
            placeholder="Contoh: Cabai Merah Keriting, Pupuk Organik Cair"
            aria-invalid={Boolean(errors.name)}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="inv-category"
            label="Kategori"
            required
            error={errors.categoryId?.message}
          >
            <Select
              value={watch("categoryId")}
              onValueChange={(val) =>
                setValue("categoryId", val, { shouldValidate: true })
              }
            >
              <SelectTrigger id="inv-category" aria-label="Pilih kategori">
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField id="inv-unit" label="Satuan" required error={errors.unit?.message}>
            <Select
              value={watch("unit")}
              onValueChange={(val) =>
                setValue("unit", val as InventoryFormInput["unit"], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="inv-unit" aria-label="Pilih satuan">
                <SelectValue placeholder="Pilih satuan" />
              </SelectTrigger>
              <SelectContent>
                {LISTING_UNIT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label} ({opt.value})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="inv-quantity"
            label="Kuantitas Tersedia"
            required
            error={errors.quantity?.message}
          >
            <Input
              id="inv-quantity"
              type="number"
              step="any"
              {...register("quantity", { valueAsNumber: true })}
              placeholder="0"
              aria-invalid={Boolean(errors.quantity)}
            />
          </FormField>

          <FormField
            id="inv-ref-val"
            label="Nilai Acuan Internal per Satuan (Rp)"
            required
            error={errors.referenceValuePerUnit?.message}
            help="Nilai acuan tidak ditampilkan secara publik; hanya dipakai untuk estimasi kesetaraan saat barter."
          >
            <Input
              id="inv-ref-val"
              type="number"
              {...register("referenceValuePerUnit", { valueAsNumber: true })}
              placeholder="Contoh: 25000"
              aria-invalid={Boolean(errors.referenceValuePerUnit)}
            />
          </FormField>
        </div>

        <FormField id="inv-note" label="Catatan (Opsional)" error={errors.note?.message}>
          <Textarea
            id="inv-note"
            {...register("note")}
            placeholder="Tambahkan detail kualitas, kondisi simpan, atau spesifikasi barang..."
            rows={3}
            aria-invalid={Boolean(errors.note)}
          />
        </FormField>
      </section>

      {/* Tombol Aksi */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.push("/panen/inventaris")}
          disabled={isPending}
        >
          Batal
        </Button>
        <Button type="submit" disabled={isPending || isUploading}>
          {isPending ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Tambah Barang"}
        </Button>
      </div>
    </form>
  );
}
