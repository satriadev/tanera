# Tanera

**Era Baru Rantai Pasok Pertanian Digital**

Platform ekosistem pangan hiperlokal berbasis AI yang memberdayakan warga perkotaan untuk mencapai kemandirian pangan di lingkungan tempat tinggalnya. Setiap pengguna adalah **Prosumer** produsen sekaligus konsumen dengan dua tipe transaksi setara: **Jual-Beli** (uang + rekening bersama) dan **Barter** (tukar barang + penilaian AI).

Enam modul: Autentikasi & Reputasi · Marketplace · Diskusi & Escrow · Logistik & AI Cuaca · Forum Komunitas · AI Plant Doctor.

> Karya **Gelokk Team** (Universitas Udayana) untuk Hackathon Competition **FIK FAIR 2026** — UPN "Veteran" Jakarta. Tema: _IGNITE: Inspiring Growth, Networking, Innovation, Technology, and Exploration_.

| Tautan                    | Alamat                                       |
| ------------------------- | -------------------------------------------- |
| **Link Domain (aplikasi)** | `https://tanera.vercel.app`                 |


---

## Daftar Isi

- [Latar Belakang](#latar-belakang)
- [Solusi: Tanera](#solusi-tanera)
- [Fitur Utama](#fitur-utama)
- [Keunggulan](#keunggulan)
- [Alur Pengguna](#alur-pengguna)
- [Arsitektur](#arsitektur)
- [Tech Stack](#tech-stack)
- [Memulai](#memulai)
- [Skrip](#skrip)
- [Struktur](#struktur)
- [Deploy](#deploy)
- [Troubleshooting](#troubleshooting)
- [Dampak, SDGs, dan Pengembangan](#dampak-sdgs-dan-pengembangan)
- [Batasan Versi Saat Ini](#batasan-versi-saat-ini)
- [Tim](#tim)
- [Orisinalitas dan Penggunaan AI Generatif](#orisinalitas-dan-penggunaan-ai-generatif)
- [Referensi](#referensi)

---

## Latar Belakang

Ketidakpastian telah menjadi karakteristik utama kehidupan masyarakat abad ke-21. Perubahan iklim membuat pola cuaca semakin sulit diprediksi, dan laporan IPCC (2023) menegaskan bahwa frekuensi serta intensitas cuaca ekstrem terus meningkat. Proyeksi untuk Indonesia periode 2026–2050 (skenario RCP 4.5) menunjukkan suhu rata-rata Sumatra dan Jawa naik 0,6–1°C dan curah hujan tahunan Jawa menurun hingga 5% (Estiningtyas dkk., 2024). Dampaknya tidak hanya terasa pada skala makro, tetapi juga merambat hingga ketersediaan pangan sehari-hari di lingkungan tempat tinggal. Studi 25 tahun (2001–2025) di Boja, Jawa Tengah, menunjukkan petani telah mengembangkan strategi adaptasi, tetapi strategi itu memiliki _hidden costs_ yang signifikan (Basuki dkk., 2026).

Di kawasan perkotaan, _urban farming_ diakui sebagai solusi potensial (Maharani & Eitiveni, 2026), namun inisiatif komunitas masih terhambat oleh:

- **Koordinasi informal dan data yang terbatas** — alat yang dipakai terbagi-bagi.
- **Kurangnya pengetahuan dan keterampilan, serta akses pasar yang terbatas** (Hidayah dkk., 2025).
- **Keterbatasan lahan dan kendala teknis** (Universitas Brawijaya, 2025).
- **Proses pemberdayaan** — keberlanjutan _urban farming_ tidak hanya bergantung pada teknologi (Sumiati & Falasifah, 2025).

**Celah yang diisi Tanera.** Kerangka _Digital Twin_ untuk komunitas _urban farming_ (Maharani & Eitiveni, 2026) belum menyentuh transaksi langsung antar-warga. Prototipe layanan digital _urban farming_ (Eitiveni dkk., 2026) sudah memuat tutorial, konsultasi pakar, forum, pengingat jadwal, pencatatan tanaman, dan _marketplace_, tetapi belum mencakup barter otomatis. Pemanfaatan Multimodal LLM untuk diagnosis tanaman, integrasi cuaca _real-time_ ke logistik pangan, dan sistem kepercayaan komunitas pun masih jarang disentuh dalam satu platform terpadu.

### Rumusan masalah

1. Bagaimana merancang platform ekosistem pangan hiperlokal berbasis web yang memungkinkan warga perkotaan saling menjual dan membarter hasil panen secara efisien, adil, dan aman dalam radius yang terjangkau?
2. Bagaimana memanfaatkan Multimodal LLM (Gemini Flash) untuk mendiagnosis penyakit tanaman secara _real-time_, memberi solusi penanganan organik, serta berperan sebagai asisten komunitas dan arbiter barter yang netral?
3. Bagaimana mengintegrasikan data cuaca _real-time_ dari BMKG dan Open-Meteo ke dalam logistik pengantaran agar pengiriman beradaptasi dengan ketidakpastian cuaca dan meminimalkan kerusakan barang?
4. Bagaimana membangun sistem kepercayaan (_Trust Score_) dan transaksi aman (_Escrow_ dan Dokumen Kesepakatan Digital) yang mendorong kejujuran, kolaborasi, dan partisipasi aktif?
5. Bagaimana merancang forum komunitas yang interaktif sehingga pengetahuan pertanian lokal terdokumentasi, dibagikan, dan diwariskan antar-generasi warga?

---

## Solusi: Tanera

Tanera adalah platform ekosistem pangan hiperlokal berbasis web dan kecerdasan buatan (Multimodal Large Language Model). Pengguna memiliki peran ganda dan setara:

- **Supplier** — mengunggah hasil panen ke katalog dan menentukan statusnya: **Hanya Dijual**, **Hanya Barter**, atau **Bisa Keduanya**.
- **Pembeli / Mitra Barter** — menelusuri katalog tetangga untuk membeli dengan uang atau mengajukan tukar barang dari inventaris pribadinya.

Tanera menjawab ketidakpastian **cuaca**, **harga**, dan **kepercayaan** antar-warga melalui lima komponen yang saling terhubung: pasar hiperlokal berbasis GPS, AI berbasis Gemini Flash, ruang diskusi dan transaksi aman, logistik peka cuaca, serta forum komunitas dengan sistem reputasi. Aplikasi berbasis web, jadi dapat diakses lewat peramban di perangkat apa pun tanpa instalasi tambahan.

### Target pengguna

- Warga perkotaan pelaku _urban farming_ skala rumah tangga.
- Rumah tangga yang mencari pangan segar di sekitar tempat tinggal.
- Pemula dalam berkebun.
- Kelompok dan komunitas warga: kelompok tani kota, PKK, karang taruna, dan kelurahan binaan program ketahanan pangan.

---

## Fitur Utama

Enam modul yang saling melengkapi. Dengan satu akun, seseorang dapat menjual hasil panennya, membeli dari tetangga, atau menukar barang dengan sesama warga.

### 1. Autentikasi & Reputasi

- **Akun.** Daftar dan masuk lewat email atau akun Google, serta atur ulang kata sandi lewat tautan email. Email yang sudah terverifikasi menjadi syarat membuat _listing_ dan bertransaksi.
- **_Onboarding_.** Pengguna mengisi nama, _username_, titik lokasi, dan **radius jelajah paling jauh 25 km**.
- **Privasi lokasi.** Lokasi presisi disimpan **terenkripsi**. Pengguna lain hanya melihat titik yang digeser ke _grid_ sekitar **300 meter** beserta nama areanya.
- **_Trust Score_ 0–100**, dihitung dari kejujuran transaksi (50%), kualitas barang (30%), dan kontribusi di forum (20%). Pengguna baru mulai dari skor 60 dengan label **Warga Baru** sampai transaksi pertamanya selesai. Setiap perubahan skor tercatat sebagai peristiwa yang dapat dilihat pemiliknya.
- **Lencana** diberikan otomatis, misalnya _Tetangga Terpercaya_, _Pilar Komunitas_, _Penjaga Ilmu_, dan _Mitra Barter Adil_.

### 2. Marketplace dengan Dua Tipe Transaksi

- **_Listing_** memuat judul, deskripsi, kategori, foto, satuan, jumlah, tanggal panen, dan tipe transaksi. _Listing_ yang dijual mencantumkan harga per satuan; _listing_ yang dibarter memiliki nilai acuan internal yang tidak ditampilkan ke publik.
- **Estimasi harga pasar lokal** ditampilkan di formulir _listing_. Bila harga menyimpang lebih dari 25% dari rentang wajar, sistem memberi peringatan tetapi tidak melarang penjual melanjutkan.
- **Katalog berbasis GPS** menampilkan _listing_ dalam radius pengguna, diurutkan dari yang terdekat, dengan penyaring tipe, kategori, jarak, harga, dan ketersediaan. Tersedia juga tampilan peta (penanda hanya menunjuk titik yang sudah digeser ke _grid_). Halaman detail memuat galeri foto, jarak, nama area, _Trust Score_ penjual, dan estimasi harga sebagai pembanding.
- **Barter dengan _AI Fair-Trade Arbiter_ (Wasit Barter).** Pembeli memilih barang dari inventaris pribadinya sebagai penawaran. Sistem menghitung nilai kedua sisi beserta selisihnya (rupiah dan persen), lalu memberi putusan: **Seimbang**, **Cenderung menguntungkan salah satu pihak**, atau **Tidak seimbang**, disertai satu rekomendasi penyeimbang (ubah jumlah, tambah barang, atau uang penyeimbang). **Perhitungan dikerjakan sistem agar dapat ditelusuri; AI hanya menjelaskan hasil dan memilih rekomendasi.** Putusan bersifat saran, kedua pihak tetap menentukan sendiri.

### 3. Ruang Diskusi & Transaksi Aman (Escrow)

- **_In-app chat real-time_** terikat pada satu _listing_ dan satu pasangan pengguna; mendukung teks, gambar, pesan sistem, dan kartu kesepakatan.
- **Dokumen Kesepakatan Digital (_dual-approval_).** Hasil negosiasi dikunci dalam dokumen yang baru berlaku setelah **kedua pihak menekan ACC**; statusnya selalu menunjukkan siapa yang belum menyetujui. Jika isinya diubah, tanda tangan sebelumnya dibatalkan dan dibuat versi baru (riwayat versi tetap tersimpan). Kesepakatan yang disahkan menyimpan **jejak audit**: isi kesepakatan, waktu tanda tangan masing-masing pihak, dan _hash_ alamat IP.
- **Rekening bersama (_escrow_) untuk Jual-Beli** melalui _payment gateway_. Dana diteruskan ke penjual setelah pembeli menekan **Konfirmasi Penerimaan**, atau otomatis **72 jam setelah barang berstatus Tiba**. Penjual tidak dapat mencairkan dana sendiri, dan setiap pergerakan dana dicatat di **buku besar yang hanya dapat ditambah**.
- **Barter tanpa uang penyeimbang** tidak melalui _payment gateway_ dan selesai setelah kedua pihak saling mengonfirmasi. Bila barter disertai uang penyeimbang, _escrow_ dipakai khusus untuk nominal tersebut.
- Nomor telepon dan alamat lengkap lawan transaksi baru terbuka **setelah kesepakatan berlaku**.

### 4. Logistik & AI Cuaca

- **_Tracking bar_ lima tahap:** Menunggu Konfirmasi → Diproses → Dalam Perjalanan → Tiba → Diterima. Penjual memajukan status pengantaran; tahap _Diterima_ hanya dapat dikonfirmasi pembeli. Setiap perubahan status dicatat beserta waktu, pelaku, dan catatannya. Untuk pembeli yang mengambil sendiri, tahap _Dalam Perjalanan_ dilewati dan saran berfokus pada waktu pengambilan.
- **Cuaca lintas wilayah.** Sistem mengambil prakiraan cuaca di lokasi penjual dan pembeli pada jendela waktu pengantaran, dengan **BMKG sebagai sumber utama dan Open-Meteo sebagai cadangan**. Data disimpan sementara per sel _grid_ selama 60 menit agar pemakaian sumber data tetap hemat.
- **_Saran Logistik AI_** (Gemini Flash) memberi **paling banyak tiga butir saran** soal pengemasan atau penjadwalan, misalnya membungkus sayuran dengan plastik ganda saat hujan lebat terdeteksi di rute. Saran muncul satu kali ketika status masuk _Diproses_ dan dapat dibuka kembali di halaman transaksi, lengkap dengan sumber dan waktu pengambilan data cuaca. Bila data cuaca tidak tersedia, sistem tetap memberi saran umum dan menandainya dengan jelas.

### 5. Forum Komunitas

- Kiriman bertipe **Tips Berbagi** atau **Tanya Masalah** (teks dan gambar), komentar dan balasan hingga dua tingkat, serta _upvote_.
- Penyaring berdasarkan tipe, kategori, dan status terjawab; urutan **Terbaru**, **Weekly Hits** (_upvote_ terbanyak dalam tujuh hari terakhir), atau **Belum Terjawab**.
- **Jawaban Terpilih** — penulis kiriman memilih satu komentar yang menambah poin edukasi bagi penjawabnya.
- **_AI Assistant_** memberi solusi awal pada pertanyaan yang belum dijawab warga. Jawabannya diberi label sebagai AI dan **tidak memengaruhi reputasi siapa pun**.
- **Peringatan dini hama:** panel _Sedang terjadi di sekitarmu_ di beranda muncul ketika sedikitnya tiga kiriman dengan kategori hama yang sama terbit dalam radius 5 km selama tujuh hari terakhir.
- Warga dapat melaporkan kiriman atau komentar tidak pantas; laporan masuk ke antrean moderasi.

### 6. AI Plant Doctor

- Pengguna memotret tanaman dari kamera atau memilih foto dari galeri, lalu memilih mode **Diagnosis Penyakit** atau **Cek Kualitas Panen**, dengan keterangan opsional (jenis tanaman, usia, media tanam, gejala).
- **Mode diagnosis:** nama kondisi, tingkat keyakinan, kemungkinan penyebab, dan **tepat tiga langkah penanganan organik**.
- **Mode kualitas panen:** kelayakan jual, perkiraan daya simpan (hari), dan catatan penanganan.
- Bila keyakinan **di bawah 60%** atau gambar bukan tanaman, sistem tidak menampilkan diagnosis; pengguna diberi panduan memotret ulang dan tawaran bertanya ke forum.
- Hasil dapat dikirim ke forum sebagai kiriman _Tanya Masalah_ dalam satu langkah. Riwayat diagnosis dapat dibuka kembali.
- Setiap hasil dilengkapi penafian yang menegaskan bahwa hasil berasal dari AI dan bersifat perkiraan (tidak dapat ditutup).

---

## Keunggulan

1. **Barter sebagai transaksi setara** — bukan fitur tambahan; AI Fair-Trade Arbiter menilai kewajaran sebelum penawaran dikirim.
2. **AI dengan peran terbatas** — nilai barter dihitung sistem, setiap keluaran AI diperiksa sebelum ditampilkan, saran tanaman hanya penanganan organik yang dapat dibalik, dan setiap keluaran AI diberi label serta penafian.
3. **Kepercayaan yang terukur dan dapat ditelusuri** — kesepakatan dua pihak, jejak audit, dana yang tidak berpindah sebelum barang diterima (atau batas 72 jam), buku besar yang tidak dapat diubah, dan riwayat skor yang transparan.
4. **Privasi lokasi terjaga** — koordinat presisi tidak pernah sampai ke tampilan publik; alamat lengkap baru terbuka setelah kesepakatan disahkan.
5. **Lingkup benar-benar lokal** — katalog, estimasi harga, dan prakiraan cuaca disesuaikan dengan wilayah pengguna, radius maksimal 25 km, dan kedekatan dimanfaatkan untuk peringatan dini hama.
6. **Satu ekosistem terpadu** — _marketplace_, forum, dan Plant Doctor dalam satu akun; kontribusi forum membentuk _Trust Score_, dan hasil Plant Doctor dapat langsung dibawa ke forum.
7. **Tetap berfungsi saat layanan pendukung terganggu** — Arbiter tetap menampilkan nilai, selisih, dan putusan dari perhitungan sistem, Saran Logistik beralih ke saran umum, dan pembatas penggunaan AI yang tidak berfungsi justru menolak permintaan ke AI agar biaya tidak membengkak.

---

## Alur Pengguna

```mermaid
flowchart TD
    A["Daftar dan verifikasi email"] --> B["Onboarding: lokasi dan radius"]
    B --> C["Supplier mengunggah listing"]
    C --> D["Tetangga menelusuri katalog berbasis lokasi"]
    D --> E{"Tipe transaksi"}
    E -->|"Jual-Beli"| F["Chat negosiasi"]
    E -->|"Barter"| G["Pilih barang inventaris"]
    G --> H["AI Fair-Trade Arbiter menilai kewajaran"]
    H --> F
    F --> I["Dokumen Kesepakatan Digital: ACC kedua pihak"]
    I --> J{"Ada pembayaran?"}
    J -->|"Ya"| K["Dana ditahan di escrow"]
    J -->|"Tidak"| L["Pengantaran atau pengambilan"]
    K --> L
    L --> M["Saran Logistik AI berdasarkan cuaca BMKG / Open-Meteo"]
    M --> N["Konfirmasi Penerimaan"]
    N --> O["Dana dilepas atau barter selesai"]
    O --> P["Ulasan dan pembaruan Trust Score"]
```

---

## Arsitektur

Tanera memakai **arsitektur berlapis (_layered architecture_) dengan pola monolit modular**: satu basis kode Next.js yang dipisah per modul fitur, agar tim beranggotakan lima orang dapat bekerja cepat tanpa kehilangan keterpisahan tanggung jawab. Lapisan aplikasi menjadi satu-satunya gerbang: perangkat pengguna tidak pernah mengakses basis data, model AI, atau layanan pihak ketiga secara langsung.

```mermaid
flowchart TB
    U["Peramban pengguna (mobile-first)"]
    subgraph APP["Lapisan Aplikasi: Next.js 16 di Vercel"]
        P["Proxy dan penjaga rute"]
        SA["Server Action"]
        RH["Route Handler AI"]
        CW["Cron dan webhook"]
    end
    DB[("Supabase: PostgreSQL + PostGIS, Auth, Storage, Realtime, Vault")]
    AI["Gemini"]
    EXT["BMKG, Open-Meteo, Payment gateway"]
    U --> APP
    SA --> DB
    P --> DB
    RH --> AI
    SA --> EXT
    CW --> EXT
    CW --> DB
```

| Lapisan                | Peran                                                                                                                                                                                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Presentasi**         | Diakses lewat peramban ponsel maupun komputer, dirancang _mobile-first_ mulai lebar layar 360 piksel. Komponen dirender di _server_ secara bawaan; komponen sisi klien hanya untuk kamera, geolokasi, peta, obrolan _real-time_, dan jendela pembayaran, sehingga kunci rahasia, AI, dan koordinat presisi tidak pernah sampai ke perangkat pengguna. |
| **Aplikasi**           | Next.js 16 di Vercel: **_proxy_ dan penjaga rute** (menyegarkan sesi dan mengarahkan pengguna sesuai status akunnya), **_Server Action_** (autentikasi → validasi → otorisasi → mutasi → invalidasi _cache_), **_Route Handler_ AI** (titik akhir empat fitur AI, dilindungi pembatasan laju), serta **_cron_ dan _webhook_** (pelepasan dana otomatis 72 jam dan penerimaan notifikasi pembayaran). Logika bisnis dibagi per modul fitur dengan arah ketergantungan satu arah. |
| **Data**               | Supabase: PostgreSQL dengan ekstensi PostGIS, autentikasi, penyimpanan berkas, kanal _real-time_, dan brankas kunci (Vault). _Row Level Security_ (RLS) aktif pada seluruh tabel sehingga pengguna hanya membaca data yang menjadi haknya. Proses lintas tabel (tanda tangan kesepakatan, pelepasan dana) ditulis sebagai fungsi PostgreSQL agar atomik; buku besar tidak dapat diubah atau dihapus oleh peran apa pun; lokasi presisi dienkripsi dan publik hanya melihat titik yang dibulatkan ke kisi ±300 meter. |
| **Kecerdasan Buatan**  | Gemini (model dari `GEMINI_MODEL`) untuk empat fitur: AI Plant Doctor, AI Assistant forum, AI Fair-Trade Arbiter, dan Saran Logistik AI. Permintaan dibatasi lajunya, keluaran divalidasi sebelum ditampilkan, dan setiap keluaran diberi label serta penafian. Keluaran AI tidak pernah menjadi satu-satunya penentu transaksi.                                                 |
| **Layanan Eksternal**  | BMKG (sumber utama) dan Open-Meteo (cadangan) untuk cuaca; _payment gateway_ untuk _escrow_; Google untuk _login_. Bila layanan pendukung terganggu, transaksi tetap berjalan dengan perilaku cadangan yang ditandai jelas.                                                              |

---

## Tech Stack

| Bagian       | Teknologi                                                          |
| ------------ | ------------------------------------------------------------------ |
| Framework    | Next.js 16 (App Router, Server Actions)                            |
| UI           | React 19, TypeScript strict                                        |
| Styling      | Tailwind CSS 3 + shadcn/ui, font Montserrat                        |
| Database     | Supabase Postgres + PostGIS, Row Level Security                    |
| Auth         | Supabase Auth via `@supabase/ssr` (sesi di cookie)                 |
| AI           | Gemini — model dari `GEMINI_MODEL`                                 |
| Validasi     | Zod                                                                |
| Cuaca        | BMKG (utama), Open-Meteo (cadangan)                                |
| Pembayaran   | _Payment gateway_ untuk _escrow_ (sandbox di Preview)              |
| Hosting      | Vercel                                                             |

Teknologi dipilih dengan tiga kriteria: mendukung kebutuhan inti (data geospasial, transaksi atomik, dan AI multimodal), dapat dijalankan gratis pada tahap pilot, serta dikuasai tim.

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

## Dampak, SDGs, dan Pengembangan

**Dampak yang diharapkan**

- **Sosial** — pendekatan _prosumer_ dan barter setara membuat warga tanpa uang tunai tetap memperoleh pangan; _Trust Score_, lencana, dan forum mendorong kejujuran, kolaborasi, dan partisipasi.
- **Ekonomi** — hasil panen skala rumah tangga yang sulit dipasarkan memiliki nilai ekonomi; estimasi harga dan Arbiter menjaga harga tetap wajar; _escrow_ melindungi dana.
- **Lingkungan** — distribusi dalam radius dekat memperpendek jarak tempuh dan risiko pembusukan; Saran Logistik berbasis cuaca mengurangi kerusakan barang; Plant Doctor hanya menyarankan penanganan organik.
- **Edukasi dan pengetahuan** — forum mendokumentasikan pengetahuan pertanian lokal agar tidak hilang dan dapat diwariskan antar-generasi.
- **Teknologi** — membuktikan bahwa Multimodal LLM, data cuaca _real-time_, dan sistem kepercayaan dapat terintegrasi dalam satu platform web yang terjangkau.

**SDGs:** nomor **9** (industri, inovasi, dan infrastruktur), nomor **11** (kota dan permukiman yang berkelanjutan), dan nomor **13** (penanganan perubahan iklim).

**Rencana implementasi**

1. **Uji coba** — peluncuran di satu atau beberapa lingkungan terbatas (misalnya kelompok tani kota) untuk menguji alur Jual-Beli dan Barter, akurasi diagnosis, dan kemudahan penggunaan; umpan balik dikumpulkan lewat pengamatan langsung, wawancara singkat, dan survei sederhana.
2. **Perluasan** — penyempurnaan berdasarkan hasil uji coba, lalu perluasan ke kelurahan atau kecamatan lain dengan pendampingan PKK atau karang taruna.
3. **Kemitraan** — kerja sama dengan pemerintah daerah, dinas pertanian dan ketahanan pangan, serta lembaga pendidikan.

Keberlanjutan: biaya layanan transaksi yang kecil pada Jual-Beli, kemitraan CSR atau pemberdayaan masyarakat, dan dukungan program pemerintah daerah. Barter dan forum tetap gratis agar partisipasi terjaga.

**Pengembangan lanjutan**

- _Jangka pendek:_ modul sengketa dan pengembalian dana, ulasan dua arah pada barter, versi _Progressive Web App_ (PWA), serta perkayaan basis data penyakit tanaman dan komoditas lokal.
- _Jangka menengah:_ rekomendasi tanam berbasis cuaca, musim, dan data panen komunitas; _dashboard_ untuk pengelola komunitas dan pemerintah daerah; kemitraan kurir komunitas; dukungan bahasa daerah di forum.
- _Jangka panjang:_ integrasi dengan kerangka _Digital Twin_ komunitas (Maharani & Eitiveni, 2026), sensor kelembapan tanah atau irigasi otomatis, perluasan ke wilayah peri-urban dan pedesaan, serta indikator dampak SDGs seperti volume pangan lokal yang beredar dan pengurangan jarak distribusi.

---

## Batasan Versi Saat Ini

- **Belum ada mekanisme sengketa dan pengembalian dana.** Selama masa uji coba, nilai transaksi dapat dibatasi dan penyelesaian perselisihan dibantu melalui obrolan antar-pihak. Modul sengketa menjadi prioritas pengembangan berikutnya.
- **Keluaran AI adalah rekomendasi awal, bukan keputusan akhir.** Diagnosis dan saran logistik dapat meleset bila foto kurang jelas atau kasusnya jarang; pengguna diingatkan berkonsultasi dengan penyuluh pertanian untuk kasus berat dan dapat membandingkan hasil AI dengan masukan warga di forum.
- **Bergantung pada layanan pihak ketiga** (cuaca, harga, pembayaran). Bila gangguan terjadi, sistem beralih ke sumber cadangan, data tersimpan sementara, atau nilai acuan internal dengan label yang jelas.

---

## Tim

**Gelokk Team** — Universitas Udayana

| No | Nama                                | Peran      |
| -- | ----------------------------------- | ---------- |
| 1  | I Putu Satria Mahatama              | Ketua Tim  |
| 2  | Si Ngurah Putu Juliarta             | Anggota    |
| 3  | I Gusti Ngurah Made Surya Nanda Winata | Anggota |
| 4  | Kadek Hevan Pramana Wijaya          | Anggota    |
| 5  | I Putu Surya Dharmayana             | Anggota    |

---

## Orisinalitas dan Penggunaan AI Generatif

Tanera adalah karya orisinal Gelokk Team untuk Hackathon FIK FAIR 2026. Tim memanfaatkan AI generatif (DeepSeek, Claude, dan Gemini) untuk menyempurnakan ide dan solusi, eksplorasi konsep teknologi, pembuatan serta _debugging_ kode program, dan produksi aset visual materi presentasi. Seluruh keluaran telah ditinjau, diverifikasi, dan diolah kembali oleh seluruh anggota tim.

---

## Referensi

- Basuki, S. dkk. (2026). _Linking Rainfall Intensity Variability to Local Adaptation Responses and Traditional Knowledge: A Mixed-Methods Case Study for Food Security Resilience in Boja, Indonesia_. Climate, 14(7), 145. <https://doi.org/10.3390/cli14070145>
- Eitiveni, I. dkk. (2026). _From concept to harvest: designing a digital service for urban farming_. Journal of Agribusiness in Developing and Emerging Economies. <https://doi.org/10.1108/JADEE-03-2025-0106>
- Estiningtyas, W. dkk. (2024). Kajian dampak perubahan iklim pada sektor pertanian: Upaya strategis adaptasi untuk mendukung ketahanan pangan. Dalam _Prediksi iklim untuk ketahanan pangan_. Jakarta: Penerbit BRIN. <https://doi.org/10.55981/brin.1244.c1386>
- Hidayah, N.A. dkk. (2025). Implementasi urban farming sebagai strategi penghijauan dalam menurunkan angka stunting di Desa Cirumpak. _Fajar: Jurnal Ilmiah_, 25(2). <https://journal.uinjkt.ac.id/index.php/fajar/article/view/49342>
- IPCC (2023). _Climate Change 2023: Synthesis Report_. Geneva: IPCC. <https://doi.org/10.59327/IPCC/AR6-9789291691647>
- Maharani, N.Z. & Eitiveni, I. (2026). Development of digital twin framework to support sustainability of urban farming community. <https://doi.org/10.1080/15228053.2026.2709991>
- Sumiati & Falasifah, N. (2025). Strategi pemberdayaan komunitas melalui urban farming dalam mewujudkan kemandirian pangan: Studi kasus di Pradah Kalikendal Surabaya. _AKSIOLOGI: Journal of Community Development_, 2(1). <https://ejournal.omahkreator.com/index.php/aksiologi/article/view/56/47>
- Universitas Brawijaya (2025). Peningkatan ketahanan pangan masyarakat Tunjungsekar melalui urban farming menggunakan robot lengan berbasis 3D-FDM. _TEKAD_, 2(1). <https://garuda.kemdiktisaintek.go.id/documents/detail/5522253>

---

[Next.js](https://nextjs.org/docs) · [Supabase](https://supabase.com/docs) · [Tailwind CSS](https://tailwindcss.com) · [shadcn/ui](https://ui.shadcn.com) · [Lucide](https://lucide.dev)
