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
} from "@/lib/config/constants";
import { INVENTORY_STORAGE_BUCKET } from "../constants";

type UseInventoryImageUploadOptions = {
  userId: string;
  /** `image_path` yang tersimpan — dikirim kembali ke database. */
  initialPath?: string | null;
  /** URL absolut untuk pratinjau (bucket privat → URL bertanda tangan). */
  initialPreviewUrl?: string | null;
};

export function useInventoryImageUpload({
  userId,
  initialPath,
  initialPreviewUrl,
}: UseInventoryImageUploadOptions) {
  const [storagePath, setStoragePath] = useState<string | null>(initialPath ?? null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialPreviewUrl ?? null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createBrowserClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  const uploadFile = useCallback(
    async (file: File) => {
      setError(null);

      // Validasi tipe
      if (
        !IMAGE_ALLOWED_TYPES.includes(file.type as (typeof IMAGE_ALLOWED_TYPES)[number])
      ) {
        setError("Hanya gambar JPEG, PNG, atau WebP yang dapat diunggah.");
        return;
      }

      setIsUploading(true);
      const localPreviewUrl = URL.createObjectURL(file);
      setPreviewUrl(localPreviewUrl);

      try {
        // Kompres gambar
        const compressed = await imageCompression(file, {
          maxWidthOrHeight: IMAGE_MAX_DIMENSION_PX,
          initialQuality: IMAGE_COMPRESSION_QUALITY,
          useWebWorker: true,
          fileType: "image/webp",
        });

        if (compressed.size > IMAGE_MAX_BYTES) {
          setError("Ukuran berkas melebihi 2 MB setelah kompres.");
          setIsUploading(false);
          return;
        }

        const ext = "webp";
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const newStoragePath = `${userId}/${fileName}`;

        // Upload ke Supabase Storage (bucket inventory-images)
        const { error: uploadError } = await supabase.storage
          .from(INVENTORY_STORAGE_BUCKET)
          .upload(newStoragePath, compressed, {
            contentType: "image/webp",
            upsert: false,
          });

        if (uploadError) {
          // Pesan ke pengguna tetap generik; alasan sebenarnya hanya ke log.
          logger.error("inventory: unggah foto gagal", {
            error: uploadError.message,
            status: uploadError.status,
            path: newStoragePath,
          });
          setError("Gambar gagal diunggah. Coba lagi.");
          setIsUploading(false);
          return;
        }

        setStoragePath(newStoragePath);
        setIsUploading(false);
      } catch (error) {
        logger.error("inventory: proses kompresi foto gagal", {
          error: error instanceof Error ? error.message : String(error),
          name: file.name,
        });
        setError("Terjadi kesalahan saat memproses gambar.");
        setIsUploading(false);
      }
    },
    [userId, supabase],
  );

  const removeImage = useCallback(() => {
    if (previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setStoragePath(null);
    setPreviewUrl(null);
    setError(null);
  }, [previewUrl]);

  return {
    storagePath,
    previewUrl,
    isUploading,
    error,
    uploadFile,
    removeImage,
  };
}
