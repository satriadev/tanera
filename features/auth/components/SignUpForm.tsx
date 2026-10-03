"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { FormError, FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Separator } from "@/components/ui/Separator";
import { clientEnv } from "@/lib/config/env";
import { createClient } from "@/lib/supabase/client";
import { GoogleButton } from "./GoogleButton";
import { signUpSchema, type SignUpInput } from "../schema";
import { authErrorMessage } from "../utils";

export function SignUpForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: "",
      password: "",
      passwordConfirmation: "",
      acceptTerms: false,
    },
  });

  async function onSubmit(values: SignUpInput) {
    setFormError(null);
    const supabase = createClient();

    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        // Tautan verifikasi mengarah ke route handler kita, yang menukar
        // token lalu mengarahkan ke onboarding.
        emailRedirectTo: new URL(
          "/auth/konfirmasi?next=/onboarding",
          clientEnv.NEXT_PUBLIC_SITE_URL,
        ).toString(),
      },
    });

    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }

    router.push("/auth/daftar/berhasil");
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormError message={formError} />

        <FormField id="email" label="Email" required error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Contoh: nama@email.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
        </FormField>

        <FormField
          id="password"
          label="Password"
          required
          help="Minimal 8 karakter."
          error={errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
        </FormField>

        <FormField
          id="passwordConfirmation"
          label="Ulangi password"
          required
          error={errors.passwordConfirmation?.message}
        >
          <Input
            id="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.passwordConfirmation)}
            {...register("passwordConfirmation")}
          />
        </FormField>

        <div className="space-y-1.5">
          <div className="flex items-start gap-2.5">
            {/* Checkbox Radix adalah input terkendali, jadi dipasang lewat
                Controller — bukan `register` + `watch`. */}
            <Controller
              control={control}
              name="acceptTerms"
              render={({ field }) => (
                <Checkbox
                  id="acceptTerms"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  onBlur={field.onBlur}
                  className="mt-0.5"
                />
              )}
            />
            <label htmlFor="acceptTerms" className="text-sm">
              Saya menyetujui{" "}
              <Link
                href="/legal/ketentuan"
                className="text-primary underline-offset-4 hover:underline"
              >
                ketentuan layanan
              </Link>{" "}
              dan{" "}
              <Link
                href="/legal/privasi"
                className="text-primary underline-offset-4 hover:underline"
              >
                kebijakan privasi
              </Link>{" "}
              Tanera.
            </label>
          </div>
          {errors.acceptTerms ? (
            <p className="text-sm text-danger">{errors.acceptTerms.message}</p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Mendaftar…" : "Daftar"}
        </Button>
      </form>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-caption text-muted-foreground">atau</span>
        <Separator className="flex-1" />
      </div>

      <GoogleButton next="/onboarding" />

      <p className="text-center text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link
          href="/auth/masuk"
          className="text-primary underline-offset-4 hover:underline"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
