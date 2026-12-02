# Langkah Karier — Platform Karier Berbasis AI

Alur monetisasi utama:

**Login/Register → Beli Langkah Go atau Kredit → Upload CV → Reservasi 1 kredit → Karsa.AI → Kredit dikonsumsi jika berhasil atau dilepas jika gagal**

Tidak ada wallet atau saldo Rupiah pengguna. Pembayaran selalu membeli produk yang jelas.

## Menjalankan aplikasi lokal

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Buka `http://localhost:3000`.

## Database

PostgreSQL dikelola melalui migration Drizzle:

```bash
npm run db:migrate
```

Jangan menggunakan `db:push` di production. Migration `0017_credit_monetization.sql` mengganti tabel wallet lama dengan produk, pesanan pembayaran, entitlement Langkah Go, grant Kredit, pemakaian kredit, voucher kredit, dan log AI Builder.

## Produk

- **Langkah Go (`src/features/wallet/lib/go-plans.ts`):**
  - **7 Hari — Rp19.000:** AI Builder fair-use (50 proses mode normal, batas periode 120 percobaan), semua tryout Premium, dan 2 Kredit.
  - **30 Hari — Rp39.000:** AI Builder fair-use (200 proses mode normal, batas periode 500 percobaan), semua tryout Premium, dan 5 Kredit.
  - **90 Hari — Rp89.000:** AI Builder fair-use (600 proses mode normal, batas periode 1.500 percobaan), semua tryout Premium, dan 15 Kredit.
- **Kredit fleksibel:** pengguna memasukkan sendiri 5–1.000 kredit, berlaku 365 hari.
- **1 Kredit:** satu laporan analisis CV yang berhasil (dapat dikonfigurasi melalui `ANALYSIS_CREDITS_PER_REPORT`).

Harga Kredit menggunakan satu patokan sederhana: **Rp1.000 = 1 kredit**.
Pesanan yang masih menunggu pembayaran menyimpan tautan pembayaran sehingga dapat dilanjutkan kembali dari riwayat selama tautannya masih berlaku.

AI Builder hanya menghitung proses yang berhasil. Selama kuota mode normal masih tersedia, batas harian adalah 60 proses berhasil per hari dan 20 percobaan per jam. Setelah kuota mode normal tercapai, paket tetap aktif dalam mode terbatas maksimal 5 proses berhasil per hari sampai masa aktif berakhir atau batas pengaman percobaan periode tercapai (jeda 5 detik per permintaan). Edit manual, preview, dan unduh CV tetap tersedia tanpa paket.

Saat analisis dimulai, Kredit direservasi secara atomik. Kredit dikonsumsi setelah hasil tersimpan dan dilepas otomatis bila AI gagal. Percobaan ulang memakai analisis dan file lama, tetapi membuat reservasi baru atas persetujuan pengguna.

## Pembayaran dan webhook

Konfigurasi minimum:

```env
CV_BUILDER_AI_PASS_DAILY_LIMIT=60
CV_BUILDER_AI_LIMITED_DAILY_LIMIT=5
CV_BUILDER_AI_HOURLY_ATTEMPT_LIMIT=20
CV_BUILDER_AI_COOLDOWN_SECONDS=5
ANALYSIS_CREDIT_UNIT_PRICE_RUPIAH=1000
ANALYSIS_CREDIT_VALIDITY_DAYS=365
SHARE_CAMPAIGN_REWARD_CREDITS=2
ANALYSIS_CREDITS_PER_REPORT=1
APP_URL=https://langkahkarier.biz.id
DUITKU_MERCHANT_CODE=kode-proyek-duitku
DUITKU_API_KEY=kunci-proyek-duitku
DUITKU_SANDBOX=true
```

Atur callback URL proyek Duitku ke:

```text
https://langkahkarier.biz.id/api/webhooks/duitku
```

Untuk menerima pembayaran nyata, akun dan proyek **Production** harus sudah disetujui di Duitku. Ganti Merchant Code dan API Key dengan pasangan dari proyek Production, lalu ubah `DUITKU_SANDBOX=false` dan restart layanan. Kunci sandbox tidak berlaku untuk endpoint Production. Periksa bahwa invoice baru menuju `app-prod.duitku.com`; tautan sandbox lama tidak berubah menjadi transaksi live.

Callback Duitku diverifikasi dengan HMAC-SHA256, identitas pesanan, nominal, dan referensi transaksi sebelum kredit atau paket diberikan. Redirect browser tidak mengubah status pembayaran. Bila konfigurasi Duitku tidak lengkap, checkout gagal secara jelas.

## Provider AI hybrid

Konfigurasi `.env.local.example` saat ini memakai **Sonnet/RadoxAI untuk semua
AI**. Lihat bagian rollout Sonnet di bawah. Contoh hybrid/Tiarina/GLM berikut
adalah alternatif, bukan tambahan yang perlu digabung dengan konfigurasi Sonnet.

Provider pembacaan CV dan analisis dapat dipisahkan. Contoh SumoPod membaca PDF dengan GLM, lalu Infero menganalisis teks CV dengan Qwen:

```env
AI_PROVIDER=infero
AI_MODEL=qwen3.8-max
AI_EXTRACTION_PROVIDER=sumopod
AI_EXTRACTION_MODEL=glm-5.3-flash
AI_ANALYSIS_PROVIDER=infero
AI_ANALYSIS_MODEL=qwen3.8-max
```

Jika provider tahap tidak diisi, tahap tersebut menggunakan `AI_PROVIDER`. Hasil pembacaan PDF disimpan sebagai checkpoint sehingga percobaan ulang tidak harus membaca PDF dari awal.

Seluruh tahap AI dapat menggunakan Tiarina. Aplikasi membaca teks PDF secara lokal terlebih dahulu, Qwen merapikan hasil ekstraksi (atau membaca gambar halaman untuk PDF hasil scan), lalu DeepSeek menghasilkan laporan terstruktur:

```env
AI_PROVIDER=tiarina
AI_MODEL=deepseek-v4.1-flash:free
AI_EXTRACTION_PROVIDER=tiarina
AI_EXTRACTION_MODEL=qwen3.8-flash:free
AI_ANALYSIS_PROVIDER=tiarina
AI_ANALYSIS_MODEL=deepseek-v4.1-flash:free
TIARINA_API_KEY=
TIARINA_BASE_URL=https://ai.tiarina.cloud/v1
```

Varian `:free` cocok untuk pengujian promo. Untuk produksi, gunakan `deepseek-v4.1-flash` agar aplikasi tidak bergantung pada ketersediaan kuota gratis.

### Analisis CV menggunakan GLM melalui SumoPod

Untuk mengalihkan pembacaan dan analisis CV ke GLM tanpa mengubah provider/model
global yang digunakan AI CV Builder, ubah pengaturan tahap berikut pada
`/etc/langkahkarier/production.env`:

```env
AI_EXTRACTION_PROVIDER=sumopod
AI_EXTRACTION_MODEL=glm-5.3-flash
AI_EXTRACTION_MAX_TOKENS=20000
AI_ANALYSIS_PROVIDER=sumopod
AI_ANALYSIS_MODEL=glm-5.3-flash
AI_ANALYSIS_MAX_TOKENS=20000
SUMOPOD_API_KEY=isi-key-SumoPod-di-server
SUMOPOD_BASE_URL=https://ai.sumopod.com/v1
SUMOPOD_TIMEOUT_MS=360000
```

Pertahankan `AI_PROVIDER` dan `AI_MODEL` yang sudah ada; keduanya masih harus
terisi. Jangan mengunggah API key atau file environment ke Git.

Batas token dibaca saat pipeline produksi berjalan, termasuk saat satu repair
JSON diperlukan. Tanpa pengaturan, pembacaan tetap memakai 5.000 dan analisis
8.000 token. Nilai harus
bilangan bulat 1–128.000; batas sebenarnya tetap mengikuti provider/model.
20.000 adalah plafon, bukan jumlah token yang selalu digunakan. Pengujian satu
CV menunjukkan analisis GLM selesai dengan plafon 20.000, tetapi ini bukan
jaminan untuk semua CV atau tahap pembacaan. Respons yang terpotong tidak akan
disimpan sebagai checkpoint maupun laporan yang berhasil.

Adapter SumoPod mempunyai timeout 300 detik per request. Proses GLM bisa memakan
beberapa menit; jangan restart service saat analisis pengguna masih berjalan.
Setelah perubahan kode di-commit dan di-push dari komputer lokal, pull di VPS,
install dependensi, build dengan environment produksi, lalu restart
`langkahkarier.service`. Perubahan ini tidak memerlukan migration database.
Perubahan environment saja pada build yang sudah mendukung pengaturan ini cukup
dengan restart service.

### Sonnet untuk produksi

Konfigurasi rollout saat ini menggunakan Sonnet untuk **semua AI**: pembaca CV,
analisis, pembuatan ringkasan/skill dan pemeriksaan deskripsi di CV Builder.
Ubah baris berikut di environment produksi dan deploy build yang mendukungnya:

```env
AI_PROVIDER=radoxai
AI_MODEL=claude-sonnet-5
AI_EXTRACTION_PROVIDER=radoxai
AI_EXTRACTION_MODEL=claude-sonnet-5
AI_EXTRACTION_MAX_TOKENS=20000
AI_ANALYSIS_PROVIDER=radoxai
AI_ANALYSIS_MODEL=claude-sonnet-5
AI_ANALYSIS_MAX_TOKENS=20000
RADOXAI_API_KEY=isi-key-RadoxAI-di-server
RADOXAI_BASE_URL=https://radoxai.com/v1
```

RadoxAI dapat menerima teks atau gambar halaman pada model yang menyatakan
dukungan `vision` di metadata API. PDF langsung belum diaktifkan; PDF biasa
dibaca lokal, sedangkan CV scan dirender menjadi gambar jika provider ini
dipakai untuk ekstraksi. Payload dibatasi 8 MB. Respons kosong/terpotong ditolak.
Timeout per request 300 detik, dan error provider disamarkan agar isi CV/API key
tidak bocor melalui pesan error. Validasi dan satu repair JSON di pipeline
produksi tetap berlaku dan dapat menambah satu request (berbeda dari smoke test).

Pengaturan tahap analisis di atas berlaku **global untuk semua pengguna** pada
analisis/generasi CV Builder baru setelah service memuat environment baru. Laporan
dan checkpoint lama tidak diubah; retry masih dapat memakai checkpoint GLM lama.
PDF digital diparse lokal lalu Sonnet membaca teksnya; scan dikirim sebagai gambar
ke Sonnet, bukan PDF native. Tidak ada fallback otomatis ke GLM/provider lain.
Panduan deploy rollout Sonnet sudah dihapus dari repo; isinya masih ada di riwayat git.
Rollout Sonnet tidak membutuhkan migrasi database. Fitur unduh hasil analisis
PDF menambahkan dependency PDFKit dan font statis; jalankan `npm ci` sebelum
build sesuai panduan deploy.

PDF scan dibatasi 10 halaman; semua halaman harus berhasil dirender. Model
pembaca harus menyatakan dukungan vision melalui metadata provider, jika tidak
request gambar ditolak sebelum inferensi.

Prompt assessment kini menyertakan tanggal penilaian WIB dan aturan faktual
untuk tahun sertifikasi, status draft/support, framework familiar versus applied,
pendidikan, serta batas penilaian hyperlink/layout dari teks reader. Setelah
validasi schema, backend menyembunyikan `exampleImprovement` dengan angka yang
tidak ada di teks reader atau tahun sertifikasi yang tidak ada di section asal.
Ini pemeriksaan literal konservatif, bukan verifikasi seluruh fakta: angka yang
sudah ada bisa salah konteks, dan klaim nonnumerik/review/rekomendasi masih perlu
dicek. Skor tidak diubah dan tidak ada request berbayar tambahan untuk pengaman.

## Unduh hasil analisis CV sebagai PDF

Pada laporan milik sendiri yang sudah selesai, tekan **Unduh Hasil Analisis PDF**,
lalu konfirmasi **Unduh PDF**. PDF dibuat dari laporan tersimpan, bukan melalui
menu cetak browser, tanpa request AI, analisis ulang, perubahan hasil atau kredit
tambahan. Ringkasan, skor, prioritas, seluruh bagian, bukti dan contoh perbaikan
yang tersedia ikut diekspor. Layout unduhan disesuaikan untuk kertas A4, bukan
salinan screenshot halaman website.

Endpoint privat `GET /api/analyses/{analysisId}/pdf` memerlukan login dan
kepemilikan laporan; laporan terhapus/belum selesai tidak dapat diunduh. Halaman
admin yang melihat laporan pengguna lain tidak menawarkan tombol unduh. Respons
memakai `private, no-store` dan nama file aman. Pembatasan lima unduhan per menit
per pengguna adalah pengaman per proses, bukan rate limit terdistribusi atau
reservasi kredit. PDF dibuat di memori tanpa menyimpan salinan laporan di disk.

Format v3, v2 dan legacy yang valid didukung. Laporan tersimpan yang tidak lengkap
atau skor tidak konsisten ditolak dengan pesan aman; ekspor tidak diam-diam
memperbaiki laporan. Pengaman contoh penulisan yang sudah diterapkan saat analisis
tetap dipertahankan. Saran AI tetap perlu diverifikasi pengguna.

PDFKit dan font `@fontsource/plus-jakarta-sans` harus tersedia di runtime server.
Font WOFF statis 400/700 ikut file tracing endpoint; tidak ada kebutuhan Chromium,
Python, API key tambahan atau migrasi DB untuk unduhan. Perubahan ini memerlukan
install dependency, build dan restart service, bukan hanya pull/restart.

Audit dependency saat penambahan fitur ini juga menemukan advisory critical pada
Next.js 16.3.0 yang sudah ada sebelumnya. PDFKit/font tidak ditandai oleh audit.
Jadwalkan pembaruan dependency keamanan dan pengujian kompatibilitas sebelum
deploy publik; jangan memakai `npm audit fix --force` tanpa review. Rujukan:
[advisory Next.js](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4).

## API katalog dan ingest job crawler v2

Penerima lowongan server-ke-server tersedia di `POST /api/internal/jobs/ingest/v2`.
Token khusus, source/namespace scope, validasi JSON, receipt idempotent, revision
ledger, dan transaksi PostgreSQL menjaga kiriman ulang serta pembaruan lama.
`GET /api/internal/jobs/state/v2` membaca baseline revision saat crawler dipindah
VPS; producerId logis tetap sama meskipun IP/token berganti. Ingester nonaktif
secara default dan memerlukan migrasi `0023_job_crawler_ingest_v2` sebelum aktif.

`GET /api/jobs` dan `GET /api/jobs/{jobId}` memerlukan login website dan hanya
menampilkan listing aktif/belum expired. Data terpisah dari tracker lamaran.
UI lowongan dan worker/outbox pada repository crawler belum dihubungkan.

Lihat [panduan penerapan dan pemulihan VPS](deploy/jobs-ingest.md),
[rancangan integrasi](docs/rancangan-integrasi-crawler.md), dan
[JSON Schema kiriman](docs/job-ingest-v2.schema.json). Tes database memakai
PostgreSQL WASM/PGlite in-memory, bukan database production; uji concurrency
lintas koneksi tetap diperlukan di staging. Tidak ada scheduler/crawling otomatis
atau migrasi production yang dijalankan oleh perubahan source ini.

## Kebersihan repository

Repository menyimpan source aplikasi, migration, konfigurasi contoh, panduan
deploy dan tes otomatis yang relevan. Alat perbandingan model serta hasil trial
lokal tidak disertakan. Folder `/output/`, `/tmp/` dan hasil benchmark diabaikan
Git agar PDF preview, screenshot pengujian atau hasil berisi CV tidak ikut push.
File environment privat, API key, CV asli dan laporan pengguna tidak boleh
masuk repository. File percobaan yang sebelumnya terlacak perlu dihapus melalui
commit cleanup; ignore saja tidak menghapus file dari commit lama.

## Operasional

Audit konsistensi grant dengan riwayat reservasi/konsumsi:

```bash
npm run audit:credits
```

Backfill sekali jalan untuk mengisi `analyses.cv_text` analisis lama (ekstraksi lokal tanpa panggilan AI):

```bash
npm run backfill:cv-text:check   # dry-run
npm run backfill:cv-text         # apply
```

Retensi file PDF CV analisis selesai dijalankan oleh timer harian `langkahkarier-cv-file-retention.timer` (user `langkahkarier`, skrip `cleanup:cv-files`; hanya menghapus PDF bila `cv_text` sudah tersimpan dan melewati `CV_FILE_RETENTION_DAYS`):

```bash
npm run cleanup:cv-files:check   # dry-run
npm run cleanup:cv-files         # apply
```

Retensi laporan analisis & pembersihan analisis gagal dijalankan oleh timer harian `langkahkarier-analysis-purge.timer` (`04:35 Asia/Bangkok`, user `langkahkarier`, memanggil `npx tsx scripts/cleanup-analyses.ts --apply`). Dengan `ANALYSIS_RETENTION_DAYS=off`, laporan analisis selesai disimpan selama akun aktif, sedangkan analisis gagal tetap dianonimkan otomatis setelah `ANALYSIS_FAILED_RETENTION_DAYS` (default 14 hari):

```bash
npx tsx scripts/cleanup-analyses.ts --dry-run
npx tsx scripts/cleanup-analyses.ts --apply
```

Backup harian database PostgreSQL dan folder `storage/` dijalankan oleh timer `langkahkarier-backup.timer` (`02:30 Asia/Bangkok`, user `root`, skrip `deploy/backup/langkahkarier-backup.sh`), diverifikasi otomatis dengan `pg_restore --list` dan `tar -tzf`, serta merotasi 7 pasangan arsip harian terbaru. Lihat [runbook retensi data](docs/RUNBOOK-RETENSI-DATA.md) dan [runbook backup & pemulihan](docs/RUNBOOK-BACKUP.md).

Admin dikonfigurasi melalui `ADMIN_EMAILS` (akun admin tidak dapat dihapus melalui halaman profil). File CV dan bukti kampanye disimpan privat (PDF CV dihapus sesuai `CV_FILE_RETENTION_DAYS`, teks CV dan laporan disimpan selama akun aktif), sementara pengguna dapat menghapus laporan tertentu atau menghapus akunnya sendiri kapan saja melalui konfirmasi email di `/dashboard/profil` (seluruh data & file pribadi dihapus dan `users` di-tombstone agar email dapat dipakai mendaftar ulang; riwayat pembayaran, kredit, dan tryout dipertahankan secara anonim untuk audit transaksi).
