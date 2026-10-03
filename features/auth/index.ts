/**
 * Kontrak publik fitur Auth.
 *
 * Fitur lain mengimpor HANYA dari berkas ini (`@/features/auth`).
 * Impor dalam (`@/features/auth/components/loginForm`) dari luar fitur ini
 * adalah pelanggaran batas modul dan diblokir aturan ESLint.
 *
 * Pembacaan sesi dan penjaga rute TIDAK ada di sini — keduanya di
 * `lib/auth/` karena dibutuhkan `app/` dan hampir semua fitur.
 */

export { LoginForm } from "./components/LoginForm";
export { SignUpForm } from "./components/SignUpForm";
export { ForgotPasswordForm } from "./components/ForgotPasswordForm";
export { UpdatePasswordForm } from "./components/UpdatePasswordForm";
export { GoogleButton } from "./components/GoogleButton";

export {
  loginSchema,
  signUpSchema,
  forgotPasswordSchema,
  updatePasswordSchema,
} from "./schema";
export type {
  LoginInput,
  SignUpInput,
  ForgotPasswordInput,
  UpdatePasswordInput,
} from "./schema";

export { authErrorMessage, safeNextPath } from "./utils";
