import "server-only";

import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { err, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

import type { FeatureFlagView, ReportStatus, ReportTarget, ReportView } from "../types";

/**
 * Kueri moderasi — Supabase. Hanya moderator (RLS
 * `reports_select_own_or_moderator`); penjaga peran tetap dipasang di sini.
 *
 * Mengembalikan `FORBIDDEN`, bukan melempar: Next merender halaman bersamaan
 * dengan layout, jadi kueri bisa berjalan sebelum `requireRolePage` di
 * layout sempat memberi 404.
 */

async function isModerator(): Promise<boolean> {
  const user = await getCurrentUser();
  return user !== null && hasRole(user, "moderator");
}

function targetHref(
  type: ReportTarget,
  id: string,
  username: string | null,
): string | null {
  switch (type) {
    case "listing":
      return `/jelajah/${id}`;
    case "forum_post":
      return `/forum/${id}`;
    case "user":
      return username ? `/profil/${username}` : null;
    case "forum_comment":
      return null;
  }
}

/** Relasi tanpa penanda satu-ke-satu dikembalikan sebagai array oleh tipe Supabase. */
function single<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function listReports(
  status: ReportStatus | "all",
): Promise<ActionResult<ReportView[]>> {
  if (!(await isModerator())) return err("FORBIDDEN");
  const supabase = await createClient();

  let query = supabase
    .from("reports")
    .select(
      "id, target_type, target_id, reason, status, handled_at, note, created_at, reporter:profiles!reports_reporter_id_fkey(full_name, username), handler:profiles!reports_handled_by_fkey(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (status !== "all") query = query.eq("status", status);

  const { data, error } = await query;
  if (error) {
    logger.error("moderation.listReports gagal", { code: error.code });
    return err("UNKNOWN");
  }

  // Pengguna yang dilaporkan: ambil username sekali jalan untuk tautan profil.
  const userIds = data.filter((r) => r.target_type === "user").map((r) => r.target_id);
  const usernames = new Map<string, string | null>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username")
      .in("id", userIds);
    for (const p of profiles ?? []) usernames.set(p.id, p.username);
  }

  return ok(
    data.map((row) => {
      const reporter = single(row.reporter);
      const handler = single(row.handler);
      return {
        id: row.id,
        targetType: row.target_type,
        targetId: row.target_id,
        targetHref: targetHref(
          row.target_type,
          row.target_id,
          usernames.get(row.target_id) ?? null,
        ),
        reason: row.reason,
        status: row.status,
        reporterName: reporter?.full_name ?? reporter?.username ?? "Pengguna",
        handlerName: handler?.full_name ?? null,
        handledAt: row.handled_at,
        note: row.note,
        createdAt: row.created_at,
      };
    }),
  );
}

export async function listFeatureFlags(): Promise<ActionResult<FeatureFlagView[]>> {
  if (!(await isModerator())) return err("FORBIDDEN");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("feature_flags")
    .select("key, enabled, note, updated_at")
    .order("key");

  if (error) {
    logger.error("moderation.listFeatureFlags gagal", { code: error.code });
    return err("UNKNOWN");
  }
  return ok(
    data.map((row) => ({
      key: row.key,
      enabled: row.enabled,
      note: row.note,
      updatedAt: row.updated_at,
    })),
  );
}
