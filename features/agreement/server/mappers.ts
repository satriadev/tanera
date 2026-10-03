import "server-only";

import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { toUserSummary, type ProfileSummaryRow } from "@/lib/profile";
import type { Tables } from "@/types/database";

import { barterTermsSchema, saleTermsSchema } from "../schema";
import type {
  AgreementParty,
  AgreementSignature,
  AgreementState,
  ParsedTerms,
} from "../types";

/**
 * Baris `agreements` / `agreement_signatures` → tipe domain.
 *
 * `terms` adalah jsonb: dibaca lewat skema Zod, bukan di-cast. Isi yang
 * tidak cocok berarti data rusak — dilempar sebagai `AppError`, ditangkap
 * `error.tsx`, dan dicatat. Tidak ditambal diam-diam.
 */

export function parseTerms(
  row: Pick<Tables<"agreements">, "id" | "terms">,
  type: Tables<"transactions">["type"],
  parties: {
    supplierId: string;
    buyerId: string;
    supplierName: string;
    buyerName: string;
  },
): ParsedTerms {
  if (type === "sale") {
    const parsed = saleTermsSchema.safeParse(row.terms);
    if (!parsed.success) return corrupt(row.id, parsed.error.message);
    return { kind: "sale", ...parsed.data };
  }

  const parsed = barterTermsSchema.safeParse(row.terms);
  if (!parsed.success) return corrupt(row.id, parsed.error.message);
  const balance = parsed.data.balancePayment;
  const payer = balance?.payerId === parties.supplierId ? "supplier" : "buyer";

  return {
    kind: "barter",
    supplierSide: parsed.data.supplierSide,
    buyerSide: parsed.data.buyerSide,
    balancePayment: balance
      ? {
          amount: balance.amount,
          payer,
          payerName: payer === "supplier" ? parties.supplierName : parties.buyerName,
        }
      : null,
  };
}

function corrupt(agreementId: string, detail: string): never {
  logger.error("Isi kesepakatan tidak sesuai skema", { agreementId, detail });
  throw new AppError("UNKNOWN");
}

export function toParty(
  row: ProfileSummaryRow | undefined,
  role: "supplier" | "buyer",
  viewerId: string,
): AgreementParty {
  return { ...toUserSummary(row), role, isViewer: row?.id === viewerId };
}

export function toSignatures(
  agreementId: string,
  signatures: Tables<"agreement_signatures">[],
  supplier: AgreementParty,
  buyer: AgreementParty,
): AgreementSignature[] {
  return [supplier, buyer].map((party) => {
    const row = signatures.find(
      (s) => s.agreement_id === agreementId && s.signer_id === party.id,
    );
    return {
      role: party.role,
      name: party.fullName,
      isViewer: party.isViewer,
      signedAt: row?.signed_at ?? null,
      ipHashShort: row?.ip_hash ? row.ip_hash.slice(0, 12) : null,
    };
  });
}

export function toAgreementState(state: Tables<"agreements">["state"]): AgreementState {
  return state;
}
