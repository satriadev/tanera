"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { signInWithGoogle } from "../server/actions";

/**
 * Masuk dengan Google.
 *
 * Ikon dibuat sebagai SVG sebaris karena Lucide tidak memuat logo merek, dan
 * CSP artefak tidak mengizinkan memuat gambar dari domain luar.
 */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.3-1.64 3.8-5.5 3.8a6 6 0 1 1 0-12c1.9 0 3.2.8 3.9 1.5l2.7-2.6A9.3 9.3 0 0 0 12 2a10 10 0 1 0 0 20c5.8 0 9.6-4 9.6-9.7 0-.7-.07-1.2-.17-1.7H12z"
      />
    </svg>
  );
}

export function GoogleButton({ next }: { next?: string | null }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);

    const result = await signInWithGoogle({ next });
    if (!result.ok) {
      setError(result.message);
      setLoading(false);
      return;
    }
    // Pindah ke halaman persetujuan Google; kembali lewat /auth/callback.
    window.location.assign(result.data.url);
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        size="lg"
        className="w-full"
        onClick={handleClick}
        disabled={loading}
      >
        <GoogleMark />
        {loading ? "Menghubungkan…" : "Lanjutkan dengan Google"}
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
