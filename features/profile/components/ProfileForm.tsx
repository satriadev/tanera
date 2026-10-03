"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { User, Phone, AtSign, Calendar, Check, Award, Info } from "lucide-react";

import { updateProfileSchema, type UpdateProfileInput } from "../schema";
import { updateProfile } from "../server/actions";
import { PROFILE_CATEGORIES } from "../constants";
import type { UserProfileDetail } from "../types";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { FormField, FormError } from "@/components/shared/FormField";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";

interface ProfileFormProps {
  profile: UserProfileDetail;
}

function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfileForm({ profile }: ProfileFormProps) {
  const router = useRouter();
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: profile.fullName,
      bio: profile.bio ?? "",
      phone: profile.phone ?? "",
      interestedCategories: profile.interestedCategories ?? [],
    },
    mode: "onBlur",
  });

  const selectedCategories = useWatch({ control, name: "interestedCategories" }) ?? [];
  const bioValue = useWatch({ control, name: "bio" }) ?? "";

  const toggleCategory = (catId: string) => {
    const current = selectedCategories || [];
    if (current.includes(catId)) {
      setValue(
        "interestedCategories",
        current.filter((id) => id !== catId),
        { shouldDirty: true },
      );
    } else {
      setValue("interestedCategories", [...current, catId], { shouldDirty: true });
    }
  };

  const onSubmit = async (data: UpdateProfileInput) => {
    setIsPending(true);
    setGlobalError(null);
    setSuccessMessage(null);

    const result = await updateProfile(data);

    if (result.ok) {
      setSuccessMessage("Profil Anda berhasil diperbarui.");
      router.refresh();
      setIsPending(false);
    } else {
      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([field, messages]) => {
          if (messages && messages.length > 0) {
            setError(field as keyof UpdateProfileInput, {
              type: "server",
              message: messages[0],
            });
          }
        });
      }
      setGlobalError(result.message);
      setIsPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Kartu Profil Atas */}
      <Card className="border-border bg-surface shadow-sm">
        <CardContent className="p-5 sm:p-6 md:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Avatar className="size-20 border-2 border-border sm:size-24">
              {profile.avatarUrl ? (
                <AvatarImage src={profile.avatarUrl} alt={profile.fullName} />
              ) : null}
              <AvatarFallback className="bg-brand-50 text-2xl font-semibold text-primary">
                {initials(profile.fullName)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {profile.fullName}
                </h2>
                <span className="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {profile.role === "moderator" ? "Moderator" : "Warga Tanera"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                <span className="flex items-center gap-1 font-mono">
                  <AtSign className="size-3.5 text-primary" />
                  {profile.username}
                </span>
                <span className="flex items-center gap-1">
                  <Award className="size-3.5 text-primary" />
                  Trust Score: {profile.trustScore}/100
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="size-3.5" />
                  Bergabung {formatDate(profile.createdAt)}
                </span>
              </div>

              <p className="pt-1 text-xs text-muted-foreground">
                Tautan publik:{" "}
                <span className="font-mono text-muted-foreground">
                  tanera.id/profil/{profile.username}
                </span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Formulir Ubah Profil */}
      <Card className="border-border bg-surface shadow-sm">
        <CardHeader className="border-b border-border/80 p-5 sm:p-6">
          <CardTitle className="text-lg font-bold text-foreground sm:text-xl">
            Informasi Pribadi
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground sm:text-sm">
            Perbarui data identitas diri dan preferensi pangan yang Anda minati.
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

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Nama Lengkap */}
              <FormField
                id="fullName"
                label="Nama Lengkap"
                required
                error={errors.fullName?.message}
              >
                <Input
                  id="fullName"
                  iconLeft={User}
                  placeholder="Nama lengkap Anda"
                  autoComplete="name"
                  invalid={!!errors.fullName}
                  {...register("fullName")}
                />
              </FormField>

              {/* Nomor Telepon / WA */}
              <FormField
                id="phone"
                label="Nomor Telepon / WhatsApp"
                help="Dipakai untuk koordinasi pengantaran pesanan transaksi."
                error={errors.phone?.message}
              >
                <Input
                  id="phone"
                  iconLeft={Phone}
                  placeholder="Contoh: 08123456789"
                  type="tel"
                  autoComplete="tel"
                  invalid={!!errors.phone}
                  {...register("phone")}
                />
              </FormField>
            </div>

            {/* Bio / Deskripsi Diri */}
            <FormField
              id="bio"
              label="Bio Singkat"
              help={`Ceritakan tentang kebun, minat pangan, atau pengalaman bertanam Anda (${bioValue.length}/300 karakter).`}
              error={errors.bio?.message}
            >
              <Textarea
                id="bio"
                rows={3}
                placeholder="Saya pegiat urban farming dengan fokus sayur daun hidroponik di pekarangan rumah..."
                invalid={!!errors.bio}
                {...register("bio")}
              />
            </FormField>

            {/* Kategori Minat Pangan */}
            <div className="space-y-2.5 pt-2">
              <label className="flex items-center justify-between text-sm font-semibold text-foreground">
                <span>Kategori Panen yang Diminati</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {selectedCategories.length} terpilih
                </span>
              </label>
              <p className="text-xs text-muted-foreground">
                Pilih hasil bumi atau komoditas yang paling Anda cari untuk mempermudah
                rekomendasi di katalog.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {PROFILE_CATEGORIES.map((cat) => {
                  const isSelected = selectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                        isSelected
                          ? "bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/20"
                          : "border border-border bg-surface-muted text-foreground hover:bg-surface-muted/80",
                      )}
                    >
                      {isSelected && <Check className="size-3" />}
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Catatan Privasi */}
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted p-3.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                Username (
                <strong className="font-mono text-foreground">@{profile.username}</strong>
                ) dan Trust Score Anda bersifat permanen dan tidak dapat diubah secara
                manual guna menjaga integritas rekam jejak reputasi komunitas.
              </div>
            </div>

            {/* Tombol Simpan */}
            <div className="flex items-center justify-end border-t border-border pt-4">
              <Button
                type="submit"
                variant="primary"
                loading={isPending}
                disabled={isPending || !isDirty}
                className="w-full font-semibold sm:w-auto"
              >
                Simpan Perubahan
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
