/**
 * Kontrak publik fitur Obrolan — DEAL-01, DEAL-02.
 *
 * Diimpor oleh `app/`. `ChatRoom` menerima panel konteks sebagai `aside`
 * (ReactNode) supaya fitur transaksi dan kesepakatan tidak perlu diimpor
 * dari dalam komponen klien obrolan.
 */

export { ChatListingCard } from "./components/ChatListingCard";
export { ChatRoom } from "./components/ChatRoom";
export { ThreadFilters, ThreadList } from "./components/ThreadList";

export { countUnreadThreads, getThread, listThreads } from "./server/queries";
export {
  fetchMessagesSince,
  markThreadRead,
  openThread,
  sendMessage,
} from "./server/actions";

export { threadFilterSchema } from "./schema";
export type { ChatThreadDetail, ChatThreadSummary, ThreadRoleFilter } from "./types";
