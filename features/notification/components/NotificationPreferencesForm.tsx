"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/Switch";

import { PREFERENCE_OPTIONS } from "../constants";
import { updateNotificationPreference } from "../server/actions";
import type { NotificationPreferenceKey, NotificationPreferences } from "../types";

/**
 * Preferensi notifikasi — setiap sakelar berlaku SEKETIKA (lihat
 * `components/ui/Switch`). Gagal menyimpan mengembalikan sakelar ke posisi
 * semula dan memberi tahu pengguna.
 */
export function NotificationPreferencesForm({
  preferences,
}: {
  preferences: NotificationPreferences;
}) {
  const [, startTransition] = useTransition();
  const [current, setLocal] = useOptimistic(
    preferences,
    (
      state: NotificationPreferences,
      change: { key: NotificationPreferenceKey; enabled: boolean },
    ) => ({ ...state, [change.key]: change.enabled }),
  );

  function toggle(key: NotificationPreferenceKey, enabled: boolean) {
    startTransition(async () => {
      setLocal({ key, enabled });
      const result = await updateNotificationPreference({ key, enabled });
      if (!result.ok) toast.error(result.message);
    });
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {PREFERENCE_OPTIONS.map((option) => {
        const id = `notifikasi-${option.key}`;
        return (
          <li key={option.key} className="flex items-start justify-between gap-4 p-4">
            <div className="space-y-0.5">
              <label htmlFor={id} className="text-body-strong">
                {option.label}
              </label>
              <p id={`${id}-keterangan`} className="text-sm text-muted-foreground">
                {option.description}
              </p>
            </div>
            <Switch
              id={id}
              checked={current[option.key]}
              onCheckedChange={(enabled) => toggle(option.key, enabled)}
              aria-describedby={`${id}-keterangan`}
            />
          </li>
        );
      })}
    </ul>
  );
}
