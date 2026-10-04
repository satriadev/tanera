"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  User,
  AtSign,
  MapPin,
  LocateFixed,
  ShieldCheck,
  Check,
  ArrowRight,
  ArrowLeft,
  Navigation,
  Compass,
  Info,
} from "lucide-react";

import { onboardingSchema, type OnboardingInput } from "../schema";
import { completeOnboarding } from "../server/actions";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { FormField, FormError } from "@/components/shared/FormField";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 1, title: "Profil", shortDesc: "Nama & Username" },
  { id: 2, title: "Lokasi", shortDesc: "Titik & Alamat" },
  { id: 3, title: "Radius", shortDesc: "Jangkauan Jelajah" },
] as const;

const RADIUS_PRESETS = [3, 5, 10, 15, 25];

interface OnboardingWizardProps {
  initialFullName?: string;
  initialUsername?: string;
}

export function OnboardingWizard({
  initialFullName = "",
  initialUsername = "",
}: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<number>(1);
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);
  const [isLocating, setIsLocating] = React.useState(false);
  const [locatingSuccess, setLocatingSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    trigger,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      fullName: initialFullName,
      username: initialUsername,
      lat: -6.2088,
      lng: 106.8456,
      areaLabel: "",
      address: "",
      radiusKm: 5,
    },
    mode: "onBlur",
  });

  const username = useWatch({ control, name: "username" });
  const lat = useWatch({ control, name: "lat" });
  const lng = useWatch({ control, name: "lng" });
  const radiusKm = useWatch({ control, name: "radiusKm" });

  // Deteksi geolokasi dari peramban
  const handleGetCurrentLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setValue("lat", -6.2088);
      setValue("lng", 106.8456);
      return;
    }

    setIsLocating(true);
    setLocatingSuccess(false);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userLat = Number(position.coords.latitude.toFixed(5));
        const userLng = Number(position.coords.longitude.toFixed(5));
        setValue("lat", userLat, { shouldValidate: true });
        setValue("lng", userLng, { shouldValidate: true });
        setIsLocating(false);
        setLocatingSuccess(true);
      },
      () => {
        setValue("lat", -6.2088);
        setValue("lng", 106.8456);
        setIsLocating(false);
      },
      { timeout: 8000, enableHighAccuracy: true },
    );
  };

  const handleNext = async () => {
    setGlobalError(null);
    let isValid = false;
    if (step === 1) {
      isValid = await trigger(["fullName", "username"]);
    } else if (step === 2) {
      isValid = await trigger(["lat", "lng", "areaLabel", "address"]);
    }

    if (isValid) {
      setStep((s) => Math.min(3, s + 1));
    }
  };

  const handlePrev = () => {
    setGlobalError(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const onSubmit = async (data: OnboardingInput) => {
    setIsPending(true);
    setGlobalError(null);

    const result = await completeOnboarding(data);

    if (result.ok) {
      router.push("/beranda");
      router.refresh();
    } else {
      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([field, messages]) => {
          if (messages && messages.length > 0) {
            setError(field as keyof OnboardingInput, {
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

  const getRadiusDescription = (km: number) => {
    if (km <= 3)
      return "Cocok untuk transaksi jalan kaki atau sepeda santai di sekitar kelurahan.";
    if (km <= 8) return "Jangkauan ideal untuk sepeda motor antar kelurahan terdekat.";
    if (km <= 15) return "Mencakup wilayah satu kecamatan hingga perbatasan wilayah.";
    return "Jangkauan maksimal pasokan pangan lokal terluas (25 km).";
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-all sm:max-w-xl">
      {/* Header Langkah Onboarding */}
      <div className="border-b border-border bg-surface p-5 pb-4 sm:p-7 sm:pb-6 md:p-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Logo withWordmark />
          <span className="rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-primary">
            Langkah {step} dari 3
          </span>
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Selamat Datang di Tanera
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Lengkapi data dasar untuk mulai terhubung dengan ekosistem pangan lokal.
          </p>
        </div>

        {/* Indikator Kemajuan */}
        <div className="mt-6" aria-label="Progress onboarding">
          <div className="mb-2 grid grid-cols-3 gap-2 sm:gap-3">
            {STEPS.map((s) => {
              const isActive = s.id === step;
              const isCompleted = s.id < step;
              return (
                <div
                  key={s.id}
                  className={cn(
                    "flex flex-col gap-1 text-left transition-colors",
                    isActive && "font-semibold text-primary",
                    isCompleted && "font-medium text-primary/80",
                    !isActive && !isCompleted && "text-muted-foreground",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm">
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium",
                        isCompleted
                          ? "bg-primary text-primary-foreground"
                          : isActive
                            ? "border-2 border-primary bg-surface text-primary"
                            : "bg-surface-muted text-muted-foreground",
                      )}
                    >
                      {isCompleted ? <Check className="size-3 stroke-[3]" /> : s.id}
                    </span>
                    <span className="truncate">{s.title}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full bg-primary transition-all duration-300 ease-out"
              style={{ width: `${((step - 1) / 2) * 100}%` }}
              role="progressbar"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={3}
            />
          </div>
        </div>
      </div>

      {/* Badan Formulir */}
      <div className="flex flex-1 flex-col justify-between p-5 pt-5 sm:p-7 sm:pt-6 md:p-8">
        <FormError message={globalError} />

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-1 flex-col justify-between space-y-6"
        >
          {/* LANGKAH 1: PROFIL */}
          {step === 1 && (
            <div className="space-y-5 duration-200 animate-in fade-in">
              <div>
                <h2 className="text-base font-semibold text-foreground sm:text-lg">
                  1. Identitas & Profil Publik
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                  Identitas yang akan dilihat oleh tetangga dan komunitas pangan lokal.
                </p>
              </div>

              <div className="space-y-4">
                <FormField
                  id="fullName"
                  label="Nama Lengkap"
                  required
                  error={errors.fullName?.message}
                >
                  <Input
                    id="fullName"
                    iconLeft={User}
                    placeholder="Contoh: Surya Petani"
                    autoComplete="name"
                    autoCapitalize="words"
                    invalid={!!errors.fullName}
                    {...register("fullName")}
                  />
                </FormField>

                <FormField
                  id="username"
                  label="Username"
                  required
                  help="Hanya huruf, angka, dan garis bawah (_)."
                  error={errors.username?.message}
                >
                  <Input
                    id="username"
                    iconLeft={AtSign}
                    placeholder="suryapetani"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    invalid={!!errors.username}
                    {...register("username")}
                  />
                </FormField>

                {/* Pratinjau Tautan Profil */}
                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-muted p-3 text-xs text-muted-foreground sm:p-3.5">
                  <Compass className="size-4 shrink-0 text-primary" />
                  <div className="truncate">
                    <span>Tautan profil Anda: </span>
                    <strong className="font-mono text-foreground">
                      tanera.id/profil/{username || "username"}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* LANGKAH 2: TITIK LOKASI */}
          {step === 2 && (
            <div className="space-y-5 duration-200 animate-in fade-in">
              <div>
                <h2 className="text-base font-semibold text-foreground sm:text-lg">
                  2. Titik Lokasi & Alamat
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                  Digunakan untuk menghitung jarak pangan terdekat secara hiperlokal.
                </p>
              </div>

              {/* Kotak Koordinat & Tombol Lokasi */}
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface-muted p-4 text-center sm:p-5">
                <div className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-primary">
                  <MapPin className="size-6" />
                </div>

                <div>
                  <div className="text-sm font-semibold text-foreground">
                    Titik Koordinat Terpasang
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                    Lat: {lat.toFixed(4)}, Lng: {lng.toFixed(4)}
                  </div>
                </div>

                <div className="flex w-full flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full sm:w-auto"
                    loading={isLocating}
                    disabled={isLocating}
                    onClick={handleGetCurrentLocation}
                  >
                    <LocateFixed className="size-4" />
                    {locatingSuccess ? "Lokasi Terdeteksi" : "Gunakan Lokasi Perangkat"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs text-muted-foreground sm:w-auto"
                    onClick={() => {
                      setValue("lat", Number((lat + 0.0012).toFixed(5)));
                      setValue("lng", Number((lng + 0.0015).toFixed(5)));
                    }}
                  >
                    <Navigation className="size-3.5" />
                    Geser Titik
                  </Button>
                </div>
              </div>

              {/* Kartu Privasi Lokasi */}
              <div className="flex items-start gap-2.5 rounded-lg border border-brand-100 bg-brand-50 p-3 text-xs text-brand-900 sm:p-3.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <strong className="font-semibold">Privasi Terjamin:</strong> Titik
                  koordinat presisi Anda disimpan terenkripsi. Publik hanya dapat melihat
                  perkiraan area dengan pengaburan ±300 meter.
                </div>
              </div>

              <FormField
                id="areaLabel"
                label="Nama Area"
                required
                help="Kelurahan dan kota, mis. Cicaheum, Bandung. Hanya ini yang terlihat publik."
                error={errors.areaLabel?.message}
              >
                <Input
                  id="areaLabel"
                  placeholder="Contoh: Cicaheum, Bandung"
                  autoComplete="address-level3"
                  invalid={!!errors.areaLabel}
                  {...register("areaLabel")}
                />
              </FormField>

              <FormField
                id="address"
                label="Alamat Lengkap"
                required
                help="Hanya dibagikan ke mitra transaksi setelah kesepakatan terkunci."
                error={errors.address?.message}
              >
                <Textarea
                  id="address"
                  rows={3}
                  placeholder="Nama jalan, nomor rumah, RT/RW, atau patokan lokasi..."
                  invalid={!!errors.address}
                  {...register("address")}
                />
              </FormField>
            </div>
          )}

          {/* LANGKAH 3: RADIUS JELAJAH */}
          {step === 3 && (
            <div className="space-y-5 duration-200 animate-in fade-in">
              <div>
                <h2 className="text-base font-semibold text-foreground sm:text-lg">
                  3. Radius Jelajah Pangan
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                  Jangkauan jarak untuk menemukan hasil panen, barter, atau mengantar
                  pesanan.
                </p>
              </div>

              <FormField
                id="radiusKm"
                label="Batas Jarak Maksimal"
                required
                error={errors.radiusKm?.message}
              >
                <div className="space-y-4 rounded-lg border border-border bg-surface-muted p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground sm:text-sm">
                      Radius Terpilih
                    </span>
                    <span className="font-mono text-xl font-bold text-primary sm:text-2xl">
                      {radiusKm}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        km
                      </span>
                    </span>
                  </div>

                  <input
                    type="range"
                    min={1}
                    max={25}
                    step={1}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-border accent-primary"
                    {...register("radiusKm", { valueAsNumber: true })}
                  />

                  {/* Tombol Pilihan Cepat */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Pilihan Cepat:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {RADIUS_PRESETS.map((km) => (
                        <button
                          key={km}
                          type="button"
                          onClick={() =>
                            setValue("radiusKm", km, { shouldValidate: true })
                          }
                          className={cn(
                            "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                            radiusKm === km
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "border border-border bg-surface text-foreground hover:bg-surface-muted",
                          )}
                        >
                          {km} km
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </FormField>

              {/* Deskripsi Jangkauan */}
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted p-3.5 text-xs text-foreground sm:text-sm">
                <Compass className="mt-0.5 size-4 shrink-0 text-primary" />
                <p>{getRadiusDescription(radiusKm)}</p>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <span className="font-semibold text-foreground">Catatan:</span> Anda
                  dapat memperluas atau mempersempit radius ini kapan saja melalui menu
                  Pengaturan Profil.
                </div>
              </div>
            </div>
          )}

          {/* Tombol Navigasi Wizard */}
          <div className="flex flex-col-reverse items-stretch justify-between gap-2.5 border-t border-border pt-5 sm:flex-row sm:items-center sm:gap-4 sm:pt-6">
            {step > 1 ? (
              <Button
                type="button"
                variant="secondary"
                onClick={handlePrev}
                className="order-2 w-full sm:order-1 sm:w-auto"
              >
                <ArrowLeft className="size-4" />
                Kembali
              </Button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {step < 3 ? (
              <Button
                type="button"
                variant="primary"
                onClick={handleNext}
                className="order-1 w-full sm:order-2 sm:w-auto"
              >
                Lanjut
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                loading={isPending}
                disabled={isPending}
                className="order-1 w-full font-semibold sm:order-2 sm:w-auto"
              >
                Selesai & Mulai
                <Check className="ml-1 size-4" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
