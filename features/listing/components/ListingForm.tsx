"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/RadioGroup";
import { Label } from "@/components/ui/Label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { FormField, FormError } from "@/components/shared/FormField";
import { ListingPreviewCard } from "@/components/shared/ListingPreviewCard";
import { listingFormSchema, type ListingFormInput } from "../schema";
import { TRADE_MODE_OPTIONS, LISTING_UNIT_OPTIONS } from "../constants";
import { createListing, updateListing } from "../server/actions";
import { useListingImageUpload } from "../hooks/useListingImageUpload";
import { ListingImageUploader } from "./ListingImageUploader";
import { ListingPhotoCheck } from "./ListingPhotoCheck";
import { PriceHintPanel } from "./PriceHintPanel";
import { publicStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";
import type { OwnListing } from "../types";

type Category = {
  id: string;
  name: string;
  parentId: string | null;
  defaultUnit: string;
  sortOrder: number;
};

/**
 * Form listing — dipakai untuk buat baru dan ubah.
 *
 * Fase 3.1: Satu komponen untuk baru dan ubah.
 * Panel pratinjau (ListingPreviewCard) tampil di ≥ 1024 px.
 */
export function ListingForm({
  userId,
  trustScore,
  categories,
  initialData,
}: {
  userId: string;
  /** Trust Score pemilik — hanya untuk kartu pratinjau. */
  trustScore: number;
  categories: Category[];
  /** Untuk mode ubah: data listing yang ada */
  initialData?: OwnListing;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const isEditing = Boolean(initialData);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ListingFormInput>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      title: initialData?.title ?? "",
      description: initialData?.description ?? "",
      categoryId: initialData?.categoryId ?? "",
      unit: (initialData?.unit as ListingFormInput["unit"]) ?? "kg",
      quantityAvailable: initialData?.quantityAvailable ?? undefined,
      tradeMode: (initialData?.tradeMode as ListingFormInput["tradeMode"]) ?? "sell",
      pricePerUnit: initialData?.pricePerUnit ?? undefined,
      barterReferenceValue: initialData?.barterReferenceValue ?? undefined,
      harvestDate: initialData?.harvestDate ?? "",
      imagePaths: initialData?.images.map((i) => i.storagePath) ?? [],
    },
  });

  const watchedTradeMode = watch("tradeMode");
  const watchedCategoryId = watch("categoryId");
  const watchedUnit = watch("unit");
  const watchedPricePerUnit = watch("pricePerUnit");
  const watchedTitle = watch("title");
  const watchedQty = watch("quantityAvailable");

  const showPrice = watchedTradeMode !== "barter";
  const showBarter = watchedTradeMode !== "sell";

  // Upload gambar
  const {
    images,
    uploadedPaths,
    isUploading,
    globalError,
    canAddMore,
    uploadFiles,
    removeImage,
  } = useListingImageUpload({
    userId,
    initialPaths: initialData?.images.map((i) => i.storagePath) ?? [],
  });

  // Sinkron imagePaths ke RHF
  useEffect(() => {
    setValue("imagePaths", uploadedPaths, { shouldValidate: false });
  }, [uploadedPaths, setValue]);

  // Saat kategori berubah, saran satuan dari defaultUnit
  function handleCategoryChange(catId: string) {
    setValue("categoryId", catId);
    const cat = categories.find((c) => c.id === catId);
    if (cat) {
      setValue("unit", cat.defaultUnit as ListingFormInput["unit"]);
    }
  }

  // Kelompokkan kategori jadi pohon
  const parentCategories = categories.filter((c) => !c.parentId);
  const subCategoryMap: Record<string, Category[]> = {};
  for (const c of categories) {
    if (c.parentId) {
      if (!subCategoryMap[c.parentId]) subCategoryMap[c.parentId] = [];
      subCategoryMap[c.parentId].push(c);
    }
  }

  async function onSubmit(data: ListingFormInput) {
    setFormError(null);

    if (isUploading) {
      setFormError("Tunggu sampai semua foto selesai diunggah.");
      return;
    }

    if (uploadedPaths.length === 0) {
      setFormError("Minimal satu foto diperlukan.");
      return;
    }

    startTransition(async () => {
      if (isEditing && initialData) {
        const result = await updateListing(initialData.id, data);
        if (result.ok) {
          toast.success("Listing berhasil diperbarui");
          router.push("/panen");
        } else {
          if (result.fieldErrors) {
            for (const [field, messages] of Object.entries(result.fieldErrors)) {
              setError(field as keyof ListingFormInput, {
                message: messages?.[0] ?? "Tidak valid",
              });
            }
          }
          setFormError(result.message);
        }
      } else {
        const result = await createListing(data);
        if (result.ok) {
          toast.success("Listing berhasil ditambahkan");
          router.push("/panen");
        } else {
          if (result.fieldErrors) {
            for (const [field, messages] of Object.entries(result.fieldErrors)) {
              setError(field as keyof ListingFormInput, {
                message: messages?.[0] ?? "Tidak valid",
              });
            }
          }
          setFormError(result.message);
        }
      }
    });
  }

  // Data untuk pratinjau
  const selectedCategory = categories.find((c) => c.id === watchedCategoryId);
  const previewData = {
    id: initialData?.id ?? "preview",
    title: watchedTitle || "Judul panen Anda",
    categoryName: selectedCategory?.name ?? "Kategori",
    unit: watchedUnit || "kg",
    quantityAvailable: Number.isFinite(watchedQty) ? watchedQty : 0,
    tradeMode: watchedTradeMode,
    // Field angka yang masih kosong bernilai NaN (valueAsNumber), bukan null.
    pricePerUnit:
      showPrice && Number.isFinite(watchedPricePerUnit)
        ? (watchedPricePerUnit ?? null)
        : null,
    areaLabel: "Lokasi Anda",
    distanceM: 0,
    supplierName: "Anda",
    supplierTrustScore: trustScore,
    imagePath: publicStorageUrl(STORAGE_BUCKETS.listingImages, uploadedPaths[0]),
  };

  return (
    <div className="flex gap-8 xl:gap-12">
      {/* Form utama */}
      <form
        id="listing-form"
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-2xl space-y-8"
        noValidate
      >
        <FormError message={formError} />

        {/* Grup: Informasi Dasar */}
        <section aria-labelledby="section-info" className="space-y-4">
          <h2 id="section-info" className="text-h3">
            Informasi Panen
          </h2>

          <FormField
            id="title"
            label="Judul panen"
            required
            error={errors.title?.message}
          >
            <Input
              id="title"
              placeholder="contoh: Cabai Merah Segar Panen Hari Ini"
              aria-describedby={errors.title ? "title-error" : undefined}
              {...register("title")}
            />
          </FormField>

          <FormField
            id="description"
            label="Deskripsi"
            help="Jelaskan kondisi, cara budidaya, atau keunggulan panen Anda."
            error={errors.description?.message}
          >
            <Textarea
              id="description"
              placeholder="contoh: Cabai hidroponik, bebas pestisida, segar dipanen pagi hari..."
              rows={4}
              {...register("description")}
            />
          </FormField>

          <FormField
            id="categoryId"
            label="Kategori"
            required
            error={errors.categoryId?.message}
          >
            <Select value={watchedCategoryId} onValueChange={handleCategoryChange}>
              <SelectTrigger id="categoryId" aria-required="true">
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                {parentCategories.map((parent) => (
                  <div key={parent.id}>
                    <div className="px-2 py-1.5 text-label text-muted-foreground">
                      {parent.name}
                    </div>
                    {/* Subkategori */}
                    {subCategoryMap[parent.id]?.map((sub) => (
                      <SelectItem key={sub.id} value={sub.id}>
                        &nbsp;&nbsp;{sub.name}
                      </SelectItem>
                    ))}
                    {/* Jika tidak ada subkategori, tampilkan parent langsung */}
                    {!subCategoryMap[parent.id]?.length && (
                      <SelectItem value={parent.id}>{parent.name}</SelectItem>
                    )}
                  </div>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              id="quantityAvailable"
              label="Kuantitas tersedia"
              required
              error={errors.quantityAvailable?.message}
            >
              <Input
                id="quantityAvailable"
                type="number"
                min={1}
                placeholder="contoh: 10"
                {...register("quantityAvailable", { valueAsNumber: true })}
              />
            </FormField>

            <FormField id="unit" label="Satuan" required error={errors.unit?.message}>
              <Select
                value={watchedUnit}
                onValueChange={(val) => setValue("unit", val as ListingFormInput["unit"])}
              >
                <SelectTrigger id="unit" aria-required="true">
                  <SelectValue placeholder="Satuan" />
                </SelectTrigger>
                <SelectContent>
                  {LISTING_UNIT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField
            id="harvestDate"
            label="Tanggal panen"
            help="Kosongkan bila belum diketahui."
            error={errors.harvestDate?.message}
          >
            <Input id="harvestDate" type="date" {...register("harvestDate")} />
          </FormField>
        </section>

        {/* Grup: Tipe Transaksi & Harga */}
        <section aria-labelledby="section-harga" className="space-y-4">
          <h2 id="section-harga" className="text-h3">
            Tipe Transaksi &amp; Harga
          </h2>

          <FormField
            id="tradeMode"
            label="Tipe transaksi"
            required
            error={errors.tradeMode?.message}
          >
            <RadioGroup
              value={watchedTradeMode}
              onValueChange={(val) =>
                setValue("tradeMode", val as ListingFormInput["tradeMode"])
              }
              className="space-y-2"
            >
              {TRADE_MODE_OPTIONS.map((opt) => (
                <div key={opt.value} className="flex items-center gap-3">
                  <RadioGroupItem id={`trade-${opt.value}`} value={opt.value} />
                  <Label
                    htmlFor={`trade-${opt.value}`}
                    className="cursor-pointer font-normal"
                  >
                    {opt.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </FormField>

          {showPrice && (
            <FormField
              id="pricePerUnit"
              label={`Harga per ${watchedUnit || "satuan"} (Rp)`}
              required
              help="Masukkan harga dalam rupiah utuh. contoh: 48000"
              error={errors.pricePerUnit?.message}
            >
              <Input
                id="pricePerUnit"
                type="number"
                min={1}
                step={1}
                placeholder="contoh: 48000"
                {...register("pricePerUnit", { valueAsNumber: true })}
              />
            </FormField>
          )}

          {showBarter && (
            <FormField
              id="barterReferenceValue"
              label={`Nilai acuan per ${watchedUnit || "satuan"} (Rp)`}
              required
              help="Nilai ini TIDAK ditampilkan publik — hanya dipakai Fair-Trade Arbiter untuk menilai keseimbangan barter."
              error={errors.barterReferenceValue?.message}
            >
              <Input
                id="barterReferenceValue"
                type="number"
                min={1}
                step={1}
                placeholder="contoh: 48000"
                {...register("barterReferenceValue", { valueAsNumber: true })}
              />
            </FormField>
          )}

          {/* Panel estimasi harga — MKT-05/MKT-06 */}
          <PriceHintPanel
            categoryId={watchedCategoryId || null}
            unit={watchedUnit || null}
            pricePerUnit={watchedPricePerUnit ?? null}
            tradeMode={watchedTradeMode || null}
          />
        </section>

        {/* Grup: Foto */}
        <section aria-labelledby="section-foto" className="space-y-4">
          <h2 id="section-foto" className="text-h3">
            Foto Panen
          </h2>

          <FormField
            id="imagePaths"
            label="Foto"
            required
            error={errors.imagePaths?.message as string | undefined}
          >
            <ListingImageUploader
              images={images}
              canAddMore={canAddMore}
              globalError={globalError}
              isUploading={isUploading}
              onFilesSelected={uploadFiles}
              onRemove={removeImage}
            />
          </FormField>

          {/* MKT-15 — opsional, tidak menghalangi penyimpanan. */}
          {uploadedPaths[0] && !isUploading ? (
            <ListingPhotoCheck
              imagePath={uploadedPaths[0]}
              title={watchedTitle ?? ""}
              categoryId={watchedCategoryId || null}
              description={watch("description") ?? ""}
              onUseDescription={(text) =>
                setValue("description", text, { shouldDirty: true, shouldValidate: true })
              }
            />
          ) : null}
        </section>

        {/* Tombol aksi */}
        <div className="flex gap-3 pt-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isPending || isUploading}
            className="flex-1 sm:flex-none"
          >
            {isPending ? "Menyimpan..." : isEditing ? "Simpan perubahan" : "Tambah panen"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => router.back()}
            disabled={isPending}
          >
            Batal
          </Button>
        </div>
      </form>

      {/* Pratinjau — hanya ≥ 1024 px */}
      <aside className="hidden lg:block lg:w-72 xl:w-80" aria-label="Pratinjau listing">
        <div className="sticky top-6">
          <p className="mb-3 text-caption text-muted-foreground">Pratinjau</p>
          <ListingPreviewCard listing={previewData} href={null} />
        </div>
      </aside>
    </div>
  );
}
