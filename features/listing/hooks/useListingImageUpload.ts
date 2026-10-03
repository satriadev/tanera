"use client";

import { useState, useCallback } from "react";
import imageCompression from "browser-image-compression";

import { createBrowserClient } from "@supabase/ssr";
import { clientEnv } from "@/lib/config/env";
import { logger } from "@/lib/logger";
import {
  IMAGE_MAX_DIMENSION_PX,
  IMAGE_COMPRESSION_QUALITY,
  IMAGE_MAX_BYTES,
  IMAGE_ALLOWED_TYPES,
  LISTING_MAX_IMAGES,
} from "@/lib/config/constants";

export type UploadedImage = {
  /** ID sementara untuk React key */
  localId: string;
  /** Path di storage: <user_id>/<nama_berkas> */
  storagePath: string;
  /** URL blob untuk pratinjau lokal */
  previewUrl: string;
  /** Status upload */
  status: "uploading" | "done" | "error";
  errorMessage?: string;
};

type UseListingImageUploadOptions = {
  userId: string;
  /** imagePaths yang sudah ada (saat ubah listing) */
  initialPaths?: string[];
};

/**
 * Hook untuk mengelola upload foto listing.
 *
 * Fitur:
 *   - Kompres ke sisi terpanjang IMAGE_MAX_DIMENSION_PX
 *   - Validasi tipe (JPEG/PNG/WebP) dan ukuran (maks IMAGE_MAX_BYTES)
 *   - Upload ke bucket listing-images/<user_id>/<nama>
 *   - Pratinjau, hapus, urutkan ulang
 *   - Batas LISTING_MAX_IMAGES foto
 */
export function useListingImageUpload({
  userId,
  initialPaths = [],
}: UseListingImageUploadOptions) {
  const [images, setImages] = useState<UploadedImage[]>(() =>
    initialPaths.map((path) => ({
      localId: path,
      storagePath: path,
      previewUrl: path, // URL publik atau storage-path saja untuk inisial
      status: "done" as const,
    })),
  );

  const [globalError, setGlobalError] = useState<string | null>(null);

  const supabase = createBrowserClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  /** Path-path yang sudah selesai diupload — dipakai untuk form value */
  const uploadedPaths = images
    .filter((img) => img.status === "done")
    .map((img) => img.storagePath);

  /** Apakah masih ada upload yang berjalan */
  const isUploading = images.some((img) => img.status === "uploading");

  const uploadFiles = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      setGlobalError(null);

      // Cek batas maksimal foto
      const remaining = LISTING_MAX_IMAGES - images.length;
      if (remaining <= 0) {
        setGlobalError(`Maksimum ${LISTING_MAX_IMAGES} foto per listing.`);
        return;
      }

      const filesToProcess = fileArray.slice(0, remaining);

      for (const file of filesToProcess) {
        // Validasi tipe
        if (
          !IMAGE_ALLOWED_TYPES.includes(file.type as (typeof IMAGE_ALLOWED_TYPES)[number])
        ) {
          setGlobalError("Hanya gambar JPEG, PNG, atau WebP yang dapat diunggah.");
          continue;
        }

        const localId = `${Date.now()}-${Math.random()}`;

        // Tambah placeholder uploading
        const previewUrl = URL.createObjectURL(file);
        setImages((prev) => [
          ...prev,
          { localId, storagePath: "", previewUrl, status: "uploading" },
        ]);

        try {
          // Kompres gambar
          const compressed = await imageCompression(file, {
            maxWidthOrHeight: IMAGE_MAX_DIMENSION_PX,
            initialQuality: IMAGE_COMPRESSION_QUALITY,
            useWebWorker: true,
            fileType: "image/webp",
          });

          // Cek ukuran setelah kompres
          if (compressed.size > IMAGE_MAX_BYTES) {
            setImages((prev) =>
              prev.map((img) =>
                img.localId === localId
                  ? {
                      ...img,
                      status: "error",
                      errorMessage: "Ukuran berkas melebihi 2 MB setelah kompres.",
                    }
                  : img,
              ),
            );
            continue;
          }

          // Nama file unik
          const ext = "webp";
          const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
          const storagePath = `${userId}/${fileName}`;

          // Upload ke Supabase Storage
          const { error: uploadError } = await supabase.storage
            .from("listing-images")
            .upload(storagePath, compressed, {
              contentType: "image/webp",
              upsert: false,
            });

          if (uploadError) {
            // Pesan ke pengguna tetap generik; alasan sebenarnya hanya ke log.
            logger.error("listing: unggah foto gagal", {
              error: uploadError.message,
              status: uploadError.status,
              path: storagePath,
            });
            setImages((prev) =>
              prev.map((img) =>
                img.localId === localId
                  ? {
                      ...img,
                      status: "error",
                      errorMessage: "Gambar gagal diunggah. Coba lagi.",
                    }
                  : img,
              ),
            );
            continue;
          }

          // Sukses
          setImages((prev) =>
            prev.map((img) =>
              img.localId === localId ? { ...img, storagePath, status: "done" } : img,
            ),
          );
        } catch (error) {
          logger.error("listing: proses kompresi foto gagal", {
            error: error instanceof Error ? error.message : String(error),
            name: file.name,
          });
          setImages((prev) =>
            prev.map((img) =>
              img.localId === localId
                ? {
                    ...img,
                    status: "error",
                    errorMessage: "Terjadi kesalahan saat memproses gambar.",
                  }
                : img,
            ),
          );
        }
      }
    },
    [images, userId, supabase],
  );

  const removeImage = useCallback((localId: string) => {
    setImages((prev) => {
      const img = prev.find((i) => i.localId === localId);
      if (img?.previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(img.previewUrl);
      }
      return prev.filter((i) => i.localId !== localId);
    });
  }, []);

  const reorderImages = useCallback((from: number, to: number) => {
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const canAddMore = images.length < LISTING_MAX_IMAGES;

  return {
    images,
    uploadedPaths,
    isUploading,
    globalError,
    canAddMore,
    uploadFiles,
    removeImage,
    reorderImages,
  };
}
