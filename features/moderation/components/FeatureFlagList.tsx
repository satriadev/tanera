import { CircleCheck, CirclePause } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { Badge } from "@/components/ui/Badge";

import { FEATURE_FLAG_LABEL } from "../constants";
import type { FeatureFlagView } from "../types";

/**
 * Status feature flag — hanya-baca.
 *
 * Tabel `feature_flags` sengaja tidak punya kebijakan tulis untuk pengguna
 * mana pun, termasuk moderator: flag diubah dari SQL editor atau dasbor
 * operasional (service_role). Lihat migrasi `…001900_moderation.sql`.
 */
export function FeatureFlagList({ flags }: { flags: FeatureFlagView[] }) {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {flags.map((flag) => (
        <li key={flag.key} className="flex items-start justify-between gap-4 p-4">
          <div className="min-w-0 space-y-0.5">
            <p className="text-body-strong">{FEATURE_FLAG_LABEL[flag.key] ?? flag.key}</p>
            <p className="text-caption text-muted-foreground">
              <code>{flag.key}</code>, diubah{" "}
              <RelativeTime value={flag.updatedAt} className="text-caption" />
            </p>
            {flag.note ? (
              <p className="text-sm text-muted-foreground">{flag.note}</p>
            ) : null}
          </div>
          <Badge tone={flag.enabled ? "success" : "default"}>
            {flag.enabled ? (
              <CircleCheck aria-hidden="true" />
            ) : (
              <CirclePause aria-hidden="true" />
            )}
            {flag.enabled ? "Aktif" : "Nonaktif"}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
