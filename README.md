# Tanera

Aplikasi Next.js (App Router) + Supabase dengan autentikasi berbasis cookie, Tailwind CSS, dan komponen shadcn/ui.

## Tech Stack

| Bagian | Teknologi |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, Cache Components) |
| Auth | Supabase Auth via `@supabase/ssr` (session tersimpan di cookie) |
| Database | Supabase Postgres |
| Styling | Tailwind CSS 3 + shadcn/ui |
| Runtime | React 19, TypeScript |

---

## Prasyarat

Pastikan versi berikut sudah terinstall:

- [Node.js](https://nodejs.org) **20.9+** (disarankan 22 LTS)
- [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm) (ikut terinstall bersama Node.js)
- Akun dan project di [Supabase](https://supabase.com/dashboard)

Cek versi:

```bash
node -v
npm -v
```

---

## Cara Clone dari GitHub

```bash
git clone https://github.com/satriadev/tanera.git
cd tanera
npm install
```

---

## Setup Supabase

### 1. Buat project Supabase

Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard/project/_). Jika belum punya project, bisa langsung mulai dari [database.new](https://database.new).

Simpan **Project URL** dan **Publishable/Anon Key**-mu, keduanya ada di **Project Settings → API** (atau **Connect** di sidebar project).

### 2. Siapkan environment variables

Salin file contoh env lalu edit nilainya:

```bash
cp .env.example .env.local
```

Isi `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx
```

| Variable | Sumber |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (atau legacy `anon` key) |

> **Catatan key**
> Project ini memakai nama variabel `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` yang mengikuti format key baru Supabase.
> Format key **anon** (legacy) maupun **publishable** bisa dipakai pada variabel ini.
> Kalau di dashboard-mu tertulis `NEXT_PUBLIC_SUPABASE_ANON_KEY`, nilai key-nya tetap bisa dipakai di sini.
> Lihat [pengumuman lengkap Supabase](https://github.com/orgs/supabase/discussions/29260).

> **Penting:** file `.env.local` sudah masuk `.gitignore`, jadi jangan pernah commit kredensial ke repo.

### 3. Konfigurasi Authentication

Supabase bisa mengirim email konfirmasi. Agar login langsung berhasil saat develop:

1. Buka **Authentication → Sign In / Providers**.
2. Matikan toggle **Confirm email**.
3. Pastikan provider **Email** aktif.

---

## Menjalankan Secara Lokal

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

Halaman yang tersedia:

| Route | Keterangan |
| --- | --- |
| `/` | Landing page, publik |
| `/auth/login` | Login |
| `/auth/sign-up` | Registrasi |
| `/auth/forgot-password` | Lupa password |
| `/auth/update-password` | Set password baru |
| `/protected` | Contoh halaman yang butuh login |

Route di luar `/` dan `/auth/*` akan otomatis di-redirect ke `/auth/login` bila belum login. Penjelasan logikanya ada di [`lib/supabase/proxy.ts`](lib/supabase/proxy.ts), yang dipanggil dari [`proxy.ts`](proxy.ts).

Kalau `.env.local` belum diisi, aplikasi tetap bisa dijalankan dan landing page akan menampilkan peringatan env var yang belum terisi — namun login dan semua fitur yang menyentuh Supabase akan gagal.

---

## Scripts

```bash
npm run dev        # server development (http://localhost:3000)
npm run build      # production build
npm run start      # jalankan hasil production build
npm run lint       # ESLint
npm run typecheck  # TypeScript check tanpa emit
```

---

## Struktur Folder

```
app/
  auth/            halaman login, sign up, reset password
  protected/       contoh halaman yang butuh autentikasi
components/
  ui/              komponen shadcn/ui
lib/
  hooks/           custom React hooks
  supabase/        client browser, server, dan session refresh
  utils.ts         helper cn() dan pengecekan env var
proxy.ts           middleware Next.js untuk refresh session Supabase
```

---

## Deploy

### Vercel

1. Push kode ke GitHub.
2. Buka [vercel.com/new](https://vercel.com/new) dan import repo ini.
3. Tambahkan env var `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di **Project Settings → Environment Variables**.
4. Deploy.

Alternatifnya, install **Supabase Integration** di Vercel agar env var terisi otomatis.

### Supabase lokal (opsional)

Kalau ingin menjalankan stack Supabase sepenuhnya di lokal (Postgres + Auth + Storage), ikuti [panduan local development Supabase](https://supabase.com/docs/guides/getting-started/local-development). Butuh Docker, dan pastikan `supabase/config.toml` sudah dibuat dengan `supabase init`.

---

## Troubleshooting

**`Module not found` atau dependency bermasalah**

```bash
rm -rf node_modules .next
npm install
```

**Env var terbaca `undefined`**

Pastikan file bernama `.env.local` (bukan `.env`) dan berada di root project, lalu **restart** dev server — Next.js hanya membaca env saat server start.

**Lint sangat lambat /CTV error**

Pastikan `.next` masuk daftar ignore di `eslint.config.mjs`, lalu jalankan ulang `npm run lint`.

**Login berhasil tapi langsung logout / `Auth session missing`**

Pastikan `proxy.ts` tetap ada dan tidak error. Session refresh terjadi di dalam `getClaims()`, dan menghapus pemanggilan tersebut bisa menyebabkan user logout secara acak.

---

## Stack Reference

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
- [supabase-ssr](https://github.com/supabase/supabase-ssr)
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com)