import { formatRupiah } from "@/lib/money";
import type {
  DeliveryMethod,
  DeliveryStatus,
  TransactionStatus,
  TransactionType,
} from "@/types/domain";

import type { NextStep, TransactionStage, TransactionTab, ViewerRole } from "./types";

/**
 * Logika tampilan transaksi — fungsi murni, aman untuk server maupun klien.
 *
 * Tidak memutuskan apa pun yang mengubah data. Yang diputuskan di sini hanya
 * kalimat, tahap, dan tombol yang ditampilkan; aturan yang sebenarnya tetap
 * ditegakkan Server Action dan fungsi database.
 */

export type NextStepInput = {
  transactionId: string;
  threadId: string | null;
  type: TransactionType;
  status: TransactionStatus;
  viewerRole: ViewerRole;
  counterpartName: string;
  totalAmount: number;
  agreementVersion: number | null;
  viewerSigned: boolean;
  payerIsViewer: boolean;
  payerName: string | null;
  deliveries: {
    status: DeliveryStatus;
    method: DeliveryMethod;
    viewerIsSender: boolean;
  }[];
  hasReview: boolean;
  reviewWindowOpen: boolean;
  cancelledByViewer: boolean;
  cancelReason: string | null;
};

export function describeNextStep(input: NextStepInput): NextStep {
  const base = `/transaksi/${input.transactionId}`;
  const them = input.counterpartName;

  switch (input.status) {
    case "negotiating":
      return {
        actor: "viewer",
        tone: "action",
        text: "Sepakati detail lewat obrolan, lalu buat dokumen kesepakatan.",
        action: input.threadId
          ? { label: "Buka Obrolan", href: `/obrolan/${input.threadId}` }
          : null,
      };

    case "agreement_pending":
    case "agreement_signed": {
      const version = input.agreementVersion ? ` versi ${input.agreementVersion}` : "";
      return input.viewerSigned
        ? {
            actor: "counterpart",
            tone: "waiting",
            text: `Anda sudah ACC. Menunggu ${them} menyetujui kesepakatan${version}.`,
            action: null,
          }
        : {
            actor: "viewer",
            tone: "action",
            text: `Kesepakatan${version} menunggu persetujuan Anda.`,
            action: { label: "Tinjau dan ACC", href: `${base}/kesepakatan` },
          };
    }

    case "awaiting_payment":
      return input.payerIsViewer
        ? {
            actor: "viewer",
            tone: "action",
            text:
              input.type === "sale"
                ? `Bayar ${formatRupiah(input.totalAmount)}. Dana ditahan Tanera sampai Anda mengonfirmasi penerimaan.`
                : `Bayar uang penyeimbang ${formatRupiah(input.totalAmount)}. Dana ditahan Tanera sampai barter selesai.`,
            action: { label: "Bayar Sekarang", href: `${base}/bayar` },
          }
        : {
            actor: "counterpart",
            tone: "waiting",
            text: `Menunggu ${input.payerName ?? them} membayar ${formatRupiah(input.totalAmount)}.`,
            action: null,
          };

    case "paid_in_escrow":
    case "preparing":
    case "in_transit":
    case "arrived":
    case "received":
      return deliveryStep(input, base);

    case "completed":
      if (input.viewerRole === "buyer" && input.type === "sale" && !input.hasReview) {
        return input.reviewWindowOpen
          ? {
              actor: "viewer",
              tone: "action",
              text: "Transaksi selesai. Beri ulasan untuk membantu tetangga lain.",
              action: { label: "Beri Ulasan", href: `${base}/ulasan` },
            }
          : { actor: "none", tone: "done", text: "Transaksi selesai.", action: null };
      }
      return { actor: "none", tone: "done", text: "Transaksi selesai.", action: null };

    case "cancelled":
      return {
        actor: "none",
        tone: "cancelled",
        text: `Dibatalkan oleh ${input.cancelledByViewer ? "Anda" : them}${
          input.cancelReason ? `: ${input.cancelReason}` : "."
        }`,
        action: null,
      };
  }
}

function deliveryStep(input: NextStepInput, base: string): NextStep {
  const logistics = `${base}/pengantaran`;
  const them = input.counterpartName;

  // Prioritas 1 — barang untuk Anda sudah tiba: Anda yang harus bertindak.
  const toConfirm = input.deliveries.find(
    (d) => !d.viewerIsSender && d.status === "arrived",
  );
  if (toConfirm) {
    return {
      actor: "viewer",
      tone: "action",
      text:
        toConfirm.method === "buyer_pickup"
          ? "Barang siap diambil. Setelah diambil dan diperiksa, konfirmasi penerimaan."
          : "Barang sudah tiba. Periksa kondisinya, lalu konfirmasi penerimaan.",
      action: { label: "Konfirmasi Penerimaan", href: logistics },
    };
  }

  // Prioritas 2 — pengantaran Anda belum sampai tujuan.
  const mine = input.deliveries.find(
    (d) => d.viewerIsSender && d.status !== "arrived" && d.status !== "received",
  );
  if (mine) {
    const next: Record<string, { text: string; label: string }> = {
      awaiting_confirmation: {
        text: "Dana sudah aman di rekening bersama. Mulai proses pesanan Anda.",
        label: "Mulai Proses",
      },
      preparing:
        mine.method === "buyer_pickup"
          ? {
              text: "Siapkan barang, lalu tandai siap diambil.",
              label: "Tandai Siap Diambil",
            }
          : {
              text: "Kemas barang mengikuti saran logistik, lalu berangkatkan.",
              label: "Tandai Berangkat",
            },
      in_transit: {
        text: "Barang dalam perjalanan. Tandai tiba saat sudah diserahkan.",
        label: "Tandai Tiba",
      },
    };
    const step = next[mine.status];
    if (step) {
      return {
        actor: "viewer",
        tone: "action",
        text: step.text,
        action: { label: step.label, href: logistics },
      };
    }
  }

  // Selebihnya: menunggu pihak lain.
  const theirs = input.deliveries.find(
    (d) => !d.viewerIsSender && d.status !== "received",
  );
  if (theirs) {
    const waiting: Record<DeliveryStatus, string> = {
      awaiting_confirmation: `Menunggu ${them} mulai memproses pesanan.`,
      preparing: `${them} sedang menyiapkan barang.`,
      in_transit: `Barang dari ${them} sedang dalam perjalanan.`,
      arrived: "Barang sudah tiba.",
      received: "Barang sudah diterima.",
    };
    return {
      actor: "counterpart",
      tone: "waiting",
      text: waiting[theirs.status],
      action: { label: "Lihat Pengantaran", href: logistics },
    };
  }

  const myArrived = input.deliveries.find(
    (d) => d.viewerIsSender && d.status === "arrived",
  );
  if (myArrived) {
    return {
      actor: "counterpart",
      tone: "waiting",
      text: `Barang sudah tiba. Menunggu ${them} mengonfirmasi penerimaan.`,
      action: { label: "Lihat Pengantaran", href: logistics },
    };
  }

  return {
    actor: "none",
    tone: "waiting",
    text: "Pengantaran sedang berjalan.",
    action: { label: "Lihat Pengantaran", href: logistics },
  };
}

/* --- Tahap besar ---------------------------------------------------------- */

/**
 * Tahap transaksi untuk tracking bar tingkat transaksi.
 *
 * `Pembayaran` hanya ada bila uang melewati rekening bersama: selalu untuk
 * jual-beli, dan untuk barter hanya bila ada uang penyeimbang (DEAL-11/12).
 */
export function buildStages(
  usesEscrow: boolean,
  reached: Partial<Record<TransactionStage["key"], string>>,
): TransactionStage[] {
  const all: TransactionStage[] = [
    { key: "negotiation", label: "Negosiasi", reachedAt: reached.negotiation ?? null },
    { key: "agreement", label: "Kesepakatan", reachedAt: reached.agreement ?? null },
    { key: "payment", label: "Pembayaran", reachedAt: reached.payment ?? null },
    { key: "delivery", label: "Pengantaran", reachedAt: reached.delivery ?? null },
    { key: "done", label: "Selesai", reachedAt: reached.done ?? null },
  ];
  return usesEscrow ? all : all.filter((stage) => stage.key !== "payment");
}

const STAGE_OF_STATUS: Record<TransactionStatus, TransactionStage["key"]> = {
  negotiating: "negotiation",
  agreement_pending: "agreement",
  agreement_signed: "agreement",
  awaiting_payment: "payment",
  paid_in_escrow: "delivery",
  preparing: "delivery",
  in_transit: "delivery",
  arrived: "delivery",
  received: "done",
  completed: "done",
  cancelled: "negotiation",
};

export function stageIndexOf(
  status: TransactionStatus,
  stages: TransactionStage[],
  statusBeforeCancel: TransactionStatus | null,
): number {
  const effective =
    status === "cancelled" ? (statusBeforeCancel ?? "negotiating") : status;
  const key = STAGE_OF_STATUS[effective];
  const index = stages.findIndex((stage) => stage.key === key);
  if (status === "completed") return stages.length;
  return index === -1 ? 0 : index;
}

/* --- Pengelompokan daftar -------------------------------------------------- */

export function tabOf(status: TransactionStatus, nextStep: NextStep): TransactionTab {
  if (status === "cancelled") return "dibatalkan";
  if (status === "completed")
    return nextStep.actor === "viewer" ? "perlu-tindakan" : "selesai";
  return nextStep.actor === "viewer" ? "perlu-tindakan" : "berjalan";
}

export const TRANSACTION_TABS: { value: TransactionTab; label: string }[] = [
  { value: "perlu-tindakan", label: "Perlu Tindakan" },
  { value: "berjalan", label: "Berjalan" },
  { value: "selesai", label: "Selesai" },
  { value: "dibatalkan", label: "Dibatalkan" },
];

/** Status yang masih boleh dibatalkan — SPEC.md §9.1, ditambah syarat dana belum ditahan. */
export const CANCELLABLE_STATUSES: readonly TransactionStatus[] = [
  "negotiating",
  "agreement_pending",
  "agreement_signed",
  "awaiting_payment",
];
