"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  MapPin,
  LocateFixed,
  ShieldCheck,
  Check,
  Navigation,
  Compass,
} from "lucide-react";

import { updateLocationSchema, type UpdateLocationInput } from "../schema";
import { updateLocationSettings } from "../server/actions";
import { RADIUS_PRESETS } from "../constants";
import type { UserLocationDetail } from "../types";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { FormField, FormError } from "@/components/shared/FormField";
import { cn } from "@/lib/utils";

interface LocationFormProps {
  location: UserLocationDetail;
}

export function LocationForm({ location }: LocationFormProps) {
  const router = useRouter();
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);
  const [isLocating, setIsLocating] = React.useState(false);
  const [locatingSuccess, setLocatingSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    formState: { errors, isDirty },
  } = useForm<UpdateLocationInput>({
    resolver: zodResolver(updateLocationSchema),
    defaultValues: {
      lat: location.lat,
      lng: location.lng,
      areaLabel: location.areaLabel ?? "",
      address: location.addressDetail,
      radiusKm: location.radiusKm,
    },
    mode: "onBlur",
  });

  const lat = useWatch({ control, name: "lat" });
  const lng = useWatch({ control, name: "lng" });
  const radiusKm = useWatch({ control, name: "radiusKm" });

  // Deteksi lokasi perangkat
  const handleGetCurrentLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setValue("lat", -6.2088, { shouldDirty: true });
      setValue("lng", 106.8456, { shouldDirty: true });
      return;
    }

    setIsLocating(true);
    setLocatingSuccess(false);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userLat = Number(position.coords.latitude.toFixed(5));
        const userLng = Number(position.coords.longitude.toFixed(5));
        setValue("lat", userLat, { shouldValidate: true, shouldDirty: true });
        setValue("lng", userLng, { shouldValidate: true, shouldDirty: true });
        setIsLocating(false);
        setLocatingSuccess(true);
      },
      () => {
        setIsLocating(false);
      },
      { timeout: 8000, enableHighAccuracy: true },
    );
  };

  const getRadiusDescription = (km: number) => {
    if (km <= 3)
      return "Cocok untuk transaksi jalan kaki atau sepeda santai di sekitar kelurahan.";
    if (km <= 8) return "Jangkauan ideal untuk sepeda motor antar kelurahan terdekat.";
    if (km <= 15) return "Mencakup wilayah satu kecamatan hingga perbatasan wilayah.";
    return "Jangkauan maksimal pasokan pangan lokal terluas (25 km).";
  };

  const onSubmit = async (data: UpdateLocationInput) => {
    setIsPending(true);
    setGlobalError(null);
    setSuccessMessage(null);

    const result = await updateLocationSettings(data);

    if (result.ok) {
      setSuccessMessage("Pengaturan lokasi dan radius jelajah berhasil disimpan.");
      router.refresh();
      setIsPending(false);
    } else {
      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([field, messages]) => {
          if (messages && messages.length > 0) {
            setError(field as keyof UpdateLocationInput, {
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
    <Card className="border-border bg-surface shadow-sm">
      <CardHeader className="border-b border-border/80 p-5 sm:p-6">
        <CardTitle className="text-lg font-bold text-foreground sm:text-xl">
          Lokasi & Radius Jelajah
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground sm:text-sm">
          Kelola titik penandaan panen, alamat pengantaran, dan jangkauan pencarian pangan
          lokal Anda.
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
          {/* Koordinat Presisi Box */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-lg border border-border bg-surface-muted p-4 sm:flex-row sm:p-5">
            <div className="flex w-full items-center gap-3.5 sm:w-auto">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-primary">
                <MapPin className="size-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Titik Koordinat
                </div>
                <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                  Lat: {lat.toFixed(4)}, Lng: {lng.toFixed(4)}
                </div>
                {location.areaLabel && (
                  <div className="mt-0.5 text-xs font-medium text-primary">
                    Area terdaftar: {location.areaLabel}
                  </div>
                )}
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full text-xs sm:w-auto"
                loading={isLocating}
                disabled={isLocating}
                onClick={handleGetCurrentLocation}
              >
                <LocateFixed className="size-3.5" />
                {locatingSuccess ? "Lokasi Terdeteksi" : "Gunakan Lokasi Perangkat"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground sm:w-auto"
                onClick={() => {
                  setValue("lat", Number((lat + 0.0012).toFixed(5)), {
                    shouldDirty: true,
                  });
                  setValue("lng", Number((lng + 0.0015).toFixed(5)), {
                    shouldDirty: true,
                  });
                }}
              >
                <Navigation className="size-3.5" />
                Geser Titik
              </Button>
            </div>
          </div>

          {/* Banner Privasi Lokasi */}
          <div className="flex items-start gap-2.5 rounded-lg border border-brand-100 bg-brand-50 p-3.5 text-xs text-brand-900">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <strong className="font-semibold">Privasi Terjamin:</strong> Titik koordinat
              dan alamat lengkap Anda disimpan terenkripsi. Pengguna umum hanya dapat
              melihat estimasi area radius kabur ±300 meter. Alamat lengkap hanya
              dibagikan ke mitra transaksi setelah kesepakatan transaksi terkunci.
            </div>
          </div>

          {/* Nama area publik — AUTH-05 */}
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

          {/* Alamat Lengkap */}
          <FormField
            id="address"
            label="Alamat Lengkap & Patokan"
            required
            help="Sebutkan nama jalan, nomor rumah, RT/RW, atau patokan yang jelas bagi mitra transaksi."
            error={errors.address?.message}
          >
            <Textarea
              id="address"
              rows={3}
              placeholder="Contoh: Jl. Mawar No. 12, RT 02/RW 04, Kelurahan Sukamaju (pagar hijau dekat pos ronda)..."
              invalid={!!errors.address}
              {...register("address")}
            />
          </FormField>

          {/* Radius Jelajah Slider */}
          <FormField
            id="radiusKm"
            label="Radius Jelajah Pangan"
            required
            error={errors.radiusKm?.message}
          >
            <div className="space-y-4 rounded-lg border border-border bg-surface-muted p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground sm:text-sm">
                  Jangkauan Maksimal
                </span>
                <span className="font-mono text-xl font-bold text-primary sm:text-2xl">
                  {radiusKm}{" "}
                  <span className="text-sm font-normal text-muted-foreground">km</span>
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

              {/* Preset Buttons */}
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
                        setValue("radiusKm", km, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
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

          <div className="flex items-center justify-end border-t border-border pt-4">
            <Button
              type="submit"
              variant="primary"
              loading={isPending}
              disabled={isPending || !isDirty}
              className="w-full font-semibold sm:w-auto"
            >
              Simpan Pengaturan Lokasi
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
