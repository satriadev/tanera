"use client";

import { useRef, useId } from "react";
import { ImagePlus, Trash2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { LISTING_MAX_IMAGES } from "@/lib/config/constants";
import type { UploadedImage } from "../hooks/useListingImageUpload";

/**
 * Komponen slot upload foto listing.
 *
 * Menampilkan foto yang sudah diupload beserta state memuat/error,
 * tombol hapus, dan tombol tambah (bila belum maks).
 */
export function ListingImageUploader({
  images,
  canAddMore,
  globalError,
  isUploading,
  onFilesSelected,
  onRemove,
}: {
  images: UploadedImage[];
  canAddMore: boolean;
  globalError: string | null;
  isUploading: boolean;
  onFilesSelected: (files: FileList) => void;
  onRemove: (localId: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {images.map((img) => (
          <ImageTile key={img.localId} image={img} onRemove={onRemove} />
        ))}

        {canAddMore && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className={cn(
              "flex h-24 w-24 flex-col items-center justify-center gap-1",
              "rounded-md border-2 border-dashed border-border-strong bg-surface",
              "text-caption text-muted-foreground",
              "transition-colors hover:border-primary hover:bg-surface-muted",
              "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
            aria-label="Tambah foto"
          >
            <ImagePlus className="size-5" aria-hidden="true" />
            <span>Tambah</span>
          </button>
        )}
      </div>

      {/* Input tersembunyi */}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        aria-label="Unggah foto listing"
        onChange={(e) => {
          if (e.target.files) {
            onFilesSelected(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {globalError && (
        <p className="flex items-center gap-1.5 text-sm text-danger" role="alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {globalError}
        </p>
      )}

      <p className="text-caption text-muted-foreground">
        Maks. {LISTING_MAX_IMAGES} foto · JPEG, PNG, atau WebP · Maks. 2 MB per foto
        (dikompres otomatis)
      </p>
    </div>
  );
}

function ImageTile({
  image,
  onRemove,
}: {
  image: UploadedImage;
  onRemove: (localId: string) => void;
}) {
  return (
    <div className="group relative h-24 w-24 overflow-hidden rounded-md border border-border">
      {image.status === "uploading" ? (
        <div className="flex h-full w-full items-center justify-center bg-surface-muted">
          <div
            className="size-5 animate-spin rounded-full border-2 border-border border-t-primary"
            aria-label="Mengunggah"
          />
        </div>
      ) : image.status === "error" ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-danger-soft p-2 text-center">
          <AlertCircle className="size-4 text-danger" aria-hidden="true" />
          <span className="text-caption text-danger">
            {image.errorMessage ?? "Gagal"}
          </span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.previewUrl}
          alt="Foto listing"
          className="h-full w-full object-cover"
          draggable={false}
        />
      )}

      <Button
        type="button"
        variant="danger"
        size="sm"
        className="absolute right-1 top-1 size-6 p-0 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
        onClick={() => onRemove(image.localId)}
        aria-label="Hapus foto ini"
      >
        <Trash2 className="size-3" aria-hidden="true" />
      </Button>
    </div>
  );
}
