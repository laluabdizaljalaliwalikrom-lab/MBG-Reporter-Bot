# SiGizi — Sistem Operasional & Keuangan SPPG Terpadu

**SiGizi** adalah aplikasi web ERP operasional, logistik, gizi, pelaporan, dan keuangan standar **BPK (`versi04@2025`)** untuk **Satuan Pelayanan Pemenuhan Gizi (SPPG) Lombok Timur Sikur 2 — Yayasan Gerakan Arah Bersama** di bawah program **Makan Bergizi Gratis (MBG) — Badan Gizi Nasional (BGN)**.

---

## Fitur Utama

- **Dashboard Command Center**: Ringkasan eksekutif 4 baris — Saldo Kas BKU BPK, serapan anggaran periode aktif, jumlah penerima manfaat harian, status gudang & PO, grafik arus kas & komposisi belanja (*ApexCharts*), serta aktivitas terkini.
- **Keuangan Standar BPK (4 Tab Datar)**:
  - **Transaksi**: Jurnal transaksi 2 dimensi (Pos/Buku Pembantu + Akun Kas Bank/Petty), modal **Saldo Awal BPK** (`1000 BKU = 1101 Petty + 1102 Bank = 2110 Dana Bantuan Pemerintah`), mutasi antar-kas, dan tarik nota PO.
  - **Anggaran**: RAB harian vs realisasi aktual (*Bahan Baku*, *Operasional*, *Insentif Fasilitas*).
  - **Buku Kas & Pembantu**: 7 buku BPK (*BKU*, *BP Bank*, *BP Petty Cash*, *BP Bahan Baku*, *BP Operasional*, *BP Fasilitas*, *BP Pajak*) lengkap dengan pratinjau cetak A4.
  - **Laporan & Dokumen**: Pusat Dokumen 2 kolom (*LPA*, *SPTJ*, *BAPSD*, *Catatan Harian*, *DafNom*, *Kuitansi*, *LPDH*, *Triwulan*) + **Ekspor Excel BPK `.xlsx` 14-sheet**.
- **Menu Planner AI (MBG Maker)**: Generator & adaptasi menu bergizi berbasis **Gemini AI** dengan evaluasi kepatuhan deterministik standar BGN (5 komponen wajib, AKG porsi kecil/besar/B3, pagu Rp8.000/Rp10.000).
- **Laporan Harian, Mingguan & Generator Poster**:
  - Pratinjau laporan *stateless* sebelum simpan ke database.
  - **6 Template Poster 1080×1350px** siap media sosial + **AI Cutout Ompreng** lokal di browser (**BRIA RMBG-1.4**) dan kuas penyempurnaan manual (*Erase/Restore*).
  - Ekspor PDF Laporan Mingguan & Cetak Stiker Ompreng.
- **Purchase Order (PO) & Operasional Dapur**: Nota Pesanan Bahan Baku, PO Belanja Barang/Jasa Operasional, LPBP harian, Uji Organoleptik, Logbook, Pengelolaan Limbah, Sampel Makanan, dan Payroll Relawan.
- **Manajemen Stok Gudang**: Saldo stok bahan baku & operasional, Stock Opname, Penerimaan PO, pemakaian menu otomatis, serta Kartu & Riwayat Mutasi Stok per periode aktif.
- **Penerima Manfaat, Absensi & Manajemen Sistem**: Data KPM kelompok & individu, absensi relawan & distribusi ompreng, manajemen 16 periode operasional (selector universal di topbar), pengguna/role, supplier, audit log, dan **Portal Menu Publik (`/menu`)**.

---

## Tech Stack

- **Framework**: Next.js 16.2.4 (App Router, Turbopack, `src/proxy.ts` Auth Middleware)
- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Design System **TailwindAdmin**), `@iconify/react`, `lucide-react`, `apexcharts`
- **Database & Realtime**: Supabase (PostgreSQL + Realtime + Storage)
- **AI & Media**: Gemini REST API, `@huggingface/transformers` (BRIA RMBG-1.4), Satori + `@resvg/resvg-js`, `@react-pdf/renderer`, `xlsx`

---

## Konfigurasi Lingkungan (`.env.local`)

Buat file `.env.local` di root proyek dengan variabel berikut:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<supabase-service-role-key>

# Wajib untuk keamanan penandatanganan cookie sesi (HMAC-SHA256)
AUTH_SECRET=<string-acak-minimal-32-karakter>

# Opsional (bisa juga diatur melalui menu Pengaturan di aplikasi)
GEMINI_API_KEY=<google-ai-studio-api-key>
```

---

## Menjalankan Secara Lokal

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser (pengguna yang belum login akan diarahkan ke `/login`; portal publik tersedia di `/menu`).

### Verifikasi Kode & Build Produksi

```bash
# Linting (wajib 0 errors, 0 warnings)
npm run lint

# Build produksi (TypeScript + Turbopack)
npm run build

# Jalankan hasil build produksi
npm run start
```

---

## Deployment (Vercel)

1. Hubungkan repositori ke proyek **Vercel**.
2. Masukkan seluruh variabel lingkungan (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, serta opsional `GEMINI_API_KEY`) pada **Project Settings → Environment Variables**.
3. Deploy — Next.js 16 secara otomatis mengaktifkan `src/proxy.ts` untuk proteksi rute dan seluruh 52 API routes secara dinamis.

---

> Dokumentasi teknis & aturan pengembangan untuk AI tersedia di [AGENTS.md](./AGENTS.md).
