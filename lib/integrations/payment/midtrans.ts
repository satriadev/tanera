import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { serverEnv } from "@/lib/config/env";
import { logger } from "@/lib/logger";
import type { Enums, Json } from "@/types/database";

/**
 * Midtrans Snap + Notification + Status API — DEAL-07.
 *
 * Dipanggil lewat REST (`fetch`), tanpa SDK. Kunci server tidak pernah
 * meninggalkan berkas ini. Status akhir pembayaran HANYA dari notifikasi
 * terverifikasi (webhook) atau Status API (cron rekonsiliasi) — bukan dari
 * callback peramban.
 *
 * Rujukan: docs.midtrans.com — Snap API, HTTP(S) Notification, Status API.
 */

const TIMEOUT_MS = 10_000;

function baseUrls() {
  return serverEnv.MIDTRANS_IS_PRODUCTION
    ? { snap: "https://app.midtrans.com", api: "https://api.midtrans.com" }
    : {
        snap: "https://app.sandbox.midtrans.com",
        api: "https://api.sandbox.midtrans.com",
      };
}

/** URL skrip Snap untuk peramban — sandbox atau produksi mengikuti server. */
export function snapScriptUrl(): string {
  return `${baseUrls().snap}/snap/snap.js`;
}

function authHeader(serverKey: string): string {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

/** `order_id` Midtrans: maks 50 karakter, unik per tagihan. */
export function newOrderId(transactionId: string): string {
  return `TNR-${transactionId.slice(0, 8)}-${Date.now().toString(36)}`;
}

const snapResponseSchema = z.object({ token: z.string().min(1) });

/** Membuat transaksi Snap. `null` bila gagal — pemanggil menampilkan error, transaksi tidak berubah. */
export async function createSnapToken(input: {
  orderId: string;
  amount: number;
  itemName: string;
  customer: { firstName: string; email: string | null };
}): Promise<string | null> {
  const serverKey = serverEnv.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    logger.error("midtrans: MIDTRANS_SERVER_KEY tidak tersedia");
    return null;
  }

  try {
    const response = await fetch(`${baseUrls().snap}/snap/v1/transactions`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader(serverKey),
      },
      body: JSON.stringify({
        transaction_details: { order_id: input.orderId, gross_amount: input.amount },
        item_details: [
          {
            id: input.orderId,
            price: input.amount,
            quantity: 1,
            // Midtrans membatasi nama item 50 karakter.
            name: input.itemName.slice(0, 50),
          },
        ],
        customer_details: {
          first_name: input.customer.firstName.slice(0, 50),
          ...(input.customer.email ? { email: input.customer.email } : {}),
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      logger.error("midtrans: Snap menolak tagihan", { status: response.status });
      return null;
    }
    const parsed = snapResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      logger.error("midtrans: respons Snap tidak dikenal");
      return null;
    }
    return parsed.data.token;
  } catch (error) {
    logger.error("midtrans: Snap tidak dapat dihubungi", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return null;
  }
}

/** Isi notifikasi / Status API yang dipakai Tanera. Kolom lain diabaikan. */
export const midtransStatusSchema = z.object({
  order_id: z.string().min(1),
  status_code: z.string(),
  gross_amount: z.string(),
  signature_key: z.string().optional(),
  transaction_status: z.string(),
  fraud_status: z.string().optional(),
  transaction_id: z.string().optional(),
  payment_type: z.string().optional(),
});

export type MidtransStatus = z.infer<typeof midtransStatusSchema>;

/** `signature_key = SHA512(order_id + status_code + gross_amount + server_key)`. */
export function isValidSignature(notification: MidtransStatus): boolean {
  const serverKey = serverEnv.MIDTRANS_SERVER_KEY;
  if (!serverKey || !notification.signature_key) return false;
  const expected = createHash("sha512")
    .update(
      notification.order_id +
        notification.status_code +
        notification.gross_amount +
        serverKey,
    )
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(notification.signature_key);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * `transaction_status` Midtrans → `payment_status` Tanera.
 * `null` = tidak mengubah apa pun (mis. `authorize`, atau `capture` yang
 * masih ditinjau sistem anti-fraud).
 */
export function toPaymentStatus(
  status: Pick<MidtransStatus, "transaction_status" | "fraud_status">,
): Enums<"payment_status"> | null {
  switch (status.transaction_status) {
    case "settlement":
      return "paid";
    case "capture":
      return status.fraud_status === undefined || status.fraud_status === "accept"
        ? "paid"
        : null;
    case "pending":
      return "pending";
    case "deny":
    case "cancel":
    case "failure":
      return "failed";
    case "expire":
      return "expired";
    case "refund":
    case "partial_refund":
      return "refunded";
    default:
      return null;
  }
}

/** `"15000.00"` → 15000. `null` bila bukan rupiah utuh. */
export function parseGrossAmount(value: string): number | null {
  const amount = Number(value);
  return Number.isInteger(amount) && amount > 0 ? amount : null;
}

/**
 * Status satu tagihan dari Status API — untuk cron rekonsiliasi.
 * `"unknown"` bila Midtrans tidak mengenal order id itu (pembeli belum
 * memilih metode di Snap); `null` bila gagal dihubungi.
 */
export async function fetchTransactionStatus(
  orderId: string,
): Promise<MidtransStatus | "unknown" | null> {
  const serverKey = serverEnv.MIDTRANS_SERVER_KEY;
  if (!serverKey) return null;
  try {
    const response = await fetch(
      `${baseUrls().api}/v2/${encodeURIComponent(orderId)}/status`,
      {
        headers: { Accept: "application/json", Authorization: authHeader(serverKey) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      },
    );
    if (!response.ok) return null;
    const body: unknown = await response.json();
    // Status API mengembalikan HTTP 200 dengan `status_code` "404" untuk order tak dikenal.
    if (
      typeof body === "object" &&
      body !== null &&
      "status_code" in body &&
      body.status_code === "404"
    ) {
      return "unknown";
    }
    const parsed = midtransStatusSchema.safeParse(body);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Argumen `record_payment_notification()` — dipakai webhook dan cron
 * rekonsiliasi. Klien service role dioper pemanggil (hanya `app/api/*`).
 *
 * Tipe hasil generator menandai argumen teks sebagai `string` walau fungsi
 * menerima `null` (Supabase tidak membaca nullability argumen), jadi
 * pelebaran tipenya dilakukan sekali di sini.
 */
export function paymentNotificationArgs(input: {
  orderId: string;
  status: Enums<"payment_status">;
  grossAmount: number;
  providerTransactionId: string | null;
  method: string | null;
  raw: MidtransStatus | null;
}) {
  return {
    p_order_id: input.orderId,
    p_status: input.status,
    p_gross_amount: input.grossAmount,
    p_provider_transaction_id: input.providerTransactionId as string,
    p_method: input.method as string,
    p_raw: input.raw as Json,
  };
}
