"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, SendHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { IMAGE_ALLOWED_TYPES } from "@/lib/config/constants";
import { ERROR_MESSAGES } from "@/lib/errors";

import { compressImage } from "../utils";

/**
 * Kotak tulis pesan.
 *
 * Enter mengirim, Shift+Enter baris baru — kebiasaan aplikasi pesan. Di
 * ponsel tombol kirim tetap ada karena papan ketik virtual tidak selalu
 * menampilkan Enter sebagai "kirim".
 */
export function ChatComposer({
  onSend,
  disabled = false,
}: {
  onSend: (input: { body: string; image: string | null }) => void;
  disabled?: boolean;
}) {
  const [body, setBody] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canSend = !disabled && !compressing && (body.trim().length > 0 || image !== null);

  async function pickImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    setCompressing(true);
    const result = await compressImage(file);
    setCompressing(false);
    if (fileRef.current) fileRef.current.value = "";
    if (!result.ok) {
      setError(ERROR_MESSAGES[result.code]);
      return;
    }
    setImage(result.dataUrl);
  }

  function send() {
    if (!canSend) return;
    onSend({ body: body.trim(), image });
    setBody("");
    setImage(null);
    setError(null);
  }

  return (
    <div className="pb-safe space-y-2 border-t border-border bg-surface p-3 sm:p-4">
      {image ? (
        <div className="relative w-max">
          <Image
            src={image}
            alt="Pratinjau gambar yang akan dikirim"
            width={96}
            height={96}
            unoptimized
            className="size-24 rounded-md border border-border object-cover"
          />
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label="Hapus gambar"
            className="absolute -right-3 -top-3 rounded-full"
            onClick={() => setImage(null)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex items-end gap-2">
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_ALLOWED_TYPES.join(",")}
          className="sr-only"
          id="lampiran-obrolan"
          onChange={(event) => void pickImage(event.target.files?.[0])}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Lampirkan gambar"
          className="shrink-0"
          disabled={disabled || compressing}
          loading={compressing}
          onClick={() => fileRef.current?.click()}
        >
          {compressing ? null : <ImagePlus aria-hidden="true" />}
        </Button>

        <label htmlFor="tulis-pesan" className="sr-only">
          Tulis pesan
        </label>
        <Textarea
          id="tulis-pesan"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              send();
            }
          }}
          placeholder="Tulis pesan…"
          rows={1}
          maxLength={2000}
          disabled={disabled}
          className="max-h-32 min-h-control resize-none"
        />

        <Button
          size="icon"
          aria-label="Kirim pesan"
          className="shrink-0"
          disabled={!canSend}
          onClick={send}
        >
          <SendHorizontal aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
