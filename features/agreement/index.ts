/**
 * Kontrak publik fitur Kesepakatan — DEAL-03 sampai DEAL-06.
 *
 * Diimpor oleh `app/`. Client Component fitur lain tidak mengimpor berkas
 * ini (memuat kueri `server-only`); halaman meneruskan lewat props.
 */

export { AgreementComposerDialog } from "./components/AgreementComposerDialog";
export { AgreementDocumentView } from "./components/AgreementDocumentView";
export {
  AgreementSummaryCard,
  signConsequences,
} from "./components/AgreementSummaryCard";
export { AgreementVersionHistory } from "./components/AgreementVersionHistory";
export { PrintButton } from "./components/PrintButton";
export { SignaturePanel } from "./components/SignaturePanel";
export { TermsTable } from "./components/TermsTable";

export {
  getAgreementComposer,
  getAgreementDocument,
  getAgreementOverview,
} from "./server/queries";
export { saveAgreement, signAgreement } from "./server/actions";

export { documentNumber } from "./utils";
export type {
  AgreementComposerData,
  AgreementDocument,
  AgreementOverview,
  AgreementVersion,
} from "./types";

/** Skema `agreements.terms` — dibaca mapper fitur lain (kartu kesepakatan di obrolan). */
export { barterTermsSchema, saleTermsSchema } from "./schema";
