"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { requireOnboardedUser } from "@/lib/auth/guards";
import { AppError } from "@/lib/errors";
import { ok, err, type ActionResult } from "@/lib/result";
import { logger } from "@/lib/logger";
import { openThread } from "@/features/chat";
import { startPurchase } from "@/features/transaction";

import { getListingDetail } from "./queries";
import { registerListingForTrade } from "./tradeBridge";

const purchaseInputSchema = z.object({
  listingId: z.string().min(1, "ID listing tidak valid"),
  quantity: z.number().positive("Kuantitas harus lebih dari 0"),
});

/**
 * Memulai negosiasi pembelian (Fase 7.3, MKT-08).
 * Menegakkan BR-03 (tidak bisa membeli produk sendiri) dan batas kuantitas.
 */
export async function startPurchaseNegotiation(
  input: unknown,
): Promise<ActionResult<{ threadId: string; redirectUrl: string }>> {
  try {
    // 1. Autentikasi
    const user = await requireOnboardedUser();

    // 2. Validasi input
    const parsed = purchaseInputSchema.safeParse(input);
    if (!parsed.success) {
      return err("VALIDATION_FAILED");
    }

    const { listingId, quantity } = parsed.data;

    // 3. Ambil data listing untuk otorisasi domain
    const listing = await getListingDetail(listingId, user.id);
    if (!listing) {
      return err("NOT_FOUND");
    }

    // BR-03: Supplier tidak bisa membeli listing miliknya sendiri
    if (listing.supplier.id === user.id) {
      return err("LISTING_OWN_ITEM");
    }

    // Periksa status ketersediaan
    if (listing.status !== "active") {
      return err("LISTING_NOT_ACTIVE");
    }

    // Validasi kuantitas <= stok tersedia
    if (quantity > listing.quantityAvailable) {
      return err("LISTING_INSUFFICIENT_QUANTITY");
    }

    // 4. Buat transaksi `negotiating` + ruang obrolan lewat modul transaksi.
    //    Listing katalog disalin dulu ke data tiruan modul itu (lib/mock/bridge).
    if (!(await registerListingForTrade(user, listingId))) return err("NOT_FOUND");
    const purchase = await startPurchase({ listingId, quantity });
    if (!purchase.ok) return err(purchase.code, purchase.fieldErrors);
    const { threadId } = purchase.data;
    logger.info("marketplace.startPurchaseNegotiation berhasil", {
      listingId,
      buyerId: user.id,
      quantity,
      threadId,
    });

    // 5. Revalidate
    revalidatePath("/jelajah");
    revalidatePath(`/jelajah/${listingId}`);

    return ok({
      threadId,
      redirectUrl: `/obrolan/${threadId}`,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return err(error.code);
    }
    logger.error("marketplace.startPurchaseNegotiation error tidak terduga", {
      error: error instanceof Error ? error.message : String(error),
    });
    return err("UNKNOWN");
  }
}

const inquiryInputSchema = z.object({
  listingId: z.string().min(1, "ID listing tidak valid"),
});

/**
 * Menanyakan produk ke supplier (Fase 7.4).
 * Membuka ruang obrolan langsung terkait produk tanpa membuat transaksi langsung.
 */
export async function startInquiry(
  input: unknown,
): Promise<ActionResult<{ threadId: string; redirectUrl: string }>> {
  try {
    const user = await requireOnboardedUser();

    const parsed = inquiryInputSchema.safeParse(input);
    if (!parsed.success) {
      return err("VALIDATION_FAILED");
    }

    const { listingId } = parsed.data;
    const listing = await getListingDetail(listingId, user.id);
    if (!listing) {
      return err("NOT_FOUND");
    }

    if (listing.supplier.id === user.id) {
      return err("LISTING_OWN_ITEM");
    }

    // Buka (atau pakai ulang) ruang obrolan untuk pasangan pembeli + listing.
    if (!(await registerListingForTrade(user, listingId))) return err("NOT_FOUND");
    const thread = await openThread({ listingId });
    if (!thread.ok) return err(thread.code);
    const { threadId } = thread.data;

    return ok({
      threadId,
      redirectUrl: `/obrolan/${threadId}`,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return err(error.code);
    }
    return err("UNKNOWN");
  }
}
