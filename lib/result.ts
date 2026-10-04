import { ERROR_MESSAGES, type ErrorCode } from "./errors";

/**
 * Nilai kembalian setiap Server Action.
 *
 * Server Action tidak melempar error untuk kegagalan yang diharapkan —
 * ia mengembalikan nilai. `throw` hanya untuk bug.
 *
 * Komponen memakai `result.ok` untuk memutuskan menampilkan sukses atau
 * error; tidak ada `try/catch` di komponen untuk kegagalan yang diharapkan.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: ErrorCode;
      message: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export function ok(): ActionResult<void>;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | void> {
  return { ok: true, data: data as T };
}

export function err<T = never>(
  code: ErrorCode,
  fieldErrors?: Record<string, string[] | undefined>,
): ActionResult<T> {
  return { ok: false, code, message: ERROR_MESSAGES[code], fieldErrors };
}

/** Penyempitan tipe untuk dipakai setelah memanggil aksi. */
export function isOk<T>(result: ActionResult<T>): result is { ok: true; data: T } {
  return result.ok;
}
