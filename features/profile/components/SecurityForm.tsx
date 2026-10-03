"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, CheckCircle2, AlertTriangle, Info, Check } from "lucide-react";

import {
  updatePasswordSchema,
  type UpdatePasswordInput,
  authErrorMessage,
} from "@/features/auth";
import { createClient } from "@/lib/supabase/client";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { FormField, FormError } from "@/components/shared/FormField";

interface SecurityFormProps {
  email: string | null;
  emailVerified: boolean;
}

export function SecurityForm({ email, emailVerified }: SecurityFormProps) {
  const router = useRouter();
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdatePasswordInput>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: {
      password: "",
      passwordConfirmation: "",
    },
    mode: "onBlur",
  });

  const onSubmit = async (data: UpdatePasswordInput) => {
    setIsPending(true);
    setGlobalError(null);
    setSuccessMessage(null);

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: data.password });

    if (error) {
      setGlobalError(authErrorMessage(error));
      setIsPending(false);
      return;
    }

    setSuccessMessage("Kata sandi akun Anda berhasil diperbarui.");
    reset();
    setIsPending(false);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Status Akun & Email Card */}
      <Card className="border-border bg-surface shadow-sm">
        <CardHeader className="border-b border-border/80 p-5 sm:p-6">
          <CardTitle className="text-lg font-bold text-foreground sm:text-xl">
            Status Autentikasi
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground sm:text-sm">
            Informasi email terdaftar dan tingkat keamanan akun Anda.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 p-5 sm:p-6 md:p-8">
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface-muted p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-primary">
                <Mail className="size-5" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Email Utama</div>
                <div className="font-mono text-sm font-semibold text-foreground">
                  {email || "Tidak ada email"}
                </div>
              </div>
            </div>

            <div>
              {emailVerified ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-primary">
                  <CheckCircle2 className="size-3.5" />
                  Email Terverifikasi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-surface-muted px-3 py-1 text-xs font-medium text-danger">
                  <AlertTriangle className="size-3.5" />
                  Belum Terverifikasi
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ubah Password Card */}
      <Card className="border-border bg-surface shadow-sm">
        <CardHeader className="border-b border-border/80 p-5 sm:p-6">
          <CardTitle className="text-lg font-bold text-foreground sm:text-xl">
            Ubah Kata Sandi
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground sm:text-sm">
            Gunakan kombinasi minimal 8 karakter dengan perpaduan huruf, angka, dan simbol
            untuk keamanan maksimal.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 sm:p-6 md:p-8">
          <FormError message={globalError} />

          {successMessage && (
            <div className="mb-6 flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm text-primary">
              <Check className="size-4 shrink-0 text-primary" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <FormField
              id="password"
              label="Kata Sandi Baru"
              required
              help="Minimal 8 karakter."
              error={errors.password?.message}
            >
              <Input
                id="password"
                type="password"
                iconLeft={KeyRound}
                placeholder="Masukkan kata sandi baru"
                autoComplete="new-password"
                invalid={!!errors.password}
                {...register("password")}
              />
            </FormField>

            <FormField
              id="passwordConfirmation"
              label="Konfirmasi Kata Sandi Baru"
              required
              error={errors.passwordConfirmation?.message}
            >
              <Input
                id="passwordConfirmation"
                type="password"
                iconLeft={KeyRound}
                placeholder="Ketik ulang kata sandi baru"
                autoComplete="new-password"
                invalid={!!errors.passwordConfirmation}
                {...register("passwordConfirmation")}
              />
            </FormField>

            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted p-3.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                Setelah mengubah kata sandi, sesi login di perangkat Anda akan tetap
                aktif. Jika merasa akun disusupi, hubungi moderator Tanera.
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-border pt-4">
              <Button
                type="submit"
                variant="primary"
                loading={isPending}
                disabled={isPending}
                className="w-full font-semibold sm:w-auto"
              >
                Simpan Kata Sandi Baru
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
