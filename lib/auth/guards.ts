import "server-only";

import { forbidden, notFound, redirect } from "next/navigation";

import { AppError } from "@/lib/errors";
import { getCurrentUser, isOnboarded, type SessionUser } from "./session";
import type { AppRole } from "@/types/domain";

/**
 * Penjaga rute dan penjaga Server Action.
 *
 * Dua kelompok yang sengaja dipisah:
 *
 *   require*Page()  — dipakai di layout & page. Mengalihkan pengguna.
 *   require*()      — dipakai di Server Action. Melempar AppError, yang
 *                     ditangkap pemanggil dan diubah menjadi ActionResult.
 *
 * Tabel pengalihan lengkap ada di SPEC.md §4.10.
 */

/* --- Penjaga untuk halaman ---------------------------------------------- */

export async function requireUserPage(nextPath?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const target = nextPath
      ? `/auth/masuk?next=${encodeURIComponent(nextPath)}`
      : "/auth/masuk";
    redirect(target);
  }
  return user;
}

export async function requireVerifiedPage(nextPath?: string): Promise<SessionUser> {
  const user = await requireUserPage(nextPath);
  if (!user.emailVerified) redirect("/auth/daftar/berhasil");
  return user;
}

export async function requireOnboardedPage(nextPath?: string): Promise<SessionUser> {
  const user = await requireVerifiedPage(nextPath);
  if (!isOnboarded(user)) redirect("/onboarding");
  return user;
}

/**
 * Rute admin memberi 404, bukan 403 — keberadaan rute tidak diungkap kepada
 * pengguna yang tidak berhak (SPEC.md §4.10).
 */
export async function requireRolePage(...roles: AppRole[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || !roles.includes(user.role)) notFound();
  return user;
}

/** Pengguna yang sudah masuk tidak perlu melihat halaman auth. */
export async function redirectIfAuthenticated(): Promise<void> {
  const user = await getCurrentUser();
  if (user) redirect("/beranda");
}

/* --- Penjaga untuk Server Action ---------------------------------------- */

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED");
  return user;
}

export async function requireVerifiedUser(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.emailVerified) throw new AppError("EMAIL_NOT_VERIFIED");
  return user;
}

export async function requireOnboardedUser(): Promise<SessionUser> {
  const user = await requireVerifiedUser();
  if (!isOnboarded(user)) throw new AppError("ONBOARDING_INCOMPLETE");
  return user;
}

export async function requireRole(...roles: AppRole[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw new AppError("FORBIDDEN");
  return user;
}

/** Dipakai Route Handler yang tidak dapat mengalihkan. */
export async function requireRoleOrForbid(...roles: AppRole[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || !roles.includes(user.role)) forbidden();
  return user;
}
