import { Calendar, MapPin, Repeat, ShoppingBag } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { formatDate } from "@/lib/date";
import type { PublicProfile } from "../types";

function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PublicProfileHeader({ profile }: { profile: PublicProfile }) {
  const isModerator = profile.role === "moderator";

  return (
    <Card className="border-border bg-surface">
      <CardContent className="p-5 sm:p-6 md:p-8">
        {/* Baris atas: avatar + identitas selalu sejajar (bahkan di 360px) */}
        <div className="flex items-start gap-4 sm:gap-5">
          <Avatar className="size-16 shrink-0 border-2 border-border sm:size-20 md:size-24">
            {profile.avatarUrl ? (
              <AvatarImage src={profile.avatarUrl} alt={profile.fullName} />
            ) : null}
            <AvatarFallback className="bg-surface-brand text-h2 font-semibold text-surface-brand-foreground">
              {initials(profile.fullName)}
            </AvatarFallback>
          </Avatar>

          {/* Info Utama */}
          <div className="min-w-0 flex-1">
            {/* Nama + role badge */}
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-h2 font-semibold leading-tight text-foreground">
                {profile.fullName}
              </h1>
              {isModerator ? (
                <Badge tone="info">Moderator</Badge>
              ) : (
                <Badge tone="default">Warga</Badge>
              )}
            </div>

            <p className="mt-0.5 text-sm text-muted-foreground">@{profile.username}</p>

            {/* Meta lokasi & bergabung — disembunyikan di mobile terkecil, tampil ab sm */}
            <div className="mt-2 hidden flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground sm:flex">
              {profile.areaLabel ? (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{profile.areaLabel}</span>
                </span>
              ) : null}
              <span className="flex items-center gap-1.5">
                <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Sejak {formatDate(profile.createdAt)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Meta lokasi — hanya muncul di mobile terkecil (< sm) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground sm:hidden">
          {profile.areaLabel ? (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{profile.areaLabel}</span>
            </span>
          ) : null}
          <span className="flex items-center gap-1.5">
            <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Sejak {formatDate(profile.createdAt)}</span>
          </span>
        </div>

        {/* Bio */}
        {profile.bio ? (
          <p className="mt-4 text-sm leading-relaxed text-foreground">{profile.bio}</p>
        ) : null}

        {/* Statistik Transaksi */}
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded-md bg-surface-muted px-3 py-2 text-sm">
            <ShoppingBag className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="text-numeric font-semibold text-foreground">
              {profile.completedTransactions}
            </span>
            <span className="text-muted-foreground">Transaksi</span>
          </div>

          <div className="flex items-center gap-2 rounded-md bg-barter-soft px-3 py-2 text-sm">
            <Repeat className="size-4 shrink-0 text-barter-strong" aria-hidden="true" />
            <span className="text-numeric font-semibold text-barter-strong">
              {profile.completedBarters}
            </span>
            <span className="text-barter-strong/80">Barter</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
