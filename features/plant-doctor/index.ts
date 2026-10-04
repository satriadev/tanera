/**
 * Kontrak publik fitur `plant-doctor`.
 *
 * Satu-satunya yang diimpor oleh fitur lain.
 * Arah ketergantungan: app/ → features/ → lib/ → types/.
 */

// Tipe domain
export type { DiagnosisSummary, DiagnosisDetail, DiagnosisStep } from "./types";

// Skema
export { DIAGNOSIS_MODES, plantDoctorInputSchema } from "./schema";
export type { DiagnosisMode, PlantDoctorInput } from "./schema";

// Komponen (client-safe)
export { PlantDoctorScanner } from "./components/PlantDoctorScanner";
export { DiagnosisResultCard } from "./components/DiagnosisResultCard";
export { DiagnosisHistoryCard } from "./components/DiagnosisHistoryCard";

// Server Actions
export { markDiagnosisHelpful, askCommunityFromDiagnosis } from "./server/actions";
