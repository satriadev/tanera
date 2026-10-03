"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { onboardingSchema, type OnboardingInput } from "../schema";
import { completeOnboarding } from "../server/actions";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { FormField, FormError } from "@/components/shared/FormField";
import { MapPin } from "lucide-react";

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = React.useState(1);
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  const {
    register,
    handleSubmit,
    trigger,
    setValue,
    watch,
    formState: { errors },
  } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      fullName: "",
      username: "",
      lat: -6.2088,
      lng: 106.8456,
      address: "",
      radiusKm: 5,
    },
  });

  const lat = watch("lat");
  const lng = watch("lng");
  const radiusKm = watch("radiusKm");

  const handleNext = async () => {
    let isValid = false;
    if (step === 1) {
      isValid = await trigger(["fullName", "username"]);
    } else if (step === 2) {
      isValid = await trigger(["lat", "lng", "address"]);
    }
    
    if (isValid) {
      setStep((s) => s + 1);
    }
  };

  const handlePrev = () => {
    setStep((s) => Math.max(1, s - 1));
  };

  const onSubmit = async (data: OnboardingInput) => {
    setIsPending(true);
    setGlobalError(null);
    
    const result = await completeOnboarding(data);
    
    if (result.ok) {
      router.push("/beranda");
    } else {
      setGlobalError("Gagal menyimpan data onboarding. Silakan coba lagi.");
      setIsPending(false);
    }
  };

  return (
    <div className="w-full max-w-lg p-6 mx-auto rounded-lg shadow-sm bg-surface border border-border">
      <div className="mb-8">
        <h1 className="text-h2 font-semibold text-primary mb-2">Selamat Datang di Tanera</h1>
        <p className="text-body text-muted-foreground">
          Lengkapi profil Anda untuk mulai bertransaksi di ekosistem pangan hiperlokal.
        </p>
      </div>

      {/* Indikator langkah */}
      <div className="flex gap-2 mb-8" aria-label="Progress onboarding">
        {[1, 2, 3].map((s) => (
          <div 
            key={s} 
            className={`h-2 flex-1 rounded-full ${s <= step ? 'bg-primary' : 'bg-surface-muted'}`}
            aria-hidden="true"
          />
        ))}
      </div>

      <FormError message={globalError} />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 mt-4">
        {step === 1 && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <h2 className="text-h3 font-medium mb-4">1. Profil Publik</h2>
            
            <FormField
              id="fullName"
              label="Nama Lengkap"
              required
              error={errors.fullName?.message}
            >
              <Input
                id="fullName"
                placeholder="Mis. Surya Petani"
                invalid={!!errors.fullName}
                {...register("fullName")}
              />
            </FormField>

            <FormField
              id="username"
              label="Username"
              required
              help="Digunakan untuk profil publik Anda."
              error={errors.username?.message}
            >
              <Input
                id="username"
                placeholder="suryapetani"
                invalid={!!errors.username}
                {...register("username")}
              />
            </FormField>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <h2 className="text-h3 font-medium mb-4">2. Titik Lokasi</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Lokasi ini akan disimpan terenkripsi. Pengguna lain hanya melihat area perkiraan (radius 300m).
            </p>
            
            <div className="w-full h-48 bg-surface-muted rounded-md border border-border flex flex-col items-center justify-center mb-4 text-center p-4">
              <MapPin className="w-8 h-8 text-primary mb-2" />
              <span className="text-sm font-medium">Titik Lokasi Tersimpan</span>
              <span className="text-xs text-muted-foreground">Lat: {lat}, Lng: {lng}</span>
              <Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => {
                setValue("lat", lat + 0.001);
                setValue("lng", lng + 0.001);
              }}>
                Pilih Lokasi di Peta
              </Button>
            </div>
            
            <div className="grid grid-cols-2 gap-4 hidden">
              <FormField id="lat" label="Latitude" required error={errors.lat?.message}>
                <Input id="lat" type="number" step="any" invalid={!!errors.lat} {...register("lat", { valueAsNumber: true })} />
              </FormField>
              <FormField id="lng" label="Longitude" required error={errors.lng?.message}>
                <Input id="lng" type="number" step="any" invalid={!!errors.lng} {...register("lng", { valueAsNumber: true })} />
              </FormField>
            </div>

            <FormField
              id="address"
              label="Alamat Lengkap"
              required
              help="Hanya akan dibagikan setelah kesepakatan transaksi terkunci."
              error={errors.address?.message}
            >
              <Textarea
                id="address"
                rows={3}
                placeholder="Jalan, RT/RW, Patokan..."
                invalid={!!errors.address}
                {...register("address")}
              />
            </FormField>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <h2 className="text-h3 font-medium mb-4">3. Radius Jelajah</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Tentukan seberapa jauh Anda bersedia mencari atau mengantar panen. Maksimum 25 km.
            </p>

            <FormField
              id="radiusKm"
              label="Radius (km)"
              required
              error={errors.radiusKm?.message}
            >
              <div className="flex items-center gap-4">
                <input 
                  type="range" 
                  min={1} 
                  max={25} 
                  step={1}
                  className="flex-1 accent-primary"
                  {...register("radiusKm", { valueAsNumber: true })}
                />
                <span className="text-body-strong font-medium w-16 text-right">
                  {radiusKm} km
                </span>
              </div>
            </FormField>
            
            <div className="mt-6 p-4 rounded-md border border-info bg-info/10 text-sm flex gap-2 text-info">
              <div className="font-medium">Catatan:</div>
              <div>Pengaturan ini dapat diubah nanti melalui menu Pengaturan.</div>
            </div>
          </div>
        )}

        {/* Navigasi Bawah */}
        <div className="flex justify-between pt-6 mt-6 border-t border-border">
          {step > 1 ? (
            <Button type="button" variant="secondary" onClick={handlePrev}>
              Kembali
            </Button>
          ) : (
            <div></div> 
          )}
          
          {step < 3 ? (
            <Button type="button" variant="primary" onClick={handleNext}>
              Lanjut
            </Button>
          ) : (
            <Button type="submit" variant="primary" loading={isPending} disabled={isPending}>
              Selesai & Mulai
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
