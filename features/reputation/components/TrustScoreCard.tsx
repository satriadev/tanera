import { ShieldCheck, Info } from "lucide-react";

import { TrustScoreDetail } from "@/components/shared/TrustScore";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import type { PublicProfile } from "../types";

export function TrustScoreCard({ profile }: { profile: PublicProfile }) {
  return (
    <Card className="border-border bg-surface">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          <CardTitle className="text-h3">Trust Score</CardTitle>
        </div>
        <CardDescription>
          Indeks reputasi objektif dari rekam jejak transaksi nyata dan kontribusi
          komunitas.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <TrustScoreDetail
          score={profile.trustScore}
          components={profile.components}
          completedTransactions={profile.completedTransactions}
        />

        <div className="rounded-md border border-border bg-surface-muted p-3.5 text-caption leading-relaxed text-muted-foreground">
          <div className="flex items-start gap-2">
            <Info
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <p>
              Trust Score dihitung transparan dari tiga pilar: Kejujuran (50%), Kualitas
              barang dari ulasan pembeli (30%), dan Kontribusi edukasi forum (20%). Skor
              tidak dapat dimanipulasi atau dibeli.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
