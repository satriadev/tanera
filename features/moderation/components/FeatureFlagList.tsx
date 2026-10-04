"use client";

import { useOptimistic, useTransition } from "react";
import { CircleCheck, CirclePause } from "lucide-react";
import { toast } from "sonner";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { Badge } from "@/components/ui/Badge";
import { Switch } from "@/components/ui/Switch";

import { FEATURE_FLAG_LABEL } from "../constants";
import { setFeatureFlag } from "../server/actions";
import type { FeatureFlagView } from "../types";

/**
 * Sakelar feature flag untuk moderator — berlaku SEKETIKA, tanpa tombol
 * Simpan (lihat `components/ui/Switch`). Gagal menyimpan mengembalikan
 * sakelar ke posisi semula.
 *
 * Hanya kolom `enabled` yang dapat diubah (migrasi `…001300`); kunci dan
 * catatan tetap milik migrasi.
 */
export function FeatureFlagList({ flags }: { flags: FeatureFlagView[] }) {
  const [, startTransition] = useTransition();
  const [current, setLocal] = useOptimistic(
    flags,
    (state: FeatureFlagView[], change: { key: string; enabled: boolean }) =>
      state.map((flag) =>
        flag.key === change.key ? { ...flag, enabled: change.enabled } : flag,
      ),
  );

  function toggle(key: string, enabled: boolean) {
    startTransition(async () => {
      setLocal({ key, enabled });
      const result = await setFeatureFlag({ key, enabled });
      if (!result.ok) toast.error(result.message);
    });
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {current.map((flag) => {
        const id = `flag-${flag.key}`;
        return (
          <li key={flag.key} className="flex items-start justify-between gap-4 p-4">
            <div className="min-w-0 space-y-1">
              <label htmlFor={id} className="block text-body-strong">
                {FEATURE_FLAG_LABEL[flag.key] ?? flag.key}
              </label>
              <p id={`${id}-keterangan`} className="text-caption text-muted-foreground">
                <code>{flag.key}</code>, diubah{" "}
                <RelativeTime value={flag.updatedAt} className="text-caption" />
              </p>
              {flag.note ? (
                <p className="text-sm text-muted-foreground">{flag.note}</p>
              ) : null}
              <Badge tone={flag.enabled ? "success" : "default"}>
                {flag.enabled ? (
                  <CircleCheck aria-hidden="true" />
                ) : (
                  <CirclePause aria-hidden="true" />
                )}
                {flag.enabled ? "Aktif" : "Nonaktif"}
              </Badge>
            </div>
            <Switch
              id={id}
              checked={flag.enabled}
              onCheckedChange={(enabled) => toggle(flag.key, enabled)}
              aria-describedby={`${id}-keterangan`}
            />
          </li>
        );
      })}
    </ul>
  );
}
