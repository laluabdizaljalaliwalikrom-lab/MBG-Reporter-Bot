-- Create the mbg_reports table
CREATE TABLE IF NOT EXISTS mbg_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    whatsapp_from TEXT,
    raw_message TEXT,
    extracted_data JSONB,
    status TEXT DEFAULT 'DRAFT',
    
    -- Extracted fields for easier access (optional but recommended)
    tanggal DATE,
    porsi_besar INTEGER,
    porsi_kecil INTEGER,
    menu TEXT,
    energi NUMERIC,
    protein NUMERIC,
    lemak NUMERIC,
    karbohidrat NUMERIC,
    serat NUMERIC,
    
    -- New fields for state management and media
    photo_url TEXT,
    poster_url TEXT
);

-- Disable RLS for mbg_reports (Supabase enables RLS by default on new projects)
ALTER TABLE mbg_reports DISABLE ROW LEVEL SECURITY;

-- Create the sppg_data table
CREATE TABLE IF NOT EXISTS sppg_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    nama_sppg TEXT UNIQUE NOT NULL,
    porsi_kecil INTEGER DEFAULT 0,
    porsi_besar INTEGER DEFAULT 0,
    balita INTEGER DEFAULT 0,
    bumil INTEGER DEFAULT 0,
    busui INTEGER DEFAULT 0,
    kepala_sppg TEXT DEFAULT '',  -- Nama Kepala SPPG (e.g. Drs. Ahmad Hidayat, M.Si)
    pengawas_gizi TEXT DEFAULT '', -- Nama Pengawas Gizi (e.g. Ns. Fatimah, S.Gz)
    kontak_pengaduan TEXT DEFAULT '', -- Kontak WA Pengaduan SPPG (e.g. 08123456789)
    tiktok TEXT DEFAULT '',           -- Akun TikTok SPPG (e.g. sppg_bandung)
    instagram TEXT DEFAULT '',        -- Akun Instagram SPPG (e.g. sppg_bandung)
    sub_wilayah TEXT DEFAULT ''       -- Keterangan wilayah/pelayanan (e.g. Kawasan Pelayanan Mandiri)
);

-- Migration query to add columns if table already exists in Supabase:
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS kepala_sppg TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS pengawas_gizi TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS kontak_pengaduan TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS tiktok TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS instagram TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS sub_wilayah TEXT DEFAULT '';

-- Disable RLS for sppg_data (matching mbg_reports behaviour)
ALTER TABLE sppg_data DISABLE ROW LEVEL SECURITY;

-- Dapur Online /api/v1/tenant/profile parity columns on sppg_data
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS sppg_code TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS domain TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS yayasan_name TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS yayasan_leader TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS bank_account_no TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS akuntan TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS ahli_gizi TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_street TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_village_type TEXT DEFAULT 'Desa';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_village TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_district TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_city_type TEXT DEFAULT 'Kabupaten';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_city TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_province TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS address_postal_code TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS latitude NUMERIC;
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS longitude NUMERIC;
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS geofence_radius INTEGER DEFAULT 40;
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS gdrive_lpdh_folder_url TEXT DEFAULT '';
ALTER TABLE sppg_data ADD COLUMN IF NOT EXISTS gdrive_lpdh_folder_id TEXT DEFAULT '';

-- Create the mbg_menus table (MBG Maker feature)
CREATE TABLE IF NOT EXISTS mbg_menus (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    nama_menu TEXT NOT NULL,                          -- Nama menu utama
    tanggal DATE,                                     -- Tanggal target menu
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL, -- Referensi SPPG
    menu_data JSONB NOT NULL DEFAULT '{}',            -- Data semua variant menu (porsi besar/kecil, PMT)
    status TEXT DEFAULT 'DRAFT',                      -- DRAFT | FINALIZED
    catatan TEXT,                                     -- Catatan tambahan
    is_template BOOLEAN DEFAULT FALSE,                -- True = template reusable
    template_name TEXT                                -- Nama template (jika is_template = true)
);

-- Disable RLS for mbg_menus
ALTER TABLE mbg_menus DISABLE ROW LEVEL SECURITY;

-- ============================================
-- Kelompok Penerima Manfaat (grup sekolah/posyandu/dll)
-- ============================================
CREATE TABLE IF NOT EXISTS kelompok_penerima_manfaat (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL,
    nama_kelompok TEXT NOT NULL,
    jenis TEXT DEFAULT 'Sekolah',
    kategori TEXT DEFAULT '',
    alamat TEXT DEFAULT '',
    kontak TEXT DEFAULT '',
    catatan TEXT DEFAULT ''
);

ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS jenis TEXT DEFAULT 'Sekolah';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS kategori TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS alamat TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS kontak TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS catatan TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

ALTER TABLE kelompok_penerima_manfaat DISABLE ROW LEVEL SECURITY;

-- ============================================
-- Penerima Manfaat (individu)
-- ============================================
CREATE TABLE IF NOT EXISTS penerima_manfaat (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL,
    kelompok_id UUID REFERENCES kelompok_penerima_manfaat(id) ON DELETE SET NULL,
    nama_lengkap TEXT NOT NULL,
    tanggal_lahir DATE,
    gender TEXT DEFAULT '',
    nik TEXT DEFAULT '',
    identity_type TEXT DEFAULT 'nik',
    identity_code TEXT DEFAULT '',
    kategori TEXT DEFAULT '',
    sub_kategori TEXT DEFAULT '',
    status TEXT DEFAULT 'Aktif',
    tanggal_mulai DATE,
    tanggal_berhenti DATE,
    catatan TEXT DEFAULT ''
);

ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS kelompok_id UUID REFERENCES kelompok_penerima_manfaat(id) ON DELETE SET NULL;
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS nik TEXT DEFAULT '';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS identity_type TEXT DEFAULT 'nik';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS identity_code TEXT DEFAULT '';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS kategori TEXT DEFAULT '';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS sub_kategori TEXT DEFAULT '';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Aktif';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS tanggal_mulai DATE;
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS tanggal_berhenti DATE;
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS catatan TEXT DEFAULT '';
ALTER TABLE penerima_manfaat ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

ALTER TABLE penerima_manfaat DISABLE ROW LEVEL SECURITY;
-- Migration: KPM fields (kode, kader, telepon, email)
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS kode TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS nama_kader TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS telepon TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';

-- Migration: Standar Penerima Manfaat Dapur Online (Sekolah/Posyandu & Rincian Porsi)
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS jabatan_pic TEXT DEFAULT '';
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS porsi_kecil INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS porsi_besar INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS guru INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS balita INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS bumil INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS busui INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS lainnya INTEGER DEFAULT 0;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS dapur_online_id INTEGER;
ALTER TABLE kelompok_penerima_manfaat ADD COLUMN IF NOT EXISTS period_id INTEGER;

-- ============================================
-- System Settings (key-value store)
-- ============================================
-- Dipakai oleh /api/settings dan lib/gemini-server.ts:
--   - gemini_api_key : API key Google AI Studio (fallback ke process.env.GEMINI_API_KEY)
--   - gemini_models  : chain fallback model, dipisah koma
CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT
);

ALTER TABLE system_settings DISABLE ROW LEVEL SECURITY;

-- ============================================
-- Realtime (sinkronisasi dashboard antar browser)
-- ============================================
-- Tabel mbg_reports dibuat lewat SQL Editor TIDAK otomatis masuk publication
-- realtime. Tanpa baris di bawah ini, hook useLaporanRealtime tidak menerima
-- event INSERT/UPDATE/DELETE dan dashboard tidak live-update.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'mbg_reports'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE mbg_reports;
    END IF;
END $$;

-- ============================================
-- Preorder Bahan Baku / Purchase Orders (PO Akuntan)
-- ============================================
CREATE TABLE IF NOT EXISTS mbg_purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    nomor_po TEXT NOT NULL,
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL,
    menu_id UUID REFERENCES mbg_menus(id) ON DELETE SET NULL,
    sppg_nama TEXT NOT NULL,
    id_sppg TEXT DEFAULT '',
    nama_yayasan TEXT DEFAULT '',
    alamat_sppg TEXT DEFAULT '',
    kepada TEXT DEFAULT 'Tanpa Supplier',
    alamat_tujuan TEXT DEFAULT 'Ditempat',
    waktu_drop TEXT DEFAULT '',
    tanggal_po DATE NOT NULL DEFAULT CURRENT_DATE,
    items JSONB NOT NULL DEFAULT '[]',
    total NUMERIC DEFAULT 0,
    kota_tanggal TEXT DEFAULT '',
    jabatan_penandatangan TEXT DEFAULT 'Perwakilan Yayasan/Pemilik Fasilitas',
    nama_penandatangan TEXT DEFAULT '',
    status TEXT DEFAULT 'DRAFT',
    catatan TEXT
);

ALTER TABLE mbg_purchase_orders DISABLE ROW LEVEL SECURITY;

-- ============================================
-- FASE 1: Manajemen Sistem, Periode, Relawan, Jabatan, Role & Audit Log
-- ============================================

-- 1. Periode Operasional SPPG
CREATE TABLE IF NOT EXISTS mbg_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status TEXT DEFAULT 'active', -- active | closed
    health_fund NUMERIC DEFAULT 0
);
ALTER TABLE mbg_periods DISABLE ROW LEVEL SECURITY;

-- 2. Master Jabatan Relawan & Staf
CREATE TABLE IF NOT EXISTS mbg_positions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL,
    nama_jabatan TEXT NOT NULL,
    tarif_harian NUMERIC DEFAULT 0,
    kategori TEXT DEFAULT 'Relawan' -- Staf Inti | Relawan Dapur | Driver & Distribusi
);
ALTER TABLE mbg_positions DISABLE ROW LEVEL SECURITY;

-- 3. Role & Hak Akses
CREATE TABLE IF NOT EXISTS mbg_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    nama_role TEXT UNIQUE NOT NULL,
    deskripsi TEXT DEFAULT '',
    permissions JSONB NOT NULL DEFAULT '[]'
);
ALTER TABLE mbg_roles DISABLE ROW LEVEL SECURITY;

-- 4. User & Relawan SPPG (Login & Master Relawan)
CREATE TABLE IF NOT EXISTS mbg_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE SET NULL,
    position_id UUID REFERENCES mbg_positions(id) ON DELETE SET NULL,
    role_id UUID REFERENCES mbg_roles(id) ON DELETE SET NULL,
    nama_lengkap TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    telepon TEXT DEFAULT '',
    nik TEXT DEFAULT '',
    role_name TEXT DEFAULT 'Relawan',
    status TEXT DEFAULT 'Aktif'
);
ALTER TABLE mbg_users DISABLE ROW LEVEL SECURITY;

-- 5. Audit Log Aktivitas
CREATE TABLE IF NOT EXISTS mbg_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    user_id UUID,
    user_name TEXT DEFAULT '',
    action TEXT NOT NULL,
    module TEXT NOT NULL,
    detail TEXT DEFAULT ''
);
ALTER TABLE mbg_audit_logs DISABLE ROW LEVEL SECURITY;

-- ============================================
-- FASE 2: Kalender Menu Periode & Hari Libur
-- ============================================
ALTER TABLE mbg_menus ADD COLUMN IF NOT EXISTS period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL;
ALTER TABLE mbg_purchase_orders ADD COLUMN IF NOT EXISTS period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS mbg_menu_holidays (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    tanggal DATE NOT NULL,
    keterangan TEXT DEFAULT 'Hari Libur Operasional'
);
ALTER TABLE mbg_menu_holidays DISABLE ROW LEVEL SECURITY;

-- ============================================
-- FASE 3: Operasional Dapur & Pengendalian Mutu
-- ============================================

-- 1. Logbook Harian Dapur
CREATE TABLE IF NOT EXISTS mbg_logbooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    nama_menu TEXT NOT NULL,
    jam_mulai TEXT DEFAULT '',
    jam_selesai TEXT DEFAULT '',
    suhu_matang TEXT DEFAULT '',
    petugas TEXT DEFAULT '',
    status TEXT DEFAULT 'Berjalan', -- Berjalan | Selesai | Dibatalkan
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_logbooks DISABLE ROW LEVEL SECURITY;

-- 2. Uji Organoleptik Makanan
CREATE TABLE IF NOT EXISTS mbg_organoleptik (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    nama_menu TEXT NOT NULL,
    warna TEXT DEFAULT 'Baik',
    aroma TEXT DEFAULT 'Normal',
    rasa TEXT DEFAULT 'Enak / Sesuai',
    tekstur TEXT DEFAULT 'Sesuai',
    kelayakan TEXT DEFAULT 'Layak', -- Layak | Tidak Layak
    penguji TEXT DEFAULT '',
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_organoleptik DISABLE ROW LEVEL SECURITY;

-- 3. Bank Sampel Makanan (2x24 Jam)
CREATE TABLE IF NOT EXISTS mbg_food_samples (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    kode_sampel TEXT NOT NULL,
    nama_menu TEXT NOT NULL,
    jam_simpan TEXT DEFAULT '',
    suhu_simpan TEXT DEFAULT '4°C',
    petugas TEXT DEFAULT '',
    status TEXT DEFAULT 'Disimpan', -- Disimpan | Dimusnahkan
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_food_samples DISABLE ROW LEVEL SECURITY;

-- 4. Catatan Pengelolaan Sampah / Limbah Dapur
CREATE TABLE IF NOT EXISTS mbg_waste_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    jenis_limbah TEXT DEFAULT 'Organik', -- Organik | Anorganik | Minyak Jelantah
    berat_kg NUMERIC DEFAULT 0,
    penanganan TEXT DEFAULT '',
    petugas TEXT DEFAULT '',
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_waste_logs DISABLE ROW LEVEL SECURITY;

-- 5. LPBP (Laporan Penerimaan Barang Pangan)
CREATE TABLE IF NOT EXISTS mbg_lpbp (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    po_id UUID REFERENCES mbg_purchase_orders(id) ON DELETE SET NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    nomor_lpbp TEXT NOT NULL,
    supplier TEXT DEFAULT '',
    items JSONB NOT NULL DEFAULT '[]',
    total_nilai NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'Diterima', -- Diterima | Ada Selisih
    penerima TEXT DEFAULT '',
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_lpbp DISABLE ROW LEVEL SECURITY;

-- ============================================
-- FASE 4: Manajemen Stok & Kartu Stok (Ledger)
-- ============================================

-- 1. Saldo Stok Bahan Baku & Barang Operasional
CREATE TABLE IF NOT EXISTS mbg_stock_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    item_type TEXT NOT NULL DEFAULT 'bahan_baku', -- bahan_baku | operasional
    item_code TEXT DEFAULT '',
    nama_barang TEXT NOT NULL,
    satuan TEXT DEFAULT 'kg',
    qty_saldo NUMERIC DEFAULT 0,
    harga_terakhir NUMERIC DEFAULT 0,
    min_stok NUMERIC DEFAULT 5
);
ALTER TABLE mbg_stock_balances DISABLE ROW LEVEL SECURITY;

-- 2. Buku Mutasi / Kartu Stok (Ledger)
CREATE TABLE IF NOT EXISTS mbg_stock_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    stock_id UUID REFERENCES mbg_stock_balances(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    tipe_mutasi TEXT NOT NULL, -- IN_RECEIVE | OUT_MENU | OUT_MANUAL | ADJUST_OPNAME
    qty_perubahan NUMERIC NOT NULL,
    saldo_sesudah NUMERIC NOT NULL,
    harga_satuan NUMERIC DEFAULT 0,
    referensi TEXT DEFAULT '',
    petugas TEXT DEFAULT '',
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_stock_ledger DISABLE ROW LEVEL SECURITY;

-- ============================================
-- FASE 5: Absensi Relawan & Pengiriman Ompreng
-- ============================================

-- 1. Absensi Harian Relawan & Staf
CREATE TABLE IF NOT EXISTS mbg_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    user_id UUID REFERENCES mbg_users(id) ON DELETE SET NULL,
    nama_relawan TEXT NOT NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    clock_in TEXT DEFAULT '',
    clock_out TEXT DEFAULT '',
    status TEXT DEFAULT 'Hadir', -- Hadir | Izin | Sakit | Alpha
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_attendance DISABLE ROW LEVEL SECURITY;

-- 2. Tracking Pengiriman Ompreng per Unit Sekolah / Posyandu
CREATE TABLE IF NOT EXISTS mbg_ompreng_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    kelompok_id UUID REFERENCES kelompok_penerima_manfaat(id) ON DELETE CASCADE,
    nama_unit TEXT NOT NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    jumlah_ompreng INTEGER DEFAULT 0,
    status TEXT DEFAULT 'Belum Dikirim', -- Belum Dikirim | Dikirim | Selesai | Kembali
    jam_kirim TEXT DEFAULT '',
    driver TEXT DEFAULT '',
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_ompreng_deliveries DISABLE ROW LEVEL SECURITY;

-- ============================================
-- FASE 6: Keuangan, BKU, Kuitansi, LPDH & Penggajian
-- ============================================

-- 1. Saldo Awal Keuangan per Akun / Pos
CREATE TABLE IF NOT EXISTS mbg_finance_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    akun TEXT NOT NULL, -- bank | petty_cash | bahan_baku | operasional | fasilitas
    saldo_awal NUMERIC DEFAULT 0,
    keterangan TEXT DEFAULT ''
);
ALTER TABLE mbg_finance_balances DISABLE ROW LEVEL SECURITY;

-- 2. Jurnal Transaksi BKU & Buku Pembantu
CREATE TABLE IF NOT EXISTS mbg_finance_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    nomor_bukti TEXT DEFAULT '',
    buku_pembantu TEXT DEFAULT 'bp_bahan', -- bp_bank | bp_petty | bp_bahan | bp_operasional | bp_fasilitas
    tipe TEXT NOT NULL DEFAULT 'KELUAR', -- MASUK | KELUAR
    uraian TEXT NOT NULL,
    penerima_dana TEXT DEFAULT '',
    nominal NUMERIC NOT NULL DEFAULT 0,
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_finance_transactions DISABLE ROW LEVEL SECURITY;

-- 3. Validasi LPDH (Laporan Pertanggungjawaban Dana Harian)
CREATE TABLE IF NOT EXISTS mbg_lpdh_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    total_bahan NUMERIC DEFAULT 0,
    total_operasional NUMERIC DEFAULT 0,
    total_relawan NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'Draft', -- Draft | Tervalidasi
    catatan TEXT DEFAULT ''
);
ALTER TABLE mbg_lpdh_days DISABLE ROW LEVEL SECURITY;

-- 4. Slip Penggajian / Insentif Relawan
CREATE TABLE IF NOT EXISTS mbg_payroll_slips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sppg_id UUID REFERENCES sppg_data(id) ON DELETE CASCADE,
    period_id UUID REFERENCES mbg_periods(id) ON DELETE SET NULL,
    user_id UUID REFERENCES mbg_users(id) ON DELETE SET NULL,
    nama_relawan TEXT NOT NULL,
    jabatan TEXT DEFAULT 'Relawan',
    hari_hadir INTEGER DEFAULT 0,
    tarif_harian NUMERIC DEFAULT 0,
    total_insentif NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'Draft' -- Draft | Dibayarkan
);
ALTER TABLE mbg_payroll_slips DISABLE ROW LEVEL SECURITY;

-- =========================================================================
-- FASE 8: SECURITY HARDENING — AKTIFKAN RLS DI SEMUA TABEL PUBLIC (DEFAULT DENY)
-- Jalankan blok ini di Supabase SQL Editor SETELAH mengisi env:
--   SUPABASE_SERVICE_ROLE_KEY (di .env.local dan Vercel Environment Variables)
-- Efek:
--   - Semua akses langsung dari browser/luar memakai anon key otomatis DITOLAK.
--   - Semua 52 API Route Next.js (yang sudah diproteksi login HMAC + RBAC)
--     tetap berjalan mulus menggunakan SUPABASE_SERVICE_ROLE_KEY di sisi server.
-- =========================================================================
DO $$
DECLARE
    tbl RECORD;
BEGIN
    FOR tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);
    END LOOP;
END $$;

-- =========================================================================
-- FASE 9: PENERIMA MANFAAT DINAMIS HARIAN (OPSIONAL — API JUGA PUNYA FALLBACK)
-- =========================================================================
CREATE TABLE IF NOT EXISTS mbg_beneficiary_daily_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tanggal DATE NOT NULL,
    kelompok_id UUID NOT NULL REFERENCES kelompok_penerima_manfaat(id) ON DELETE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note TEXT DEFAULT '',
    porsi_kecil INTEGER,
    porsi_besar INTEGER,
    guru INTEGER,
    balita INTEGER,
    bumil INTEGER,
    busui INTEGER,
    lainnya INTEGER,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tanggal, kelompok_id)
);
CREATE INDEX IF NOT EXISTS idx_kpm_daily_states_tanggal ON mbg_beneficiary_daily_states(tanggal);
ALTER TABLE mbg_beneficiary_daily_states ENABLE ROW LEVEL SECURITY;









