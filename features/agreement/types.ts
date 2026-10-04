import type {
  BarterVerdict,
  DeliveryMethod,
  TransactionStatus,
  TransactionType,
  UserSummary,
} from "@/types/domain";

import type { BarterTerms, SaleTerms } from "./schema";

export type AgreementState =
  "draft" | "pending_signatures" | "locked" | "superseded" | "cancelled";

/** `terms` yang sudah dibaca skema, dibedakan menurut jenis transaksi. */
export type ParsedTerms =
  | ({ kind: "sale" } & SaleTerms)
  | ({ kind: "barter" } & Omit<BarterTerms, "balancePayment"> & {
        balancePayment: {
          amount: number;
          payer: "buyer" | "supplier";
          payerName: string;
        } | null;
      });

export type AgreementSignature = {
  role: "supplier" | "buyer";
  name: string;
  isViewer: boolean;
  signedAt: string | null;
  /** Potongan hash IP untuk jejak audit (DEAL-06). Bukan IP itu sendiri. */
  ipHashShort: string | null;
};

export type AgreementVersion = {
  id: string;
  version: number;
  state: AgreementState;
  terms: ParsedTerms;
  deliveryMethod: DeliveryMethod;
  scheduledAt: string | null;
  note: string | null;
  createdAt: string;
  createdByName: string;
  createdByViewer: boolean;
  lockedAt: string | null;
  supersededByVersion: number | null;
  signatures: AgreementSignature[];
  /** Perubahan dibanding versi sebelumnya, dalam kalimat pendek. */
  changes: string[];
};

export type AgreementParty = UserSummary & {
  role: "supplier" | "buyer";
  isViewer: boolean;
};

export type BarterAssessmentSnapshot = {
  offeredTotal: number;
  requestedTotal: number;
  gapAmount: number;
  gapPercent: number;
  verdict: BarterVerdict;
  warningAcknowledged: boolean;
};

export type AgreementDocument = {
  transactionId: string;
  transactionStatus: TransactionStatus;
  type: TransactionType;
  listingTitle: string;
  viewerRole: "supplier" | "buyer";
  supplier: AgreementParty;
  buyer: AgreementParty;
  /** Urut naik: versi 1 lebih dulu. */
  versions: AgreementVersion[];
  /** Versi yang berlaku sekarang (menunggu atau terkunci). */
  currentVersion: number | null;
  /** Penilaian barter dari penawaran — null untuk jual-beli. */
  barterAssessment: BarterAssessmentSnapshot | null;
  /** Pengguna boleh ACC versi yang berlaku sekarang. */
  viewerCanSign: boolean;
  /** Pengguna boleh membuat revisi (versi berlaku belum terkunci). */
  viewerCanRevise: boolean;
};

/* --- Komposer ------------------------------------------------------------- */

export type ComposerBarterItem = {
  key: string;
  name: string;
  unit: string;
  valuePerUnit: number;
  /** Stok inventaris penawar (BR-04). `null` bila tidak terlihat oleh pengguna ini. */
  maxQuantity: number | null;
};

export type AgreementComposerData = {
  transactionId: string;
  type: TransactionType;
  mode: "create" | "revise";
  baseAgreementId: string | null;
  baseVersion: number | null;
  /** Sudah ada tanda tangan pada versi dasar — revisi akan membatalkannya. */
  baseHasSignatures: boolean;
  listing: {
    title: string;
    unit: string;
    pricePerUnit: number | null;
    /** Tersedia dikurangi ditahan transaksi lain. */
    maxQuantity: number;
  };
  serviceFeePercent: number;
  supplierName: string;
  buyerName: string;
  defaults: {
    deliveryMethod: DeliveryMethod;
    scheduledDate: string;
    scheduledTime: string;
    note: string;
    sale: { quantity: number; unitPrice: number } | null;
    barter: {
      supplierQuantity: number;
      buyerItems: { key: string; quantity: number }[];
      balanceAmount: number;
      balancePayer: "buyer" | "supplier";
    } | null;
  };
  barter: {
    supplierItem: { name: string; unit: string; valuePerUnit: number };
    buyerItems: ComposerBarterItem[];
  } | null;
};

/** Ringkasan kesepakatan untuk halaman detail transaksi. */
export type AgreementOverview = {
  transactionId: string;
  type: TransactionType;
  current: AgreementVersion | null;
  versionCount: number;
  viewerCanSign: boolean;
};
