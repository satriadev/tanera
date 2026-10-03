"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";

import { FormError, FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { clientEnv } from "@/lib/config/env";
import { createClient } from "@/lib/supabase/client";
import { forgotPasswordSchema, type ForgotPasswordInput } from "../schema";
import { authErrorMessage } from "../utils";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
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
    const supabase = createClient();

    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: new URL(
        "/auth/konfirmasi?next=/auth/ubah-password",
        clientEnv.NEXT_PUBLIC_SITE_URL,
      ).toString(),
    });

    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }

    setSentTo(values.email);
  }

  if (sentTo) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-brand p-4">
          <MailCheck
            className="mt-0.5 size-5 shrink-0 text-surface-brand-foreground"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-body-strong">Tautan reset sudah dikirim</p>
            <p className="text-sm text-muted-foreground">
              Kami mengirim tautan ke <span className="text-body-strong">{sentTo}</span>.
              Buka tautan itu untuk membuat password baru. Tautan berlaku 1 jam.
            </p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          Tidak menerima email? Periksa folder spam, atau{" "}
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="text-primary underline-offset-4 hover:underline"
          >
            kirim ulang
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormError message={formError} />

      <FormField
        id="email"
        label="Email"
        required
        help="Kami akan mengirim tautan untuk membuat password baru."
        error={errors.email?.message}
      >
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="Contoh: nama@email.com"
          aria-invalid={Boolean(errors.email)}
          {...register("email")}
        />
      </FormField>

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Mengirim…" : "Kirim tautan reset"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        <Link
          href="/auth/masuk"
          className="text-primary underline-offset-4 hover:underline"
        >
          Kembali ke halaman masuk
        </Link>
      </p>
    </form>
  );
}
