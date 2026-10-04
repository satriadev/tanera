import type { AgreementCardData } from "@/components/shared/AgreementCard";
import type {
  TradeMode,
  TransactionStatus,
  TransactionType,
  UserSummary,
} from "@/types/domain";

export type ChatListingRef = {
  id: string;
  title: string;
  imagePath: string | null;
  tradeMode: TradeMode;
  unit: string;
  pricePerUnit: number | null;
};

export type ChatThreadSummary = {
  id: string;
  listing: ChatListingRef;
  counterpart: UserSummary;
  viewerRole: "supplier" | "buyer";
  lastMessage: { preview: string; at: string; fromViewer: boolean } | null;
  unreadCount: number;
  transaction: { id: string; status: TransactionStatus; type: TransactionType } | null;
};

export type ChatMessageKind = "text" | "image" | "system" | "agreement";

export type ChatMessage = {
  id: string;
  kind: ChatMessageKind;
  body: string | null;
  /** URL gambar yang siap dirender (URL bertanda tangan atau data URL). */
  imageUrl: string | null;
  fromViewer: boolean;
  senderName: string | null;
  createdAt: string;
  agreement: AgreementCardData | null;
  /** Hanya di klien: pesan optimistis yang belum dikonfirmasi server. */
  delivery?: "sending" | "failed";
};

export type ChatThreadDetail = ChatThreadSummary & {
  messages: ChatMessage[];
  /** Kapan mitra terakhir membuka ruang ini — untuk penanda `Dibaca`. */
  counterpartLastReadAt: string | null;
};

export type ThreadRoleFilter = "semua" | "beli" | "jual";
