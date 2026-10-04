"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { FormError, FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

import { forgotPasswordSchema, type ForgotPasswordInput } from "../schema";
import { resendVerification } from "../server/actions";

/**
 * Kirim ulang tautan verifikasi. Email diketik ulang — tidak dibawa lewat
 * URL, karena data pribadi tidak boleh ada di query string.
 */
export function ResendVerificationForm() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    setFormError(null);
    const result = await resendVerification(values);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Bila email tersebut terdaftar dan belum diverifikasi, tautan baru sudah dikirim.
        Periksa juga folder spam.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      <FormError message={formError} />
      <FormField
        id="email-ulang"
        label="Belum menerima email?"
        help="Masukkan email yang Anda daftarkan untuk mengirim ulang tautan."
        error={errors.email?.message}
      >
        <Input
          id="email-ulang"
          type="email"
          autoComplete="email"
          invalid={Boolean(errors.email)}
          {...register("email")}
        />
      </FormField>
      <Button
        type="submit"
        variant="secondary"
        block
        loading={isSubmitting}
        disabled={isSubmitting}
      >
        Kirim Ulang Tautan
      </Button>
    </form>
  );
}
