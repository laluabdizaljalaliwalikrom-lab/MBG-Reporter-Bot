<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# SiGizi — Panduan AI Pengembangan

## Deskripsi Proyek
**SiGizi** (*Sistem Operasional & Keuangan SPPG Terpadu*) untuk **Satuan Pelayanan Pemenuhan Gizi (SPPG) Lombok Timur Sikur 2 — Yayasan Gerakan Arah Bersama** (Badan Gizi Nasional). Aplikasi web ERP penuh berbasis Dashboard untuk:
- Pelaporan distribusi harian & mingguan + generator poster media sosial (AI cutout ompreng BRIA RMBG-1.4)
- Perencanaan menu bergizi berbasis Gemini AI (**Menu Planner / MBG Maker**) sesuai standar BGN & AKG
- Pengadaan bahan baku & operasional (**Purchase Order / PO**)
- Operasional dapur (**LPBP**, **Uji Organoleptik**, **Logbook**, **Limbah**, **Sampel Makanan**)
- Manajemen stok gudang (**Saldo Stok**, **Opname**, **Kartu & Riwayat Mutasi**)
- Penerima manfaat (kelompok & individu), absensi relawan & ompreng, cetak stiker ompreng
- Keuangan standar **BPK (`versi04@2025`)**: BKU, 7 Buku Pembantu, RAB vs Aktual, LPA, SPTJ, BAPSD, Catatan Harian, DafNom, Kuitansi, LPDH, Triwulan, dan ekspor Excel `.xlsx` 14-sheet
- Manajemen sistem (periode operasional, pengguna/relawan, posisi/tarif, role, supplier, audit log)

## Tech Stack
- **Framework:** Next.js 16.2.4 (App Router, Turbopack, `src/proxy.ts` untuk proteksi rute)
- **Bahasa:** TypeScript (strict, 0 `any` di lint)
- **UI & Design System:** React 19, Tailwind CSS v4, **TailwindAdmin** semantic tokens (`bg-card`, `border-border`, `bg-primary` `#5d87ff`, `bg-lightprimary`, `bg-success`, `bg-warning`, `bg-error`), `@iconify/react` (`solar:*`) + `lucide-react`, `apexcharts` / `react-apexcharts`
- **Database:** Supabase (PostgreSQL + Realtime + Storage)
- **Dokumen & Media:** Satori + `@resvg/resvg-js` (poster PNG 1080×1350), `@huggingface/transformers` (BRIA RMBG-1.4 cutout lokal), `@react-pdf/renderer` (PDF PO & Laporan Mingguan), `xlsx` (ekspor Excel BPK 14-sheet)
- **Linting:** ESLint 9 (`eslint-config-next`) — wajib **0 errors, 0 warnings** (`npm run lint`)

---

## Struktur Direktori Utama

```
src/
├── proxy.ts                              # Proteksi rute Next.js 16 (wajib cookie mbg_session kecuali publik)
├── app/
│   ├── layout.tsx                        # Root layout (DM Sans, ThemeProvider, SidebarProvider, PeriodProvider)
│   ├── loading.tsx                       # Global TailwindAdmin circular spinner
│   ├── globals.css                       # Token semantik TailwindAdmin (@theme inline) + print CSS
│   ├── page.tsx & dashboard/page.tsx     # Render Dashboard SPA
│   ├── login/page.tsx                    # Login split-screen SiGizi (foto tim /images/sppg-team.jpg)
│   ├── menu/page.tsx                     # Portal menu publik (tanpa login)
│   └── api/                              # 52 API routes (SEMUA wajib `export const dynamic = "force-dynamic"`)
│       ├── auth/{login,logout,me}/       # Session HMAC-SHA256 cookie `mbg_session` (7 hari)
│       ├── public/menu/                  # Endpoint publik tanpa auth
│       ├── ai/{menu-generator,models,test-model,cutout-ompreng}/
│       ├── reports/, generate-poster/    # Laporan harian (stateless preview -> confirm save) & poster
│       ├── menus/{,closest-price,holidays,period-config,transfer}/
│       ├── purchase-orders/{,sync-dapur-online}/   # Mendukung ?summary=1 (~90% lebih ringan)
│       ├── operasional/{logbooks,lpbp,organoleptik,sampah,sampel,sync-dapur-online}/
│       ├── stok/{,deduct-from-menu,receive-po,seed-operasional,sync-dapur-online}/
│       │                                           # Mendukung ?balances_only=1, ?start_date, ?end_date, ?limit, ?offset
│       ├── keuangan/{,lpdh,payroll,sync-dapur-online}/
│       ├── penerima-manfaat/, kelompok-penerima-manfaat/
│       ├── absensi/{relawan,ompreng}/, rekapan/summary/, sppg/, settings/
│       └── sistem/{periods,users,positions,roles,suppliers,audit-logs,sync-dapur-online}/
├── layout/
│   ├── AppSidebar.tsx                    # Sidebar solid `bg-card`, logo SiGizi, hover prefetch API
│   ├── AppHeader.tsx                     # Topbar: search Ctrl+K, dropdown Periode universal (mobile+desktop), theme, profil
│   └── Backdrop.tsx
├── context/
│   ├── ThemeContext.tsx                  # Mode terang/gelap
│   ├── SidebarContext.tsx                # State expand/collapse & drawer mobile
│   └── PeriodContext.tsx                 # Periode operasional aktif universal (16 periode lintas 2026)
├── components/
│   ├── Dashboard.tsx                     # SPA shell; 14 tab fitur lazy-loaded via `next/dynamic` + `TailwindSpinner`
│   ├── MBGMaker.tsx                      # Tab Menu Planner (Gemini AI + panel kepatuhan BGN)
│   ├── WeeklyReportView.tsx & WeeklyReportPDF.tsx
│   ├── shared/
│   │   ├── SiGiziLogo.tsx                # Logo SVG brand SiGizi (compact, showSubtitle, inverted)
│   │   ├── TailwindSpinner.tsx           # Spinner minimalis asli TailwindAdmin
│   │   └── CardBox.tsx
│   ├── ui/                               # Button, Badge, SbCard, SbModal, SbTable (semua token TailwindAdmin)
│   └── features/
│       ├── dashboard/DashboardOverviewTab.tsx      # Command Center 4 baris (KPI BPK, ApexCharts, aktivitas)
│       ├── keuangan/
│       │   ├── KeuanganTab.tsx                     # 4 tab datar: Transaksi, Anggaran, Buku Kas, Laporan & Dokumen
│       │   ├── TransactionModal.tsx                # Modal Tambah/Edit (Pengeluaran, Penerimaan, Mutasi Kas, Tarik PO)
│       │   ├── SaldoAwalModal.tsx                  # Modal Saldo Buku BPK (1000 BKU = 1101 Petty + 1102 Bank = 2110 Banper)
│       │   ├── KeuanganLaporanSubTab.tsx           # LPA, SPTJ, BAPSD, Catatan Harian, DafNom, Triwulan
│       │   ├── KeuanganLpdhKuitansiSubTab.tsx      # LPDH harian & Kuitansi
│       │   └── finance-utils.ts                    # `computeBpkSummary()`, `extractTrxMeta()`, `encodeTrxCatatan()`
│       ├── reports/                                # LaporanFormTab, RiwayatLaporanTab, ReportPreviewModal, ReportDetailModal, CutoutRefineModal
│       ├── po/                                     # PurchaseOrderTab, PurchaseOrderPreview, PurchaseOrderReceiptPreview, PurchaseOrderPDF
│       ├── operasional/OperasionalTab.tsx          # Belanja Operasional, LPBP, Organoleptik, Logbook, Sampah, Sampel, Gaji
│       ├── stok/ManajemenStokTab.tsx               # Saldo, Opname, Kartu & Mutasi Stok (filter periode aktif)
│       ├── penerima/, absensi/, rekap/, stiker/, sppg/, sistem/, settings/
├── lib/
│   ├── auth.ts                           # HMAC session token, scrypt password hash, `requireSession()`, `requireAdmin()`
│   ├── client-cache.ts                   # `fetchCachedJson()`, `prefetchJson()`, `invalidateCache()` (SWR 30s)
│   ├── supabase.ts                       # Supabase client (support NEXT_PUBLIC_ & server env)
│   ├── bpk-excel-export.ts               # Ekspor workbook `.xlsx` 14-sheet standar BPK
│   ├── mbg-standards.ts                  # Sumber tunggal standar BGN (5 komponen, pagu, AKG, harga, `evaluasiVarian()`)
│   ├── poster-meta.ts, poster-intelligence.ts, poster-templates.ts, poster-service.ts
│   ├── ompreng-cutout.ts                 # Cutout objek ompreng lokal (full BRIA RMBG-1.4 via @huggingface/transformers)
│   ├── gemini-models.ts, gemini-schemas.ts, gemini-server.ts
│   └── hooks/useLaporanRealtime.ts       # Realtime `mbg_reports` dengan tipe ketat `ExtractedReportData`
└── data/                                 # Snapshot Dapur Online (dibaca server-side via `fs.readFileSync`)
    ├── dapur_online_finance.json         # 16 periode saldo awal, 355 transaksi BKU, 3 LPDH, 46 payroll
    ├── dapur_online_po.json              # 163 PO (85 Bahan Baku + 78 Operasional, 1.922 item)
    ├── dapur_online_operasional.json     # 85 LPBP harian + 1 Uji Organoleptik
    ├── dapur_online_stok.json            # 201 saldo stok bahan baku + 2.807 mutasi gudang
    └── dapur_online_periods.json, dapur_online_sistem_seed.ts, master_bahan_baku.json
```

---

## Arsitektur Keamanan, Auth & Performa

### 1. Proteksi Rute (`src/proxy.ts` — Next.js 16)
- Next.js 16 mengganti `middleware.ts` dengan **`src/proxy.ts`** (`export function proxy(request: NextRequest)`).
- Cookie sesi `mbg_session` ditandatangani HMAC-SHA256 (`src/lib/auth.ts`). Wajib set `AUTH_SECRET` di `.env.local` & Vercel.
- Rute publik tanpa login: `/login`, `/menu`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/public/*`, dan aset statis.
- Semua `/api/*` lain tanpa sesi valid mengembalikan **HTTP 401**.
- `/api/settings` menyamarkan (`maskSecret`) key sensitif seperti `gemini_api_key` pada `GET` dan mewajibkan `requireAdmin()` pada `POST`.

### 2. Performa & Caching (`src/lib/client-cache.ts`)
- Gunakan `fetchCachedJson(url, { force })` untuk endpoint GET di tab fitur agar perpindahan tab terasa instan (0 ms, Stale-While-Revalidate 30 detik).
- Selalu panggil `invalidateCache("/api/...")` atau `fetchAll(true)` setelah operasi mutasi (`POST`/`PUT`/`DELETE`).
- Gunakan mode query ringan bila tidak butuh payload penuh:
  - `GET /api/purchase-orders?summary=1` (tanpa kolom `items` JSONB — hemat ~90% payload)
  - `GET /api/stok?balances_only=1` (tanpa ledger) atau `?start_date=...&end_date=...&limit=1000`
- Tab non-utama di `Dashboard.tsx` di-lazy-load dengan `next/dynamic(..., { ssr: false, loading: TabLoader })` memakai `<TailwindSpinner />`.
- Hover pada menu di `AppSidebar.tsx` memicu `prefetchJson(...)` secara otomatis.

---

## Konvensi UI / Design System (TailwindAdmin & 6 Prinsip UI/UX SiGizi)
Setiap pengembangan antarmuka **WAJIB** menerapkan 6 prinsip berikut secara konsisten:
1. **Visual Hierarchy**: Maksimal **1 tombol Primary (`bg-primary`)** per blok/modal; aksi pendamping memakai `outline` (`border-border bg-card`); angka KPI & finansial wajib memakai `tabular-nums` dengan kontras ukuran tegas terhadap labelnya.
2. **Spacing System (Grid 4px / 8px)**: Jarak antar-bagian `space-y-5` / `space-y-4`; padding kartu utama `p-5`, kartu KPI `p-4`; grid gap `gap-4` / `gap-5`. Radius standar kartu & tombol `rounded-[7px]`, modal `rounded-[12px]`.
3. **Type Scale Minimum**: Judul halaman/modal `text-lg`–`text-xl` (`font-bold tracking-tight`); sub-judul `text-sm`–`text-base` (`font-semibold`); body/tabel/input `text-xs`–`text-sm`; metadata/badge **minimum `text-[11px]`** (**dilarang** memakai `text-[8px]`–`text-[10px]` untuk teks informatif).
4. **Semantic Color (100% TailwindAdmin)**: WAJIB memakai token semantik (`bg-card`, `bg-background`, `bg-muted`, `border-border`, `text-foreground`, `text-muted-foreground`, `bg-primary` `#5d87ff`, `bg-primaryemphasis`, `bg-lightprimary`, `bg-success`, `bg-lightsuccess`, `bg-warning`, `bg-lightwarning`, `bg-error`, `bg-lighterror`). **JANGAN** gunakan token legacy (`bg-brand-*`, `bgn-gold`, `#e3e6f0`, `#858796`, atau hardcoded `bg-white dark:bg-gray-900` / `rounded-3xl` / `shadow-2xl`, kecuali pratinjau cetak kertas A4).
5. **Thumb Zone (Mobile Ergonomics)**: Navigasi cepat mobile berada di zona jempol bawah (`src/layout/MobileBottomNav.tsx`, `lg:hidden`, `h-[60px]`); target sentuh tombol & input utama di mobile minimal `40px` (`h-10` / `min-h-[40px]`).
6. **Micro-Interactions**: Tombol & kartu interaktif memakai `transition-all duration-150 active:scale-[0.98]` serta `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30`; modal memakai `animate-modal-enter` dan panel tab memakai `animate-ui-enter` (menghormati `prefers-reduced-motion`).

Aturan tambahan:
- Loading state standar: `<TailwindSpinner />` (bukan kotak skeleton abu-abu).
- **Periode operasional bersifat universal** melalui `usePeriod()` (dropdown di `AppHeader.tsx`, tampil di desktop & mobile) — jangan buat tombol filter periode duplikat di dalam tab fitur.
- **Single-SPPG app**: SPPG aktif adalah `sppgList[0]` (`Lombok Timur Sikur Sikur 2`). Jangan tambah dropdown multi-SPPG yang tidak perlu.
- **Hydration safety (Vercel)**: Jangan render `toLocaleDateString("id-ID")` langsung saat SSR — gunakan `useEffect` atau `suppressHydrationWarning`.
- **React 19 ESLint**: Jangan panggil `setState` sinkron di dalam body `useEffect` (bungkus dalam `setTimeout(..., 0)` + cleanup atau async IIFE) dan jangan mutasi `ref.current` saat render.

---

## Aturan Bisnis Modul Utama

### 1. Keuangan Standar BPK (`src/components/features/keuangan/`)
- **4 Tab Datar** (tanpa tab berlapis 3 level): `Transaksi`, `Anggaran`, `Buku Kas & Pembantu`, `Laporan & Dokumen` (Pusat Dokumen 2-kolom).
- **Rumus BPK wajib (`computeBpkSummary` di `finance-utils.ts`)**:
  - `1000 BKU = 1101 Petty Cash + 1102 Kas di Bank`, dan `1000 BKU = 2110 Dana Bantuan Pemerintah`.
  - **Jangan menjumlahkan seluruh baris `mbg_finance_balances`** (akan menyebabkan double/triple counting).
  - Saldo awal per periode disimpan di `system_settings` key `keuangan_period_balances` (map `start_date|end_date -> { bku, petty, bank, banper, diajukan_* }`).
  - Transaksi dua dimensi (`buku_pembantu` + `kas_akun`): `kas_akun` (`bp_bank` | `bp_petty`) & `po_id` disandikan aman di kolom `catatan` melalui `encodeTrxCatatan()` / `extractTrxMeta()` (zero SQL migration).
  - `mutasi_kas` (Bank ↔ Petty Cash) memindahkan saldo antar kas tanpa mengubah total BKU.
- **Anggaran Harian BPK**:
  - Bahan Makanan: `Balita + PAUD/TK/RA + SD 1–3` @ **Rp8.000**; `SD 4–6 + SMP + SMA + Guru + Bumil + Busui` @ **Rp10.000**.
  - Operasional: `Total Paket × Rp3.000`. Insentif Fasilitas: `Rp6.000.000/hari` (`3.000 × Rp2.000`).

### 2. Laporan Harian, Poster & Cutout Ompreng
- **Stateless Preview**: Klik *Pratinjau Laporan* tidak langsung menyimpan ke database; data baru disimpan ke `mbg_reports` setelah user menekan tombol setujui/simpan di modal pratinjau.
- **6 Template Poster 1080×1350px** (`poster-templates.ts`): `Comic Pop Art`, `Scrapbook Polaroid`, `Sunburst Promo`, `Fresh Mint Market`, `Retro Diner Check`, `Neon Pop Night` dengan tipografi besar yang terbaca di mobile dan foto ompreng mengambang hasil cutout.
- **Cutout Ompreng (`ompreng-cutout.ts`)**: Gunakan **full BRIA RMBG-1.4** (`briaai/RMBG-1.4` via `@huggingface/transformers`, gratis & lokal di browser) + `CutoutRefineModal.tsx` (kuas Erase/Restore manual). Jangan ganti ke Gemini image generation (kuota 0 di free tier) atau BRIA RMBG-2.0/3.0 (gated / tanpa ONNX browser).

### 3. Standar Menu MBG (BGN) — `src/lib/mbg-standards.ts`
Sumber tunggal standar gizi & pagu (client-safe). **Jangan duplikasi angka standar di file lain**:
- **5 komponen wajib**: karbohidrat, protein hewani, protein nabati, sayur, buah (`KOMPONEN_WAJIB` — wajib sinkron dengan `KATEGORI_KOMPONEN` di `gemini-schemas.ts`).
- **Pagu bahan baku**: Porsi Kecil **Rp8.000**, Porsi Besar **Rp10.000** (terpisah dari operasional Rp3.000 & fasilitas Rp2.000).
- **Kepatuhan deterministik**: `evaluasiVarian()` menghitung skor 0–100 (40% kelengkapan 5 komponen, 40% rentang gizi AKG, 20% anggaran).

### 4. Gemini AI (MBG Maker)
- Endpoint: `POST /api/ai/menu-generator` (`generate_menu`, `adapt_variant`, `estimate_nutrition`, `give_suggestions`, `suggest_menu_ideas`), `GET /api/ai/models`, `POST /api/ai/test-model`.
- REST API langsung (`src/lib/gemini-server.ts`, server-only) dengan chain fallback model dari `system_settings` (`gemini_models`) → default di `src/lib/gemini-models.ts`.
- `thinkingConfig` per keluarga model (`buildThinkingConfig()`): Gemini 3.x/4.x pakai `thinkingLevel`, Gemini 2.5 pakai `thinkingBudget: 0`, selain itu dihilangkan.
- Strict JSON via `responseJsonSchema` + `responseMimeType: "application/json"` (jangan campur `responseSchema`). Bila menambah field output AI, perbarui `gemini-schemas.ts` DAN parser di `MBGMaker.tsx`.

---

## Checklist Wajib Sebelum Selesai Mengedit
1. Semua API route baru wajib memiliki `export const dynamic = "force-dynamic"`.
2. Jalankan `npm run lint` → wajib **0 errors, 0 warnings**.
3. Jalankan `npm run build` → wajib **exit code 0** (TypeScript + Turbopack).
4. Jaga semua CSS `@media print` & pratinjau cetak kertas A4 (PO, LPBP, BKU, LPA, SPTJ, BAPSD, Kuitansi, Laporan Mingguan) tetap utuh.
