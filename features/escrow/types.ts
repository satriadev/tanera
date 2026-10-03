import type { EscrowState, TransactionStatus, TransactionType } from "@/types/domain";

export type LedgerEntry = {
  id: number;
  kind: "hold" | "release" | "fee" | "balance_hold" | "balance_release";
  amount: number;
  reason: string;
  /** `Sistem` bila pelaku null (webhook, cron, konfirmasi otomatis). */
  actorLabel: string;
  createdAt: string;
};

export type EscrowSummary = {
  transactionId: string;
  type: TransactionType;
  status: TransactionStatus;
  state: EscrowState;
  /** Uang melewati rekening bersama: jual-beli, atau barter berpenyeimbang. */
  usesEscrow: boolean;
  amount: number;
  serviceFee: number;
  payerName: string | null;
  payeeName: string | null;
  viewerIsPayer: boolean;
  viewerIsPayee: boolean;
  balance: { held: number; released: number; fee: number; remaining: number };
  entries: LedgerEntry[];
  /** Kapan dana dilepas otomatis bila penerima tidak mengonfirmasi (DEAL-08). */
  autoReleaseAt: string | null;
  payment: {
    orderId: string;
    status: string;
    method: string | null;
    paidAt: string | null;
  } | null;
};

export type PaymentPageData = {
  transactionId: string;
  type: TransactionType;
  status: TransactionStatus;
  listingTitle: string;
  payeeName: string;
  amount: number;
  serviceFee: number;
  /** Ringkasan barang untuk ditampilkan di atas tombol bayar. */
  lines: { label: string; detail: string }[];
  canPay: boolean;
  /** Alasan tidak dapat membayar, untuk keadaan kosong/terkunci. */
  blockedReason: "not_payer" | "already_paid" | "not_ready" | null;
};

/** Satu baris riwayat dana di `/pengaturan/pembayaran`. */
export type PaymentActivityItem = {
  transactionId: string;
  listingTitle: string;
  counterpartName: string;
  /** `paid`: Anda membayar · `received`: dana dilepas ke Anda · `held`: dana untuk Anda masih ditahan. */
  direction: "paid" | "received" | "held";
  amount: number;
  /** Status pembayaran gateway, hanya untuk `paid`. */
  paymentStatus: string | null;
  method: string | null;
  at: string;
};

export type PaymentActivity = {
  totals: { paid: number; held: number; received: number };
  items: PaymentActivityItem[];
};
