import type {
  DeliveryMethod,
  DeliveryStatus,
  EscrowState,
  TransactionStatus,
  TransactionType,
  UserSummary,
} from "@/types/domain";

/** Peran pengguna yang sedang melihat, relatif terhadap satu transaksi. */
export type ViewerRole = "supplier" | "buyer";

/**
 * Satu kalimat "menunggu apa, dari siapa" — SPEC.md §4.9 — beserta satu aksi
 * utama bila giliran ada pada pengguna yang melihat.
 */
export type NextStep = {
  /** Siapa yang harus bertindak. */
  actor: "viewer" | "counterpart" | "none";
  tone: "action" | "waiting" | "done" | "cancelled";
  text: string;
  action: { label: string; href: string } | null;
};

export type TransactionListItem = {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  viewerRole: ViewerRole;
  counterpart: UserSummary;
  listing: { id: string; title: string; imagePath: string | null };
  quantity: number | null;
  unit: string;
  totalAmount: number;
  nextStep: NextStep;
  threadId: string | null;
  updatedAt: string;
};

export type TransactionEvent = {
  id: number;
  fromStatus: TransactionStatus | null;
  toStatus: TransactionStatus;
  actorName: string | null;
  actorIsViewer: boolean;
  note: string | null;
  createdAt: string;
};

/** Tahap besar transaksi untuk tracking bar tingkat transaksi. */
export type TransactionStage = {
  key: "negotiation" | "agreement" | "payment" | "delivery" | "done";
  label: string;
  reachedAt: string | null;
};

export type CounterpartContact = {
  fullName: string;
  phone: string;
  address: string;
};

export type TransactionDetail = TransactionListItem & {
  unitPrice: number | null;
  serviceFee: number;
  escrowState: EscrowState;
  agreementLocked: boolean;
  /** Pihak yang membayar (pembeli, atau pembayar uang penyeimbang barter). */
  payerIsViewer: boolean;
  /** Ada uang yang melewati rekening bersama. */
  usesEscrow: boolean;
  cancelReason: string | null;
  cancelledByViewer: boolean;
  completedAt: string | null;
  createdAt: string;
  stages: TransactionStage[];
  currentStageIndex: number;
  events: TransactionEvent[];
  /** `null` sampai kesepakatan terkunci — SPEC.md §9.9. */
  contact: CounterpartContact | null;
  canCancel: boolean;
  canReview: boolean;
  hasReview: boolean;
  /** Ringkasan pengantaran untuk kartu di halaman detail. */
  deliveries: {
    id: string;
    direction: "supplier_to_buyer" | "buyer_to_supplier";
    method: DeliveryMethod;
    status: DeliveryStatus;
    viewerIsSender: boolean;
  }[];
};

export type TransactionTab = "perlu-tindakan" | "berjalan" | "selesai" | "dibatalkan";
export type TransactionRoleFilter = "semua" | "beli" | "jual";
export type TransactionTypeFilter = "semua" | "jual-beli" | "barter";

export type TransactionListFilter = {
  tab: TransactionTab;
  role: TransactionRoleFilter;
  type: TransactionTypeFilter;
};

export type TransactionCounts = Record<TransactionTab, number>;

/** Data pembuka dialog `Beli` di halaman detail listing (MKT-08). */
export type PurchaseListing = {
  id: string;
  title: string;
  unit: string;
  pricePerUnit: number;
  /** Tersedia dikurangi yang sudah ditahan. */
  quantityAvailable: number;
};
