import { Award, Lock, CheckCircle2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Separator } from "@/components/ui/Separator";
import { cn } from "@/lib/utils";
import type { BadgeDetail } from "../types";

function BadgeItem({ badge, isLast }: { badge: BadgeDetail; isLast: boolean }) {
  return (
    <>
      <li className="flex items-start gap-3.5 py-3.5 sm:items-center">
        {/* Ikon status */}
        <div
          className={cn(
            "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full sm:mt-0",
            badge.isEarned
              ? "border border-brand-200 bg-brand-50 text-primary"
              : "border border-border bg-surface-muted text-muted-foreground",
          )}
          aria-hidden="true"
        >
          {badge.isEarned ? <Award className="size-5" /> : <Lock className="size-4" />}
        </div>

        {/* Teks Deskripsi & Status Lencana */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 pb-0.5">
            <span
              className={cn(
                "text-sm font-semibold leading-tight",
                badge.isEarned ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {badge.name}
            </span>
            {badge.isEarned ? (
              <span className="inline-flex items-center rounded-sm border border-brand-200 bg-brand-50 px-2 py-0.5 text-caption font-medium text-primary">
                Diraih
              </span>
            ) : (
              <span className="inline-flex items-center rounded-sm border border-border bg-surface-muted px-2 py-0.5 text-caption font-normal text-muted-foreground">
                Belum
              </span>
            )}
          </div>
          <p
            className={cn(
              "mt-0.5 text-caption leading-relaxed sm:text-sm",
              badge.isEarned ? "text-muted-foreground" : "text-muted-foreground/70",
            )}
          >
            {badge.description}
          </p>
        </div>

        {/* Indikator centang di kanan untuk lencana yang sudah diraih */}
        {badge.isEarned ? (
          <CheckCircle2
            className="size-5 shrink-0 self-center text-primary"
            aria-hidden="true"
          />
        ) : (
          <div className="size-5 shrink-0" aria-hidden="true" />
        )}
      </li>
      {!isLast && <Separator />}
    </>
  );
}

export function BadgeGrid({ badges }: { badges: BadgeDetail[] }) {
  const earnedCount = badges.filter((b) => b.isEarned).length;

  return (
    <Card className="border-border bg-surface">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="size-5 text-primary" aria-hidden="true" />
            <CardTitle className="text-h3">Lencana</CardTitle>
          </div>
          <span className="text-numeric text-sm text-muted-foreground">
            {earnedCount}/{badges.length} diraih
          </span>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <ul role="list" className="divide-y divide-border">
          {badges.map((badge, idx) => (
            <BadgeItem
              key={badge.code}
              badge={badge}
              isLast={idx === badges.length - 1}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
