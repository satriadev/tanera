"use client";

import { useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Camera, Image as ImageIcon, ScanLine, AlertCircle, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { DiagnosisMode } from "../schema";

/**
 * Komponen pemindai Plant Doctor.
 *
 * - Dua mode: diagnosis penyakit / cek kualitas panen (DOC-02)
 * - Foto dari kamera atau galeri (DOC-01)
 * - Kompres klien (1600 px, JPEG 0.8), unggah ke plant-scans/<user_id>/...
 * - Lalu panggil POST /api/ai/plant-doctor
 * - Kamera ditolak/tak ada → pesan + jalur galeri (DOC-01)
 * SPEC.md §2.6, Fase 10.1.
 */

type ScannerProps = {
  userId: string;
};

type ScannerStatus =
  "idle" | "compressing" | "uploading" | "analyzing" | "done" | "error";

const MODE_LABELS: Record<DiagnosisMode, { label: string; description: string }> = {
  disease: {
    label: "Diagnosis Penyakit",
    description:
      "Foto tanaman yang menunjukkan gejala untuk mengetahui kemungkinan penyakitnya.",
  },
  harvest_quality: {
    label: "Cek Kualitas Panen",
    description: "Foto hasil panen untuk menilai kelayakan jual dan cara penyimpanan.",
  },
};

export function PlantDoctorScanner({ userId }: ScannerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<DiagnosisMode>("disease");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [contextText, setContextText] = useState("");

  const handleFileSelect = useCallback((file: File) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setErrorMessage("Hanya gambar JPEG, PNG, atau WebP yang dapat diunggah.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("Gambar terlalu besar. Coba pilih gambar yang lebih kecil.");
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  }, []);

  const handleGalleryChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFileSelect(file);
    },
    [handleFileSelect],
  );

  const handleCameraChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFileSelect(file);
    },
    [handleFileSelect],
  );

  const clearSelection = useCallback(() => {
    setPreviewUrl(null);
    setSelectedFile(null);
    setErrorMessage(null);
    setStatus("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!selectedFile) return;

    setStatus("compressing");
    setErrorMessage(null);

    try {
      // Kompres klien ke sisi terpanjang 1600 px, JPEG 0.8
      const compressedFile = await compressImage(selectedFile, 1600, 0.8);

      setStatus("uploading");

      // Unggah ke bucket plant-scans/<user_id>/...
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
      const imagePath = `${userId}/${fileName}`;

      // Gunakan Supabase client-side untuk unggah (bucket privat)
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();

      const { error: uploadError } = await supabase.storage
        .from("plant-scans")
        .upload(imagePath, compressedFile, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadError) {
        throw new Error("Gambar gagal diunggah. Coba lagi.");
      }

      setStatus("analyzing");

      // Parse konteks opsional
      const contextInput = contextText.trim()
        ? { symptoms: contextText.trim() }
        : undefined;

      // Panggil route handler
      const response = await fetch("/api/ai/plant-doctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, imagePath, context: contextInput }),
      });

      const result = (await response.json()) as {
        ok: boolean;
        diagnosisId?: string;
        code?: string;
        message?: string;
      };

      if (!result.ok) {
        const msg =
          result.code === "RATE_LIMITED"
            ? "Terlalu banyak permintaan. Coba lagi beberapa saat lagi."
            : (result.message ?? "Diagnosis gagal. Coba lagi atau tanyakan ke warga.");
        throw new Error(msg);
      }

      setStatus("done");
      router.push(`/dokter-tanaman/${result.diagnosisId}`);
    } catch (err) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.",
      );
    }
  }, [selectedFile, userId, mode, contextText, router]);

  const isPending =
    status === "compressing" || status === "uploading" || status === "analyzing";

  const pendingLabel =
    status === "compressing"
      ? "Memproses gambar…"
      : status === "uploading"
        ? "Mengunggah gambar…"
        : "Memeriksa…";

  return (
    <div className="space-y-5">
      {/* Pemilih mode */}
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-foreground">
          Mode pemeriksaan
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(["disease", "harvest_quality"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                "flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors",
                mode === m
                  ? "border-primary bg-surface-brand text-primary"
                  : "border-border bg-surface text-foreground hover:border-primary/50",
              )}
              aria-pressed={mode === m}
              id={`mode-${m}`}
            >
              <span className="text-sm font-medium">{MODE_LABELS[m].label}</span>
              <span className="text-caption text-muted-foreground">
                {MODE_LABELS[m].description}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      {/* Area foto */}
      {!previewUrl ? (
        <div className="space-y-3">
          <p className="text-sm font-medium text-foreground">Foto tanaman</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            {/* Kamera */}
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex flex-1 flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-surface py-6 transition-colors hover:border-primary/50 hover:bg-surface-brand"
            >
              <Camera className="size-6 text-muted-foreground" aria-hidden="true" />
              <span className="text-sm text-muted-foreground">Ambil foto</span>
            </button>

            {/* Galeri */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-1 flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-surface py-6 transition-colors hover:border-primary/50 hover:bg-surface-brand"
            >
              <ImageIcon className="size-6 text-muted-foreground" aria-hidden="true" />
              <span className="text-sm text-muted-foreground">Pilih dari galeri</span>
            </button>
          </div>

          {/* Input tersembunyi */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleGalleryChange}
            className="sr-only"
            id="gallery-input"
            aria-label="Pilih gambar dari galeri"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleCameraChange}
            className="sr-only"
            id="camera-input"
            aria-label="Ambil foto dari kamera"
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-lg bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Pratinjau gambar yang dipilih"
              className="max-h-64 w-full object-contain"
            />
            <button
              type="button"
              onClick={clearSelection}
              className="absolute right-2 top-2 rounded-full bg-surface/90 p-1 shadow-sm hover:bg-surface"
              aria-label="Hapus gambar"
            >
              <X className="size-4 text-foreground" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Konteks opsional (DOC-04) */}
      <div className="space-y-1">
        <label htmlFor="context-input" className="text-sm text-muted-foreground">
          Keterangan tambahan (opsional)
        </label>
        <textarea
          id="context-input"
          value={contextText}
          onChange={(e) => setContextText(e.target.value)}
          placeholder="Contoh: Cabai rawit, 3 bulan, daun menguning dari tepi"
          maxLength={500}
          rows={2}
          className="w-full resize-none rounded-md border border-border bg-surface px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {/* Pesan error */}
      {errorMessage ? (
        <div className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {/* Tombol periksa */}
      <Button
        block
        disabled={!selectedFile || isPending}
        loading={isPending}
        onClick={handleSubmit}
        id="submit-scan-btn"
      >
        <ScanLine className="size-4" aria-hidden="true" />
        {isPending ? pendingLabel : "Periksa Sekarang"}
      </Button>
    </div>
  );
}

/**
 * Kompres gambar ke sisi terpanjang `maxSize` px dengan kualitas JPEG `quality`.
 */
async function compressImage(
  file: File,
  maxSize: number,
  quality: number,
): Promise<File> {
  try {
    const { default: imageCompression } = await import("browser-image-compression");
    return await imageCompression(file, {
      maxWidthOrHeight: maxSize,
      initialQuality: quality,
      fileType: "image/jpeg",
      useWebWorker: true,
    });
  } catch {
    // Jika kompresi gagal, kembalikan file asli
    return file;
  }
}
