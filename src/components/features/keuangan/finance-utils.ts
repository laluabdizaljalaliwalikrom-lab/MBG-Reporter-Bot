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
  /** Derived client-side from catatan metadata or explicit field */
  kas_akun?: "bp_bank" | "bp_petty";
  po_id?: string;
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
  jenis?: string;
  period_id?: string;
}

export const BUKU_PEMBANTU_TABS = [
  { id: "bku", label: "BKU", fullTitle: "BUKU KAS UMUM (BKU)" },
  { id: "bp_bank", label: "BP Bank", fullTitle: "BUKU PEMBANTU KAS DI BANK" },
  { id: "bp_petty", label: "BP Petty Cash", fullTitle: "BUKU PEMBANTU PETTY CASH" },
  { id: "bp_bahan", label: "BP Bahan Baku", fullTitle: "BUKU PEMBANTU DANA BAHAN BAKU/PANGAN" },
  { id: "bp_operasional", label: "BP Operasional", fullTitle: "BUKU PEMBANTU DANA OPERASIONAL" },
  { id: "bp_fasilitas", label: "BP Fasilitas", fullTitle: "BUKU PEMBANTU DANA INSENTIF FASILITAS" },
  { id: "bp_pajak", label: "BP Pajak", fullTitle: "BUKU PEMBANTU PAJAK (PPN/PPh)" },
] as const;

export const BPK_JENIS_BUKU_OPTIONS = [
  { id: "bp_bahan", kode: "2120", label: "Biaya Bahan Baku" },
  { id: "bp_operasional", kode: "2130", label: "Biaya Operasional" },
  { id: "bp_fasilitas", kode: "2140", label: "Biaya Insentif Fasilitas" },
  { id: "banper", kode: "2110", label: "Dana Bantuan Pemerintah" },
  { id: "bp_pajak", kode: "2150", label: "Pungutan/Setoran Pajak (PPN/PPh)" },
  { id: "bp_lainnya", kode: "2122", label: "Biaya Lainnya" },
  { id: "mutasi_kas", kode: "1100", label: "Mutasi Kas (Bank ↔ Petty Cash)" },
] as const;

export const BPK_KAS_AKUN_OPTIONS = [
  { id: "bp_bank", kode: "1102", label: "Kas di Bank" },
  { id: "bp_petty", kode: "1101", label: "Petty Cash / Cash in Hand" },
] as const;

export const BPK_SALDO_ACCOUNTS = [
  { kode: "1000", akun: "bku", nama: "BUKU KAS UMUM (BKU)", editable: false, group: "kas" },
  { kode: "1101", akun: "petty", nama: "Petty Cash / Cash in Hand", editable: true, group: "kas" },
  { kode: "1102", akun: "bank", nama: "Kas di Bank", editable: true, group: "kas" },
  { kode: "2110", akun: "banper", nama: "Dana Bantuan Pemerintah", editable: true, group: "dana" },
  { kode: "2120", akun: "pajak_ppn", nama: "Pungutan/Setoran PPN", editable: true, group: "pajak" },
  { kode: "2130", akun: "pajak_pph21", nama: "Pungutan/Setoran PPh 21", editable: true, group: "pajak" },
  { kode: "2140", akun: "pajak_pph22", nama: "Pungutan/Setoran PPh 22", editable: true, group: "pajak" },
  { kode: "2150", akun: "pajak_pph23", nama: "Pungutan/Setoran PPh 23", editable: true, group: "pajak" },
  { kode: "2160", akun: "pajak_pph42", nama: "Pungutan/Setoran PPh Pasal 4(2)", editable: true, group: "pajak" },
] as const;

// ---------------------------------------------------------------------------
// DUAL-DIMENSION TRANSACTION METADATA (Zero-migration safe encoding in catatan)
// ---------------------------------------------------------------------------
const META_REGEX = /\s*\[KAS:(bp_bank|bp_petty)\](?:\[PO:([^\]]+)\])?\s*$/;

export function extractTrxMeta(trx: Pick<TransactionRow, "buku_pembantu" | "catatan" | "kas_akun" | "po_id">): {
  kasAkun: "bp_bank" | "bp_petty";
  poId: string;
  cleanCatatan: string;
} {
  const raw = trx.catatan || "";
  const match = raw.match(META_REGEX);
  const kasAkun: "bp_bank" | "bp_petty" =
    trx.kas_akun ||
    (match?.[1] as "bp_bank" | "bp_petty" | undefined) ||
    (trx.buku_pembantu === "bp_petty" ? "bp_petty" : "bp_bank");
  const poId = trx.po_id || match?.[2] || "";
  const cleanCatatan = raw.replace(META_REGEX, "").trim();
  return { kasAkun, poId, cleanCatatan };
}

export function encodeTrxCatatan(cleanCatatan: string, kasAkun: "bp_bank" | "bp_petty", poId?: string): string {
  const base = (cleanCatatan || "").replace(META_REGEX, "").trim();
  const tag = `[KAS:${kasAkun}]${poId ? `[PO:${poId}]` : ""}`;
  return base ? `${base} ${tag}` : tag;
}

const INTERNAL_TRANSFER_REGEX =
  /\b(mutasi\s*kas|tarik\s*tunai|setor\s*tunai|pindah\s*kas|pindah\s*buku|perpindahan\s*(saldo|kas|dana)|transfer\s*kas|bank\s*(ke|->|→)\s*petty|petty\s*(ke|->|→)\s*bank|isi\s*petty|pat+y\s*cash)\b/i;

/**
 * Returns true if a transaction was explicitly recorded with buku_pembantu = "mutasi_kas"
 * (1-row auto-paired transfer created by TransactionModal).
 */
export function isExplicitMutasiKas(
  trx: Pick<TransactionRow, "buku_pembantu">
): boolean {
  return trx.buku_pembantu === "mutasi_kas";
}

/**
 * Returns true if a transaction represents an internal cash transfer between
 * Kas di Bank (1102) and Petty Cash (1101) — either explicit `mutasi_kas` (1-row)
 * or a legacy Dapur Online transfer row matched by uraian (2-row paired entries).
 */
export function isMutasiKasTransaction(
  trx: Pick<TransactionRow, "buku_pembantu" | "uraian" | "tipe">
): boolean {
  if (trx.buku_pembantu === "mutasi_kas") return true;
  const uraian = String(trx.uraian || "");
  if (INTERNAL_TRANSFER_REGEX.test(uraian)) return true;
  return false;
}

export function getBukuPembantuLabel(id: string): string {
  const found = BPK_JENIS_BUKU_OPTIONS.find((o) => o.id === id);
  if (found) return found.label;
  if (id === "bp_bank") return "Kas di Bank";
  if (id === "bp_petty") return "Petty Cash";
  return id;
}

export function filterTransactionsByPeriod(
  transactions: TransactionRow[],
  startDate?: string | null,
  endDate?: string | null
): TransactionRow[] {
  if (!startDate || !endDate) return transactions;
  const s = startDate.slice(0, 10);
  const e = endDate.slice(0, 10);
  return transactions.filter((t) => {
    const d = (t.tanggal || "").slice(0, 10);
    return d >= s && d <= e;
  });
}

export interface BpkSummary {
  saldoAwalPetty: number;
  saldoAwalBank: number;
  saldoAwalBku: number;
  saldoAwalBanper: number;
  isKasBalanced: boolean;
  isBanperBalanced: boolean;
  totalPenerimaan: number;
  totalBahanBaku: number;
  totalOperasional: number;
  totalFasilitas: number;
  totalPajak: number;
  totalLainnya: number;
  totalPengeluaran: number;
  saldoAkhirBku: number;
  saldoAkhirBank: number;
  saldoAkhirPetty: number;
  saldoAkhirBanper: number;
}

/**
 * Computes exact BPK Master Excel balances:
 * - Saldo Awal BKU = Petty Cash + Kas di Bank (no double-counting!)
 * - Mutasi Kas (Bank <-> Petty Cash) shifts cash between Bank & Petty without changing BKU total.
 * - Realisasi 3 Pos: Bahan Baku, Operasional, Insentif Fasilitas.
 */
export function computeBpkSummary(
  balances: BalanceRow[],
  transactions: TransactionRow[],
  saldoOverrides: Record<string, number> = {}
): BpkSummary {
  const getBal = (akun: string) => {
    if (saldoOverrides[akun] !== undefined) return Number(saldoOverrides[akun]) || 0;
    return Number(balances.find((b) => b.akun === akun)?.saldo_awal || 0);
  };

  const saldoAwalPetty = getBal("petty");
  const saldoAwalBank = getBal("bank");
  // BPK Rule (Saldo Buku R26): Saldo BKU = Petty Cash + Kas di Bank
  const saldoAwalBku = saldoAwalPetty + saldoAwalBank;
  const saldoAwalBanper = getBal("banper");

  const storedBku = balances.find((b) => b.akun === "bku");
  const isKasBalanced = !storedBku || Number(storedBku.saldo_awal || 0) === saldoAwalBku || saldoOverrides.petty !== undefined || saldoOverrides.bank !== undefined;
  const isBanperBalanced = saldoAwalBku === saldoAwalBanper;

  let totalPenerimaan = 0;
  let totalBahanBaku = 0;
  let totalOperasional = 0;
  let totalFasilitas = 0;
  let totalPajak = 0;
  let totalLainnya = 0;

  let bankDelta = 0;
  let pettyDelta = 0;

  for (const t of transactions) {
    const nom = Number(t.nominal || 0);
    if (nom <= 0) continue;
    const { kasAkun } = extractTrxMeta(t);

    if (isExplicitMutasiKas(t)) {
      // Explicit 1-row internal transfer: KELUAR from kasAkun goes MASUK to the other kasAkun (BKU net = 0)
      if (t.tipe === "KELUAR") {
        if (kasAkun === "bp_bank") {
          bankDelta -= nom;
          pettyDelta += nom;
        } else {
          pettyDelta -= nom;
          bankDelta += nom;
        }
      } else {
        if (kasAkun === "bp_bank") {
          bankDelta += nom;
          pettyDelta -= nom;
        } else {
          pettyDelta += nom;
          bankDelta -= nom;
        }
      }
      continue;
    }

    if (isMutasiKasTransaction(t)) {
      // Legacy 2-row transfer (e.g. Dapur Online "Paty Cash" KELUAR Bank + "Paty cash" MASUK Petty):
      // Only update ITS OWN kasAkun so the pair is NOT double-counted, and exclude from Pemasukan/Pengeluaran.
      if (t.tipe === "MASUK") {
        if (kasAkun === "bp_bank") bankDelta += nom;
        else pettyDelta += nom;
      } else {
        if (kasAkun === "bp_bank") bankDelta -= nom;
        else pettyDelta -= nom;
      }
      continue;
    }

    if (t.tipe === "MASUK") {
      totalPenerimaan += nom;
      if (kasAkun === "bp_bank") bankDelta += nom;
      else pettyDelta += nom;
    } else {
      if (kasAkun === "bp_bank") bankDelta -= nom;
      else pettyDelta -= nom;

      if (t.buku_pembantu === "bp_bahan") totalBahanBaku += nom;
      else if (t.buku_pembantu === "bp_operasional") totalOperasional += nom;
      else if (t.buku_pembantu === "bp_fasilitas") totalFasilitas += nom;
      else if (t.buku_pembantu === "bp_pajak") totalPajak += nom;
      else totalLainnya += nom;
    }
  }

  const totalPengeluaran =
    totalBahanBaku + totalOperasional + totalFasilitas + totalPajak + totalLainnya;
  const saldoAkhirBku = saldoAwalBku + totalPenerimaan - totalPengeluaran;
  const saldoAkhirBank = saldoAwalBank + bankDelta;
  const saldoAkhirPetty = saldoAwalPetty + pettyDelta;
  const saldoAkhirBanper = saldoAwalBanper + totalPenerimaan - totalPengeluaran;

  return {
    saldoAwalPetty,
    saldoAwalBank,
    saldoAwalBku,
    saldoAwalBanper,
    isKasBalanced,
    isBanperBalanced,
    totalPenerimaan,
    totalBahanBaku,
    totalOperasional,
    totalFasilitas,
    totalPajak,
    totalLainnya,
    totalPengeluaran,
    saldoAkhirBku,
    saldoAkhirBank,
    saldoAkhirPetty,
    saldoAkhirBanper,
  };
}

export interface PeriodRangeLike {
  id: string;
  start_date: string;
  end_date: string;
}

export interface PeriodBalanceMapEntry {
  bku?: number;
  petty?: number;
  bank?: number;
  banper?: number;
}

function mergeBalanceOverrides(
  baseBalances: BalanceRow[],
  overrideMap: Record<string, number>,
  note: string
): BalanceRow[] {
  const merged = baseBalances.map((b) =>
    b.akun in overrideMap ? { ...b, saldo_awal: overrideMap[b.akun] } : b
  );
  const existingAkuns = new Set(merged.map((b) => b.akun));
  for (const [akun, val] of Object.entries(overrideMap)) {
    if (!existingAkuns.has(akun)) {
      merged.push({ id: `pb-${akun}`, akun, saldo_awal: val, keterangan: note });
    }
  }
  return merged;
}

/**
 * Resolves the effective opening balance for `targetPeriod`:
 * 1. If `periodBalances` has an explicit saved entry for `start_date|end_date`, use it.
 * 2. Otherwise, automatically carry forward (roll over) the exact ending balances
 *    (Saldo Akhir BKU, Petty Cash, Kas di Bank, Banper) from the immediately preceding
 *    period so newly created periods stay 100% in sync with the prior period's closing balance.
 */
export function resolveEffectivePeriodBalances(
  targetPeriod: PeriodRangeLike | null | undefined,
  allPeriods: PeriodRangeLike[],
  baseBalances: BalanceRow[],
  periodBalances: Record<string, PeriodBalanceMapEntry>,
  allTransactions: TransactionRow[]
): BalanceRow[] {
  if (!targetPeriod?.start_date || !targetPeriod?.end_date) {
    return baseBalances;
  }

  const visited = new Set<string>();

  const resolveFor = (period: PeriodRangeLike): BalanceRow[] => {
    const start = period.start_date.slice(0, 10);
    const end = period.end_date.slice(0, 10);
    const key = `${start}|${end}`;

    if (periodBalances[key]) {
      const pb = periodBalances[key];
      return mergeBalanceOverrides(
        baseBalances,
        {
          bku: Number(pb.bku ?? 0),
          petty: Number(pb.petty ?? 0),
          bank: Number(pb.bank ?? 0),
          banper: Number(pb.banper ?? 0),
        },
        "Saldo Awal Periode"
      );
    }

    if (visited.has(key)) return baseBalances;
    visited.add(key);

    // Find immediately preceding period (latest start_date strictly before this period)
    const prevCandidates = allPeriods
      .filter((p) => p.start_date && p.end_date && p.start_date.slice(0, 10) < start)
      .sort((a, b) => a.start_date.slice(0, 10).localeCompare(b.start_date.slice(0, 10)));

    const prevPeriod = prevCandidates[prevCandidates.length - 1];
    if (!prevPeriod) {
      return baseBalances;
    }

    const prevOpening = resolveFor(prevPeriod);
    const prevTrx = filterTransactionsByPeriod(
      allTransactions,
      prevPeriod.start_date,
      prevPeriod.end_date
    );
    const prevSummary = computeBpkSummary(prevOpening, prevTrx);

    return mergeBalanceOverrides(
      baseBalances,
      {
        bku: prevSummary.saldoAkhirBku,
        petty: prevSummary.saldoAkhirPetty,
        bank: prevSummary.saldoAkhirBank,
        banper: prevSummary.saldoAkhirBku,
      },
      "Carry-forward Saldo Akhir Periode Sebelumnya"
    );
  };

  return resolveFor(targetPeriod);
}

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
