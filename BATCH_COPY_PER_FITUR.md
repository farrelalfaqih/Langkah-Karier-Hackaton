# Panduan Batch Copy Per Fitur: Langkah Karier → Langkah Karier Hackathon

Dokumen ini menggunakan pendekatan **Fondasi Minimal → Vertical Slice per Fitur** dari `C:\GithubRepo\Langkah-Karier\LangkahKarier` ke `C:\GithubRepo\Langkah-Karier-Hackaton` (**copy-only**, tidak memindahkan/menghapus file sumber).

Setiap batch dilengkapi **penjelasan singkat fitur** agar Anda bisa membaca ulang, memahami fungsinya, dan memutuskan apakah fitur tersebut dipakai di hackathon atau di-skip.

> **Penting:**
> - **Jangan copy:** `node_modules/`, `.next/`, `.git/`, `tsconfig.tsbuildinfo`, dan `.env.local` (salin `.env.local.example` lalu buat `.env.local` baru).

---

## Persiapan Awal (Helper PowerShell)

Jalankan sekali di terminal PowerShell sebelum menjalankan batch mana pun:

```powershell
$SRC = "C:\GithubRepo\Langkah-Karier\LangkahKarier"
$DST = "C:\GithubRepo\Langkah-Karier-Hackaton"

function Copy-BatchItem {
  param([string]$RelPath)
  $from = Join-Path $SRC $RelPath
  $to   = Join-Path $DST $RelPath
  if (-not (Test-Path $from)) {
    Write-Warning "Tidak ditemukan: $RelPath"
    return
  }
  $parent = Split-Path $to -Parent
  if (-not (Test-Path $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
  if ((Get-Item $from).PSIsContainer) {
    Copy-Item -Path $from -Destination $parent -Recurse -Force
  } else {
    Copy-Item -Path $from -Destination $to -Force
  }
  Write-Host "Copied: $RelPath" -ForegroundColor Green
}
```

---

## Urutan Batch (Mulai dari Fondasi Minimal → Login → Fitur Inti)

- [x] **Step 0:** Fondasi Minimal (Config, DB Schema, UI Dasar, Styling)
- [x] **Step 1:** Fitur Login, Register & Auth (`auth`)
- [ ] **Step 2:** Profil & Pengaturan Akun (`account`)
- [ ] **Step 3:** Landing Page & Navigasi Publik (`homepage`, `layout`, `seo`)
- [ ] **Step 4:** Dashboard Shell, Notifikasi & Smart Todos (`dashboard`, `notifications`, `todos`)
- [ ] **Step 5:** Wallet, Kredit & Pembayaran Duitku (`wallet`, `payment`)
- [ ] **Step 6:** Analisis CV AI (`analysis`)
- [ ] **Step 7:** CV Builder / Resume Builder (`resume-builder`)
- [ ] **Step 8:** Lowongan Kerja & Tracker Lamaran (`jobs`, `job-applications`)
- [ ] **Step 9:** Tryout SKD & Simulasi (`tryouts`)
- [ ] **Step 10:** Kelas / Learning & Bootcamp / Training (`learning`, `training`)
- [ ] **Step 11:** Blog & Artikel (`blog`)
- [ ] **Step 12:** Admin Panel (`admin`)
- [ ] **Step 13:** Docs & Deploy / Ops *(Opsional)*

---

## Step 0: Fondasi Minimal (Wajib Pertama)

**Apa ini?**
Kerangka dasar agar project Next.js + TypeScript + Tailwind + Drizzle ORM bisa langsung jalan (`npm run dev` & `npm run typecheck`) sebelum fitur apa pun ditambahkan. Mencakup:
- `package.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `.env.local.example`
- Definisi tabel PostgreSQL (`src/db/`) & seluruh migrasi (`drizzle/`)
- Komponen UI dasar (`src/components/ui/` — Button, Card, Badge, Dialog, dll.)
- Root layout, CSS global, aset `public/` (`fonts/`, `images/`), dan utilitas (`src/lib/utils.ts`, `theme.ts`, `wib-date.ts`, `email/resend.ts`)

```powershell
@(
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.ts",
  "next-env.d.ts",
  "postcss.config.mjs",
  "drizzle.config.ts",
  ".gitignore",
  ".env.local.example",
  "README.md",
  "public",
  "src\db",
  "drizzle",
  "src\app\globals.css",
  "src\app\theme-generated.css",
  "src\app\layout.tsx",
  "src\app\opengraph-image.tsx",
  "src\app\robots.ts",
  "src\app\sitemap.ts",
  "src\components\ui",
  "src\lib\utils.ts",
  "src\lib\theme.ts",
  "src\lib\wib-date.ts",
  "src\lib\site-contact.ts",
  "src\lib\file-cleanup.ts",
  "src\lib\email",
  "scripts\theme-colors.cjs",
  "scripts\theme-icons.cjs"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 1: Fitur Login, Register & Auth (`auth`)

**Apa itu fitur ini?**
Sistem autentikasi lengkap untuk pengguna masuk dan mendaftar:
- Login & Register dengan email/password (hash Argon2) + verifikasi email
- Login dengan Google OAuth (`/api/auth/google/start` & `callback`)
- Lupa password & reset password via email
- Manajemen session cookie & signout
- Script cleanup user yang belum verifikasi email

**Yang perlu dicek setelah copy:** `src/lib/auth/session.ts` & `src/lib/auth/google-oauth.ts`.

```powershell
@(
  "src\lib\auth",
  "src\features\auth",
  "src\app\(site)\login",
  "src\app\(site)\register",
  "src\app\(site)\auth",
  "src\app\auth",
  "src\app\api\auth",
  "scripts\cleanup-unverified-users.ts"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 2: Profil & Pengaturan Akun (`account`)

**Apa itu fitur ini?**
Halaman dan API profil pengguna di dashboard (`/dashboard/profil`), termasuk ubah data profil, ganti email (dengan verifikasi), dan hapus akun.

```powershell
@(
  "src\features\account",
  "src\app\api\account",
  "src\app\(dashboard)\dashboard\profil"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 3: Landing Page & Navigasi Publik (`homepage`, `layout`, `seo`)

**Apa itu fitur ini?**
Halaman depan (`/`), header & menu mobile publik (`SiteHeader`, `MobileMenu`), halaman privasi (`/privasi`), panduan karier (`/panduan-karier`), dan komponen showcase SEO untuk halaman fitur publik.

```powershell
@(
  "src\components\layout",
  "src\components\homepage",
  "src\components\seo",
  "src\lib\content\career-guides.ts",
  "src\app\(site)\layout.tsx",
  "src\app\(site)\page.tsx",
  "src\app\(site)\privasi",
  "src\app\(site)\panduan-karier"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 4: Dashboard Shell, Notifikasi & Smart Todos (`dashboard`, `notifications`, `todos`)

**Apa itu fitur ini?**
Kerangka utama area pengguna setelah login (`/dashboard`):
- **Dashboard Shell & Overview:** Sidebar navigasi, ringkasan aktivitas, riwayat (`/dashboard/riwayat`), dan tips harian.
- **Notifications:** Sistem notifikasi in-app untuk pengguna.
- **Smart Todos:** Daftar tugas/rekomendasi harian dan tracking streak pengguna.

```powershell
@(
  "src\components\dashboard",
  "src\app\(dashboard)\dashboard\layout.tsx",
  "src\app\(dashboard)\dashboard\page.tsx",
  "src\app\(dashboard)\dashboard\riwayat",
  "src\features\notifications",
  "src\app\api\notifications",
  "src\features\todos",
  "src\app\api\todos"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 5: Wallet, Kredit & Pembayaran Duitku (`wallet`, `payment`)

**Apa itu fitur ini?**
Sistem monetisasi dan kuota pemakaian fitur AI:
- **Kredit Analisis:** 1 kredit = 1 laporan analisis CV (reservasi atomik sebelum AI jalan, konsumsi jika sukses, lepas jika gagal).
- **Paket Langkah Go:** Paket berjangka (7/30/90 hari) untuk fair-use AI Builder, akses tryout, dan bonus kredit.
- **Voucher & Share Campaign:** Klaim reward kredit.
- **Duitku Payment:** Checkout, cek status order, dan webhook pembayaran otomatis.
*(Catatan: Jika di hackathon tidak butuh payment gateway asli, batch ini bisa di-skip atau disederhanakan.)*

```powershell
@(
  "src\features\wallet",
  "src\features\payment",
  "src\app\(dashboard)\dashboard\saldo",
  "src\app\(site)\pembayaran",
  "src\app\api\wallet",
  "src\app\api\billing",
  "src\app\api\webhooks\duitku",
  "scripts\audit-analysis-credits.ts",
  "scripts\check-payment-provider.ts"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 6: Analisis CV AI (`analysis`)

**Apa itu fitur ini?**
Fitur unggulan untuk mengunggah CV (PDF/teks) dan menganalisisnya menggunakan AI:
- Skor & evaluasi CV, kecocokan peran (*role-fit*), dan rekomendasi perbaikan
- Export hasil analisis ke PDF
- Pembuatan checklist todo otomatis dari hasil analisis & fitur retry
- Halaman publik `/analisis`, `/analisis-cv`, serta halaman dashboard `/dashboard/analisis` & `/dashboard/analisis-baru`

```powershell
@(
  "src\features\analysis",
  "src\app\(dashboard)\dashboard\analisis",
  "src\app\(dashboard)\dashboard\analisis-baru",
  "src\app\(site)\analisis",
  "src\app\(site)\analisis-cv",
  "src\app\api\analyses",
  "src\app\api\analysis-requests",
  "scripts\cleanup-analyses.ts",
  "scripts\cleanup-cv-files.ts",
  "scripts\backfill-cv-text.ts",
  "scripts\inventory-orphan-files.ts"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 7: CV Builder / Resume Builder (`resume-builder`)

**Apa itu fitur ini?**
Editor CV interaktif berbasis web (`/dashboard/buat-cv` & `/buat-cv`):
- Buat & edit CV manual dengan preview langsung + export
- Import data dari file CV yang sudah ada (`import-cv`) atau dari hasil analisis (`draft-from-analysis`)
- Bantuan AI untuk optimasi kalimat (`optimize`) dan terjemahan (`translate`) dengan kuota `resume-ai-pass`

```powershell
@(
  "src\features\resume-builder",
  "src\app\(dashboard)\dashboard\buat-cv",
  "src\app\(site)\buat-cv",
  "src\app\api\resumes",
  "src\app\api\resume-ai-pass",
  "scripts\cleanup-deleted-resumes.ts"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 8: Lowongan Kerja & Tracker Lamaran (`jobs`, `job-applications`)

**Apa itu fitur ini?**
Dua fitur pencarian kerja yang saling terhubung:
- **Lowongan Kerja (`jobs`):** Katalog lowongan kerja, detail lowongan, simpan lowongan favorit (`/dashboard/lowongan`), serta endpoint internal untuk ingest data lowongan (`/api/internal/jobs`).
- **Tracker Lamaran (`job-applications`):** Kanvas/daftar pelacakan status lamaran kerja (applied, interview, dll.) dan pengingat follow-up (`/dashboard/lamaran`).

```powershell
@(
  "src\features\jobs",
  "src\features\job-applications",
  "src\app\(dashboard)\dashboard\lowongan",
  "src\app\(dashboard)\dashboard\lamaran",
  "src\app\(site)\lowongan",
  "src\app\(site)\tracker-lamaran",
  "src\app\api\jobs",
  "src\app\api\job-applications",
  "src\app\api\internal\jobs"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 9: Tryout SKD & Simulasi (`tryouts`)

**Apa itu fitur ini?**
Platform latihan & simulasi ujian SKD (TWK, TIU, TKP):
- Runner ujian dengan timer, penyimpanan jawaban lokal + server, dan scoring otomatis
- Pembahasan, subtopic insights, dan papan peringkat (`/dashboard/tryout/[slug]/peringkat`)
- Script seed soal SKD (`scripts/seed-skd-tryout.ts`)

```powershell
@(
  "src\features\tryouts",
  "src\app\(dashboard)\dashboard\tryout",
  "src\app\(site)\tryout",
  "src\app\api\tryouts",
  "scripts\seed-skd-tryout.ts"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 10: Kelas / Learning & Bootcamp / Training (`learning`, `training`)

**Apa itu fitur ini?**
Modul pembelajaran dan program pelatihan:
- **Kelas (`learning`):** Katalog kelas mandiri, enrollment, materi belajar, dan kuis penyelesaian (`/dashboard/kelas`).
- **Bootcamp / Training (`training`):** Katalog dan detail program bootcamp/pelatihan intensif (`/dashboard/bootcamp` & `/bootcamp`).

```powershell
@(
  "src\features\learning",
  "src\features\training",
  "src\app\(dashboard)\dashboard\kelas",
  "src\app\(dashboard)\dashboard\bootcamp",
  "src\app\(site)\bootcamp",
  "src\app\api\learning",
  "src\app\api\training",
  "scripts\cleanup-learning-media.ts"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 11: Blog & Artikel (`blog`)

**Apa itu fitur ini?**
CMS artikel/blog publik (`/blog` & `/blog/[slug]`) beserta endpoint penyajian gambar artikel (`/api/blog`).

```powershell
@(
  "src\features\blog",
  "src\app\(site)\blog",
  "src\app\api\blog"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 12: Admin Panel (`admin`)

**Apa itu fitur ini?**
Dashboard khusus admin (`/dashboard/admin/*`) untuk mengelola konten dan operasional platform: manajemen analisis, blog, kelas, lowongan, pembayaran, training, tryout, dan voucher.

```powershell
@(
  "src\features\admin",
  "src\app\(dashboard)\dashboard\admin",
  "src\app\(site)\admin",
  "src\app\api\admin"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Step 13: Docs & Deploy / Ops *(Opsional)*

**Apa itu fitur ini?**
Dokumentasi runbook operasional (`docs/`) dan skrip backup/systemd server (`deploy/`). Copy hanya jika diperlukan untuk referensi atau deployment.

```powershell
@(
  "docs",
  "deploy"
) | ForEach-Object { Copy-BatchItem $_ }
```

---

## Verifikasi Akhir di Repo Hackathon

Setelah selesai copy batch yang diinginkan:

```powershell
cd C:\GithubRepo\Langkah-Karier-Hackaton
npm install
npm run typecheck
npm run db:migrate
npm run dev
```
