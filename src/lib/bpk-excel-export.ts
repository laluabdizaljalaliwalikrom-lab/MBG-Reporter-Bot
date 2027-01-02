"use client";

import * as XLSX from "xlsx";
import type { PeriodItem } from "@/context/PeriodContext";
import type { SppgData } from "@/types/sppg";
import {
  BPK_SALDO_ACCOUNTS,
  computeBpkSummary,
  extractTrxMeta,
  formatTanggalIndo,
  getBukuPembantuLabel,
  isExplicitMutasiKas,
  isMutasiKasTransaction,
  type BalanceRow,
  type PayrollRow,
  type TransactionRow,
} from "@/components/features/keuangan/finance-utils";

export interface DailyAnggaranRow {
  tanggal: string;
  paketKecil: number;
  paketBesar: number;
  totalPaket: number;
  rabBahan: number;
  aktualBahan: number;
  rabOps: number;
  aktualOps: number;
  rabFasilitas: number;
  aktualFasilitas: number;
}

export interface BpkExcelExportInput {
  activeSppg: SppgData | null;
  activePeriod: PeriodItem | null;
  balances: BalanceRow[];
  transactions: TransactionRow[];
  payroll: PayrollRow[];
  dailyAnggaran: DailyAnggaranRow[];
  paguBahan: number;
  paguOps: number;
  paguFasilitas: number;
  opsRatePerPorsi: number;
  fasilitasRatePerPorsi: number;
}

function autoWidth(rows: Array<Array<string | number>>, minW = 12, maxW = 48) {
  const colWidths: number[] = [];
  for (const r of rows) {
    r.forEach((cell, idx) => {
      const len = String(cell ?? "").length + 3;
      colWidths[idx] = Math.min(maxW, Math.max(colWidths[idx] || minW, len));
    });
  }
  return colWidths.map((wch) => ({ wch }));
}

function appendSheet(wb: XLSX.WorkBook, name: string, aoa: Array<Array<string | number>>) {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = autoWidth(aoa);
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
}

function buildLedgerRows(
  title: string,
  sppgName: string,
  periodLabel: string,
  startSaldo: number,
  rows: Array<{ tanggal: string; nomor_bukti: string; uraian: string; debet: number; kredit: number }>
) {
  let running = startSaldo;
  const aoa: Array<Array<string | number>> = [
    [title],
    ["Nama SPPG", sppgName],
    ["Periode", periodLabel],
    ["Saldo Awal", startSaldo],
    [],
    ["No", "Tanggal", "No. Bukti", "Uraian Transaksi", "Debet (Rp)", "Kredit (Rp)", "Saldo (Rp)"],
  ];
  let totD = 0;
  let totK = 0;
  rows.forEach((r, idx) => {
    running = running + r.debet - r.kredit;
    totD += r.debet;
    totK += r.kredit;
    aoa.push([idx + 1, r.tanggal, r.nomor_bukti || "-", r.uraian, r.debet, r.kredit, running]);
  });
  aoa.push(["", "", "", "JUMLAH / SALDO AKHIR", totD, totK, running]);
  return aoa;
}

/**
 * Generates an official 14-sheet BPK-structured Excel workbook (.xlsx)
 * matching Lapkeu_SPPG_sppgsikur2_15.xlsx (versi04@2025).
 */
export function exportBpkExcelWorkbook(input: BpkExcelExportInput) {
  const {
    activeSppg,
    activePeriod,
    balances,
    transactions,
    payroll,
    dailyAnggaran,
    paguBahan,
    paguOps,
    paguFasilitas,
    opsRatePerPorsi,
    fasilitasRatePerPorsi,
  } = input;

  const wb = XLSX.utils.book_new();
  const sppgName = activeSppg?.nama_sppg || "SPPG Badan Gizi Nasional";
  const sppgCode = activeSppg?.sppg_code || "-";
  const sppgAddress =
    [
      activeSppg?.address_street,
      activeSppg?.address_village,
      activeSppg?.address_district ? `Kec. ${activeSppg.address_district}` : "",
      activeSppg?.address_city,
      activeSppg?.address_province,
    ]
      .filter(Boolean)
      .join(", ") || "-";
  const periodLabel = activePeriod
    ? `${activePeriod.name} (${formatTanggalIndo(activePeriod.start_date)} s.d. ${formatTanggalIndo(activePeriod.end_date)})`
    : "Semua Periode";

  const summary = computeBpkSummary(balances, transactions);
  const sortedTrx = transactions.slice().sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  // 1. Setup
  appendSheet(wb, "Setup", [
    ["SETUP USER - APLIKASI PELAPORAN KEUANGAN SPPG (FORMAT BPK)"],
    [],
    ["ITEM", "URAIAN"],
    ["Nama SPPG", sppgName],
    ["ID SPPG", sppgCode],
    ["Alamat", sppgAddress],
    ["Nama Yayasan", activeSppg?.yayasan_name || "-"],
    ["Ketua / Perwakilan Yayasan", activeSppg?.yayasan_leader || "-"],
    ["Nama Kepala SPPG", activeSppg?.kepala_sppg || "-"],
    ["Staf Pengawas Keuangan / Akuntan", activeSppg?.akuntan || "-"],
    ["Nomor Rekening / VA", activeSppg?.bank_account_no || "-"],
    ["Periode Aktif", periodLabel],
    ["Tanggal Mulai Periode", activePeriod?.start_date?.slice(0, 10) || "-"],
    ["Tanggal Akhir Periode", activePeriod?.end_date?.slice(0, 10) || "-"],
  ]);

  // 2. Saldo Buku
  const saldoRows: Array<Array<string | number>> = [
    ["SALDO AWAL BUKU (BPK)"],
    ["Nama SPPG", sppgName],
    ["Periode", periodLabel],
    [],
    ["KODE", "NAMA AKUN", "SALDO AWAL (Rp)", "SALDO AKHIR (Rp)", "CEK SALDO"],
    ["1000", "BUKU KAS UMUM (BKU)", summary.saldoAwalBku, summary.saldoAkhirBku, summary.isKasBalanced ? "SEIMBANG" : "PERIKSA"],
    ["1101", "Petty Cash / Cash in Hand", summary.saldoAwalPetty, summary.saldoAkhirPetty, ""],
    ["1102", "Kas di Bank", summary.saldoAwalBank, summary.saldoAkhirBank, ""],
    ["2110", "Dana Bantuan Pemerintah", summary.saldoAwalBanper, summary.saldoAkhirBanper, summary.isBanperBalanced ? "SEIMBANG (= BKU)" : "SELISIH"],
  ];
  for (const acc of BPK_SALDO_ACCOUNTS.filter((a) => a.group === "pajak")) {
    const val = Number(balances.find((b) => b.akun === acc.akun)?.saldo_awal || 0);
    saldoRows.push([acc.kode, acc.nama, val, val, ""]);
  }
  saldoRows.push(["2120", "Biaya Bahan Baku", 0, summary.totalBahanBaku, ""]);
  saldoRows.push(["2130", "Biaya Operasional", 0, summary.totalOperasional, ""]);
  saldoRows.push(["2140", "Biaya Insentif Fasilitas", 0, summary.totalFasilitas, ""]);
  appendSheet(wb, "Saldo Buku", saldoRows);

  // 3. Anggaran (3 Pos Harian)
  const angRows: Array<Array<string | number>> = [
    ["ANGGARAN 3 POS HARIAN (BAHAN MAKANAN, OPERASIONAL, INSENTIF FASILITAS)"],
    ["Periode", periodLabel, "Tarif Ops/Paket", opsRatePerPorsi, "Tarif Fasilitas/Paket", fasilitasRatePerPorsi],
    [],
    [
      "Hari/Tanggal",
      "Paket Kecil (Rp8.000)",
      "Paket Besar (Rp10.000)",
      "Total Paket",
      "RAB Bahan Baku",
      "Aktual Bahan Baku",
      "Selisih Bahan",
      "RAB Operasional",
      "Aktual Operasional",
      "Selisih Ops",
      "RAB Fasilitas",
      "Aktual Fasilitas",
      "Selisih Fasilitas",
    ],
  ];
  for (const d of dailyAnggaran) {
    angRows.push([
      d.tanggal,
      d.paketKecil,
      d.paketBesar,
      d.totalPaket,
      d.rabBahan,
      d.aktualBahan,
      d.rabBahan - d.aktualBahan,
      d.rabOps,
      d.aktualOps,
      d.rabOps - d.aktualOps,
      d.rabFasilitas,
      d.aktualFasilitas,
      d.rabFasilitas - d.aktualFasilitas,
    ]);
  }
  angRows.push([
    "TOTAL PERIODE",
    dailyAnggaran.reduce((s, d) => s + d.paketKecil, 0),
    dailyAnggaran.reduce((s, d) => s + d.paketBesar, 0),
    dailyAnggaran.reduce((s, d) => s + d.totalPaket, 0),
    paguBahan,
    summary.totalBahanBaku,
    paguBahan - summary.totalBahanBaku,
    paguOps,
    summary.totalOperasional,
    paguOps - summary.totalOperasional,
    paguFasilitas,
    summary.totalFasilitas,
    paguFasilitas - summary.totalFasilitas,
  ]);
  appendSheet(wb, "Anggaran", angRows);

  // 4. Transaksi
  const trxAoa: Array<Array<string | number>> = [
    ["INPUT DATA TRANSAKSI"],
    ["Periode", periodLabel],
    [],
    ["No", "Tanggal", "Nomor Bukti", "Uraian Transaksi", "Debet (D)", "Kredit (K)", "Jenis Buku Pembantu", "Akun Kas", "Penerima Dana"],
  ];
  sortedTrx.forEach((t, idx) => {
    const { kasAkun } = extractTrxMeta(t);
    trxAoa.push([
      idx + 1,
      t.tanggal,
      t.nomor_bukti || "-",
      t.uraian,
      t.tipe === "MASUK" ? Number(t.nominal || 0) : 0,
      t.tipe === "KELUAR" ? Number(t.nominal || 0) : 0,
      getBukuPembantuLabel(t.buku_pembantu),
      kasAkun === "bp_bank" ? "Kas di Bank" : "Petty Cash/Cash in Hand",
      t.penerima_dana || "-",
    ]);
  });
  appendSheet(wb, "Transaksi", trxAoa);

  // 5. BKU (excluding internal mutasi_kas net 0)
  const bkuItems = sortedTrx
    .filter((t) => !isMutasiKasTransaction(t))
    .map((t) => ({
      tanggal: t.tanggal,
      nomor_bukti: t.nomor_bukti,
      uraian: t.uraian,
      debet: t.tipe === "MASUK" ? Number(t.nominal || 0) : 0,
      kredit: t.tipe === "KELUAR" ? Number(t.nominal || 0) : 0,
    }));
  appendSheet(wb, "BKU", buildLedgerRows("BUKU KAS UMUM (BKU)", sppgName, periodLabel, summary.saldoAwalBku, bkuItems));

  // 6. BP Bank
  const bankItems: Array<{ tanggal: string; nomor_bukti: string; uraian: string; debet: number; kredit: number }> = [];
  const pettyItems: Array<{ tanggal: string; nomor_bukti: string; uraian: string; debet: number; kredit: number }> = [];
  for (const t of sortedTrx) {
    const { kasAkun } = extractTrxMeta(t);
    const nom = Number(t.nominal || 0);
    if (isExplicitMutasiKas(t)) {
      if ((t.tipe === "KELUAR" && kasAkun === "bp_bank") || (t.tipe === "MASUK" && kasAkun === "bp_petty")) {
        bankItems.push({ tanggal: t.tanggal, nomor_bukti: t.nomor_bukti, uraian: `${t.uraian} (Mutasi ke Petty Cash)`, debet: 0, kredit: nom });
        pettyItems.push({ tanggal: t.tanggal, nomor_bukti: t.nomor_bukti, uraian: `${t.uraian} (Mutasi dari Bank)`, debet: nom, kredit: 0 });
      } else {
        pettyItems.push({ tanggal: t.tanggal, nomor_bukti: t.nomor_bukti, uraian: `${t.uraian} (Setor ke Bank)`, debet: 0, kredit: nom });
        bankItems.push({ tanggal: t.tanggal, nomor_bukti: t.nomor_bukti, uraian: `${t.uraian} (Setor dari Petty Cash)`, debet: nom, kredit: 0 });
      }
    } else if (kasAkun === "bp_bank") {
      bankItems.push({ tanggal: t.tanggal, nomor_bukti: t.nomor_bukti, uraian: t.uraian, debet: t.tipe === "MASUK" ? nom : 0, kredit: t.tipe === "KELUAR" ? nom : 0 });
    } else {
      pettyItems.push({ tanggal: t.tanggal, nomor_bukti: t.nomor_bukti, uraian: t.uraian, debet: t.tipe === "MASUK" ? nom : 0, kredit: t.tipe === "KELUAR" ? nom : 0 });
    }
  }
  appendSheet(wb, "BP Bank", buildLedgerRows("BUKU PEMBANTU KAS DI BANK", sppgName, periodLabel, summary.saldoAwalBank, bankItems));
  appendSheet(wb, "BP Petty Cash", buildLedgerRows("BUKU PEMBANTU PETTY CASH", sppgName, periodLabel, summary.saldoAwalPetty, pettyItems));

  // 7-9. BP Bahan Baku, Operasional, Fasilitas
  for (const bp of [
    { id: "bp_bahan", sheet: "BP Bahan Baku", title: "BUKU PEMBANTU DANA BAHAN BAKU/PANGAN" },
    { id: "bp_operasional", sheet: "BP Operasional", title: "BUKU PEMBANTU DANA OPERASIONAL" },
    { id: "bp_fasilitas", sheet: "BP Fasilitas", title: "BUKU PEMBANTU DANA INSENTIF FASILITAS" },
  ]) {
    const items = sortedTrx
      .filter((t) => t.buku_pembantu === bp.id)
      .map((t) => ({
        tanggal: t.tanggal,
        nomor_bukti: t.nomor_bukti,
        uraian: t.uraian,
        debet: t.tipe === "MASUK" ? Number(t.nominal || 0) : 0,
        kredit: t.tipe === "KELUAR" ? Number(t.nominal || 0) : 0,
      }));
    appendSheet(wb, bp.sheet, buildLedgerRows(bp.title, sppgName, periodLabel, 0, items));
  }

  // 10. LPA (Laporan Penggunaan Dana Dua Pekanan)
  const danaPemasukan = summary.saldoAwalBku + summary.totalPenerimaan;
  appendSheet(wb, "LPA", [
    ["LAPORAN PENGGUNAAN DANA DUA PEKANAN (LPA)"],
    ["SPPG", sppgName],
    ["ID SPPG", sppgCode],
    ["Yayasan", activeSppg?.yayasan_name || "-"],
    ["Periode", periodLabel],
    ["Nomor Rekening / VA", activeSppg?.bank_account_no || "-"],
    [],
    ["I. RINCIAN KEUANGAN", "JUMLAH (Rp)", "KETERANGAN"],
    ["Dana Pemasukan (Saldo Lalu + Dana Diterima)", danaPemasukan, `Saldo Awal ${summary.saldoAwalBku.toLocaleString("id-ID")} + Penerimaan ${summary.totalPenerimaan.toLocaleString("id-ID")}`],
    ["Realisasi Bahan Baku", summary.totalBahanBaku, "Pengadaan bahan baku utama program MBG"],
    ["Realisasi Operasional", summary.totalOperasional, "Transportasi, ATK, bahan bakar, gaji relawan, insentif"],
    ["Realisasi Insentif Fasilitas", summary.totalFasilitas, "Sewa bangunan, fasilitas dapur, dan lainnya"],
    ["Total Belanja", summary.totalPengeluaran, ""],
    ["Sisa Anggaran", summary.saldoAkhirBku, "Dialihkan untuk mendukung kegiatan periode berikutnya"],
  ]);

  // 11. SPTJ
  appendSheet(wb, "SPTJ", [
    ["SURAT PERNYATAAN TANGGUNG JAWAB (SPTJ)"],
    ["Yayasan", activeSppg?.yayasan_name || "-"],
    ["SPPG", sppgName],
    ["Periode", periodLabel],
    [],
    ["URAIAN", "JUMLAH (Rp)"],
    ["1. Jumlah Penerimaan (Saldo Awal + Bantuan Pemerintah)", danaPemasukan],
    ["2. Jumlah Pengeluaran", summary.totalPengeluaran],
    ["3. Sisa Dana", summary.saldoAkhirBku],
    [],
    ["Penanggung Jawab (Perwakilan Yayasan)", activeSppg?.yayasan_leader || "-"],
    ["Kepala SPPG", activeSppg?.kepala_sppg || "-"],
  ]);

  // 12. BAPSD
  appendSheet(wb, "BAPSD", [
    ["BERITA ACARA PENGALIHAN SISA DANA (BAPSD)"],
    ["SPPG", sppgName],
    ["Periode", periodLabel],
    [],
    ["Sisa Dana Dialihkan ke Periode Berikutnya (Rp)", summary.saldoAkhirBku],
    ["Kas di Bank (Rp)", summary.saldoAkhirBank],
    ["Petty Cash / Tunai (Rp)", summary.saldoAkhirPetty],
    [],
    ["Pihak Pertama (Ketua/Perwakilan Yayasan)", activeSppg?.yayasan_leader || "-"],
    ["Pihak Kedua (Staf Pengawas Keuangan)", activeSppg?.akuntan || "-"],
    ["Mengetahui (Kepala SPPG)", activeSppg?.kepala_sppg || "-"],
  ]);

  // 13. Catatan Pengeluaran Harian
  const dailyOutMap = new Map<string, number>();
  for (const t of sortedTrx) {
    if (t.tipe === "KELUAR" && t.buku_pembantu !== "mutasi_kas") {
      dailyOutMap.set(t.tanggal, (dailyOutMap.get(t.tanggal) || 0) + Number(t.nominal || 0));
    }
  }
  const catRows: Array<Array<string | number>> = [
    ["CATATAN PENGELUARAN HARIAN"],
    ["SPPG", sppgName],
    ["Periode", periodLabel],
    [],
    ["Sisa dana yang lalu", summary.saldoAwalBku],
    ["Dana yang diterima saat ini", summary.totalPenerimaan],
    ["Jumlah dana tersedia", danaPemasukan],
    ["Biaya bahan baku", summary.totalBahanBaku],
    ["Biaya operasional", summary.totalOperasional],
    ["Biaya insentif fasilitas", summary.totalFasilitas],
    ["Total pengeluaran", summary.totalPengeluaran],
    ["Sisa dana saat ini", summary.saldoAkhirBku],
    [],
    ["Tanggal", "Uraian Transaksi", "Jumlah (Rp)"],
  ];
  for (const [tgl, jml] of Array.from(dailyOutMap.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    catRows.push([tgl, "Pengeluaran harian", jml]);
  }
  appendSheet(wb, "Catatan", catRows);

  // 14. DafNom
  const dafRows: Array<Array<string | number>> = [
    ["DAFTAR NOMINATIF PEMBAYARAN INSENTIF RELAWAN"],
    ["SPPG", sppgName],
    ["Periode", periodLabel],
    [],
    ["No", "Jenis Pekerjaan", "Nama Relawan", "Hari Hadir", "Tarif Harian (Rp)", "Total Honorarium (Rp)", "Status"],
  ];
  let totalUpah = 0;
  payroll.forEach((p, idx) => {
    const upah = Number(p.total_insentif || p.hari_hadir * p.tarif_harian || 0);
    totalUpah += upah;
    dafRows.push([idx + 1, p.jabatan, p.nama_relawan, p.hari_hadir, p.tarif_harian, upah, p.status]);
  });
  dafRows.push(["", "", "TOTAL INSENTIF RELAWAN", "", "", totalUpah, ""]);
  appendSheet(wb, "DafNom", dafRows);

  const safePeriod = (activePeriod?.name || "Periode").replace(/[^a-zA-Z0-9_-]+/g, "_");
  XLSX.writeFile(wb, `Lapkeu_SPPG_BPK_${safePeriod}.xlsx`);
}
