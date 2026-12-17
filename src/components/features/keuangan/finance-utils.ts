export interface BalanceRow {
  id: string;
  akun: string;
  saldo_awal: number;
  keterangan: string;
}

export interface TransactionRow {
  id: string;
  tanggal: string;
  nomor_bukti: string;
  buku_pembantu: string;
  tipe: "MASUK" | "KELUAR";
  uraian: string;
  penerima_dana: string;
  nominal: number;
  catatan?: string;
}

export interface LpdhRow {
  id: string;
  tanggal: string;
  total_bahan: number;
  total_operasional: number;
  total_relawan: number;
  status: string;
  catatan: string;
}

export interface PayrollRow {
  id: string;
  nama_relawan: string;
  jabatan: string;
  hari_hadir: number;
  tarif_harian: number;
  total_insentif: number;
  status: string;
}

export interface PoSummaryRow {
  id: string;
  nomor_po: string;
  tanggal_po: string;
  kepada: string;
  total: number;
  status: string;
  id_sppg?: string;
}

export const BUKU_PEMBANTU_TABS = [
  { id: "bku", label: "BKU" },
  { id: "bp_bank", label: "Bank" },
  { id: "bp_petty", label: "Petty Cash" },
  { id: "bp_bahan", label: "Bahan Baku" },
  { id: "bp_operasional", label: "Operasional" },
  { id: "bp_fasilitas", label: "Fasilitas" },
] as const;

export function formatRupiah(val: number): string {
  return `Rp ${Math.round(val || 0).toLocaleString("id-ID")}`;
}

export function formatKabupaten(raw?: string | null): string {
  const s = (raw || "").trim().toUpperCase();
  if (!s) return "";
  const commaMatch = s.match(/^(.+?),\s*(KABUPATEN|KAB\.?|KOTA)$/i);
  if (commaMatch) {
    const city = commaMatch[1].trim();
    const type = commaMatch[2].toUpperCase().startsWith("KOTA") ? "KOTA" : "KABUPATEN";
    return `${type} ${city}`;
  }
  if (/^(KABUPATEN|KAB\.|KOTA)\s+/i.test(s)) {
    return s.replace(/^KAB\.?\s+/i, "KABUPATEN ");
  }
  return `KABUPATEN ${s}`;
}

const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function formatTanggalIndo(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const p = dateStr.split("T")[0].split("-");
  if (p.length === 3) {
    const m = parseInt(p[1], 10) - 1;
    const d = parseInt(p[2], 10);
    if (m >= 0 && m < 12 && !isNaN(d)) return `${d} ${MONTHS_ID[m]} ${p[0]}`;
  }
  return dateStr;
}

const SATUAN = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];

function terbilangCore(n: number): string {
  if (n < 12) return SATUAN[n] || "";
  if (n < 20) return `${terbilangCore(n - 10)} Belas`;
  if (n < 100) return `${terbilangCore(Math.floor(n / 10))} Puluh ${terbilangCore(n % 10)}`.trim();
  if (n < 200) return `Seratus ${terbilangCore(n - 100)}`.trim();
  if (n < 1000) return `${terbilangCore(Math.floor(n / 100))} Ratus ${terbilangCore(n % 100)}`.trim();
  if (n < 2000) return `Seribu ${terbilangCore(n - 1000)}`.trim();
  if (n < 1000000) return `${terbilangCore(Math.floor(n / 1000))} Ribu ${terbilangCore(n % 1000)}`.trim();
  if (n < 1000000000) return `${terbilangCore(Math.floor(n / 1000000))} Juta ${terbilangCore(n % 1000000)}`.trim();
  if (n < 1000000000000) return `${terbilangCore(Math.floor(n / 1000000000))} Miliar ${terbilangCore(n % 1000000000)}`.trim();
  return "";
}

export function terbilangRupiah(nominal: number): string {
  const clean = Math.floor(Math.abs(Number(nominal) || 0));
  if (clean === 0) return "Nol Rupiah";
  return `${terbilangCore(clean).replace(/\s+/g, " ").trim()} Rupiah`;
}
