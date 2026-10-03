# Tanera

Platform ekosistem pangan hiperlokal berbasis AI. Setiap pengguna adalah **Prosumer** — produsen sekaligus konsumen — dengan dua tipe transaksi setara: **Jual-Beli** (uang + rekening bersama) dan **Barter** (tukar barang + penilaian AI).

Enam modul: Autentikasi & Reputasi · Marketplace · Diskusi & Escrow · Logistik & AI Cuaca · Forum Komunitas · AI Plant Doctor.

---

## Tech Stack

| Bagian    | Teknologi                                          |
| --------- | -------------------------------------------------- |
| Framework | Next.js 16 (App Router, Server Actions)            |
| UI        | React 19, TypeScript strict                        |
| Styling   | Tailwind CSS 3 + shadcn/ui, font Montserrat        |
| Database  | Supabase Postgres + PostGIS, Row Level Security    |
| Auth      | Supabase Auth via `@supabase/ssr` (sesi di cookie) |
| AI        | Gemini — model dari `GEMINI_MODEL`                 |
| Validasi  | Zod                                                |

---

## Memulai

Prasyarat: Node.js **20.9+** (lihat `.nvmrc`) dan akun [Supabase](https://supabase.com/dashboard).

```bash
git clone <url-repo> && cd tanera
nvm use
npm install
cp .env.example .env.local
```

Isi minimum di `.env.local` (ambil dari **Project Settings → API** di Supabase):

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx
SUPABASE_SERVICE_ROLE_KEY=xxxxxxxxxxxx
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Variabel selebihnya — pembayaran, cuaca, AI, rate limit, cron, pemantauan — ada di `.env.example` lengkap dengan keterangan dan dari mana nilainya diambil. Semuanya opsional sampai modulnya mulai dikerjakan.

> `.env.local` ada di `.gitignore` — jangan pernah meng-_commit_ kredensial.
> `SUPABASE_SERVICE_ROLE_KEY` melewati RLS; jangan beri awalan `NEXT_PUBLIC_`.

Database — 21 migrasi sudah ada di `supabase/migrations/`:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>   # <project-ref> = subdomain NEXT_PUBLIC_SUPABASE_URL
npm run db:push          # terapkan migrasi
npm run db:types         # hasilkan types/database.ts

# atau, dengan Docker, untuk pengembangan lokal berisi data contoh:
npx supabase start
npm run db:reset         # migrasi + seed.sql
npm run db:types:local   # versi --local dari db:types
```

`db:types` memakai `--linked`, jadi tanpa `supabase link` ia gagal dengan `Cannot find project ref`. Untuk mode lokal pakai `db:types:local`.

Lokasi presisi disimpan terenkripsi, dan kuncinya tidak ada di variabel lingkungan. Sebelum ada pengguna yang menyimpan lokasi, buat secret di Supabase Vault:

```sql
select vault.create_secret(
  '<32+ karakter acak>',
  'location_encryption_key',
  'Kunci enkripsi lokasi presisi pengguna Tanera'
);
```

`seed.sql` membuat secret ini sendiri dengan nilai acak — hanya untuk pengembangan lokal. Bila secret tidak ada, `location_encryption_key()` melempar error yang jelas; itu disengaja, karena menyimpan lokasi presisi tanpa enkripsi adalah kegagalan, bukan keadaan yang boleh dilewati diam-diam. Kunci ini juga **tidak dapat dirotasi sederhana** — rotasi menuntut enkripsi ulang seluruh baris, jadi putuskan nilainya sebelum produksi.

Jalankan:

```bash
npm run dev
```

Untuk pengembangan, matikan **Confirm email** di **Authentication → Sign In / Providers** agar pendaftaran langsung berhasil.

---

## Skrip

```bash
npm run dev            # server pengembangan
npm run build          # build produksi
npm run lint           # ESLint        (lint:fix untuk perbaikan otomatis)
npm run format         # Prettier      (format:check untuk CI)
npm run typecheck      # tsc --noEmit
npm run verify         # gerbang sebelum push
npm run db:types       # regenerasi types/database.ts (proyek ter-link)
npm run db:types:local # idem, untuk Supabase lokal
npm run db:push        # terapkan migrasi
npm run db:reset       # reset database lokal + seed
```

---

## Struktur

```
app/
  (guest)/         landing + legal — header navlink & footer publik
  (auth)/          kerangka masuk/daftar (halamannya dikerjakan tim produk)
  (user)/          rute aplikasi — sidebar di desktop, bottom bar di mobile
features/<nama>/   inti aplikasi: satu folder per wilayah domain
                   index.ts (kontrak publik) · server/ · components/ · hooks/
components/
  ui/              primitif shadcn, tanpa pengetahuan domain
  layout/          app-shell, navigasi, page-header, FAB
  shared/          komponen lintas-fitur, tanpa akses data
lib/
  supabase/        client · server · proxy
  auth/            session · guards
  config/          env · site · nav · constants
  copy.ts geo.ts money.ts date.ts errors.ts result.ts logger.ts utils.ts
types/             domain.ts (database.ts dibuat otomatis setelah migrasi)
```

`lib/ai/` dan `lib/integrations/` dibuat saat modulnya mulai dikerjakan.

Arah ketergantungan: `app/ → features/ → lib/ → types/`, dan `features/ → components/`. Yang tidak boleh dibalik: `app/` tidak memuat logika bisnis (hanya menyusun rute), `lib/` tidak mengimpor dari `features/` atau `components/`, dan antar-fitur hanya lewat `index.ts` masing-masing — bukan `@/features/x/server/...`.

---

## Deploy

Vercel: push ke GitHub → import repo → isi variabel lingkungan untuk lingkup `Production` **dan** `Preview` secara terpisah.

> Preview wajib memakai project Supabase **staging** dan kunci pembayaran **sandbox**. Satu kesalahan di sini berarti uang nyata bergerak dari _branch_ percobaan.

---

## Troubleshooting

**`Variabel lingkungan ... tidak valid` saat start** — validasi di `lib/config/env.ts` memang menggagalkan start, bukan membiarkan `undefined` muncul di tengah jalan. Pesannya menyebut variabel mana yang kurang.

**Variabel terbaca `undefined`** — pastikan berkasnya bernama `.env.local` (bukan `.env`) dan ada di akar project, lalu **restart** dev server.

**Login berhasil tapi langsung logout** — pastikan `proxy.ts` ada dan tidak error. Penyegaran sesi terjadi di dalam `getClaims()`; menghapus pemanggilan itu menyebabkan logout acak.

---

[Next.js](https://nextjs.org/docs) · [Supabase](https://supabase.com/docs) · [Tailwind CSS](https://tailwindcss.com) · [shadcn/ui](https://ui.shadcn.com) · [Lucide](https://lucide.dev)
