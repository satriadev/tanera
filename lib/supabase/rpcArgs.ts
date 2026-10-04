/**
 * Argumen RPC yang boleh `null`.
 *
 * `supabase gen types` menandai setiap argumen fungsi Postgres tanpa default
 * sebagai non-null (generator tidak membaca nullability argumen), padahal
 * fungsi-fungsi domain Tanera sengaja menerima `NULL` (mis. jadwal kosong,
 * tanpa pembayar penyeimbang). Pelebaran tipe dilakukan di satu tempat ini,
 * bukan dengan cast tersebar.
 */
export function nullableArg<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}
