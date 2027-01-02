"use client";

import React, { useMemo, useState } from "react";
import { FileSpreadsheet, Printer, Save } from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import type { PeriodItem } from "@/context/PeriodContext";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";
import {
  computeBpkSummary,
  encodeTrxCatatan,
  formatKabupaten,
  formatRupiah,
  formatTanggalIndo,
  type BalanceRow,
  type PayrollRow,
  type TransactionRow,
} from "./finance-utils";
import { exportBpkExcelWorkbook, type DailyAnggaranRow } from "@/lib/bpk-excel-export";

interface KeuanganLaporanSubTabProps {
  mode: "laporan" | "triwulan";
  activeSppg: SppgData | null;
  activePeriod: PeriodItem | null;
  periods: PeriodItem[];
  balances: BalanceRow[];
  transactions: TransactionRow[];
  payroll: PayrollRow[];
  paguBahan: number;
  paguOps: number;
  paguFasilitas: number;
  realisasiBahan: number;
  realisasiOps: number;
  realisasiFasilitas: number;
  dailyAnggaran?: DailyAnggaranRow[];
  opsRatePerPorsi?: number;
  fasilitasRatePerPorsi?: number;
  controlledDoc?: "lp_anggaran" | "sp_tanggungjawab" | "bap_sisadana" | "catatan_harian" | "dafnom" | "excel";
  onRefresh?: () => void;
  showToast: ToastCallback;
}

export default function KeuanganLaporanSubTab({
  mode,
  activeSppg,
  activePeriod,
  periods,
  balances,
  transactions,
  payroll,
  paguBahan,
  paguOps,
  paguFasilitas,
  realisasiBahan,
  realisasiOps,
  realisasiFasilitas,
  dailyAnggaran = [],
  opsRatePerPorsi = 3000,
  fasilitasRatePerPorsi = 2000,
  controlledDoc,
  onRefresh,
  showToast,
}: KeuanganLaporanSubTabProps) {
  const [internalSubLaporan, setInternalSubLaporan] = useState<
    "lp_anggaran" | "sp_tanggungjawab" | "bap_sisadana" | "catatan_harian" | "dafnom" | "excel"
  >("lp_anggaran");
  const subLaporan = controlledDoc ?? internalSubLaporan;
  const setSubLaporan = setInternalSubLaporan;
  const [versiCetak, setVersiCetak] = useState<"juknis" | "master">("juknis");
  const [nomorSurat, setNomorSurat] = useState("001/SPPG-LPJ/XII/2026");
  const [nextPeriodId, setNextPeriodId] = useState("");

  // Triwulan state
  const [twTahun, setTwTahun] = useState("2026");
  const [twQuarter, setTwQuarter] = useState<"1" | "2" | "3" | "4">("4");
  const [twSubTab, setTwSubTab] = useState<"periode" | "saldo" | "ttd" | "cetak">("periode");
  const [twSearch, setTwSearch] = useState("");

  const cleanSppgName = (activeSppg?.nama_sppg || "Lombok Timur Sikur Sikur 2")
    .replace(/^SPPG\s+/i, "")
    .trim();
  const locationLine = [
    activeSppg?.address_district ? `KEC. ${activeSppg.address_district.toUpperCase()}` : "",
    formatKabupaten(activeSppg?.address_city),
  ]
    .filter(Boolean)
    .join(", ");

  const bpkSummary = useMemo(
    () => computeBpkSummary(balances, transactions),
    [balances, transactions]
  );

  // BPK Rule: Saldo Awal BKU = Petty Cash + Kas di Bank (bukan penjumlahan ganda!)
  const saldoAwalTotal = bpkSummary.saldoAwalBku;
  const totalMasuk = bpkSummary.totalPenerimaan;
  const totalKeluar = bpkSummary.totalPengeluaran;
  const sisaDanaAktual = bpkSummary.saldoAkhirBku;

  const totalPagu = paguBahan + paguOps + paguFasilitas;
  const totalRealisasi = realisasiBahan + realisasiOps + realisasiFasilitas;

  const handleExportWorkbookCsv = () => {
    try {
      exportBpkExcelWorkbook({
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
      });
      showToast("Workbook Excel Format BPK (.xlsx, 14 Sheet) berhasil diunduh!", "success");
    } catch {
      showToast("Gagal mengekspor Excel BPK.", "error");
    }
  };

  const handlePostDafNomToJurnal = async () => {
    const totalUpah = payroll.reduce(
      (s, p) => s + Number(p.total_insentif || p.hari_hadir * p.tarif_harian || 0),
      0
    );
    if (totalUpah <= 0) {
      showToast("Total insentif relawan masih Rp 0.", "error");
      return;
    }
    try {
      const tanggal = activePeriod?.end_date?.slice(0, 10) || new Date().toISOString().split("T")[0];
      const proof = `DAFNOM-${(activePeriod?.name || tanggal).replace(/[^a-zA-Z0-9]/g, "").slice(0, 16)}`;
      const res = await fetch("/api/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "batch_transactions",
          items: [
            {
              sppg_id: activeSppg?.id || null,
              tanggal,
              nomor_bukti: proof,
              buku_pembantu: "bp_operasional",
              tipe: "KELUAR",
              uraian: `Pembayaran Insentif Relawan (DafNom ${activePeriod?.name || tanggal})`,
              penerima_dana: `${payroll.length} Relawan SPPG`,
              nominal: totalUpah,
              catatan: encodeTrxCatatan("Posting otomatis dari Daftar Nominatif Relawan", "bp_bank"),
            },
          ],
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        if (json.inserted > 0) {
          showToast("Total insentif relawan (DafNom) berhasil diposting ke Transaksi!", "success");
          onRefresh?.();
        } else {
          showToast("DafNom periode ini sudah pernah diposting sebelumnya.", "error");
        }
      }
    } catch {
      showToast("Gagal memposting DafNom ke Transaksi.", "error");
    }
  };

  // Triwulan periods filter
  const quarterPeriods = useMemo(() => {
    const qMap: Record<string, [number, number]> = {
      "1": [0, 2],
      "2": [3, 5],
      "3": [6, 8],
      "4": [9, 11],
    };
    const [mStart, mEnd] = qMap[twQuarter] || [9, 11];
    return periods
      .filter((p) => {
        const d = new Date(p.start_date);
        if (isNaN(d.getTime())) return true;
        return String(d.getFullYear()) === twTahun && d.getMonth() >= mStart && d.getMonth() <= mEnd;
      })
      .filter((p) => (!twSearch.trim() ? true : p.name.toLowerCase().includes(twSearch.toLowerCase())));
  }, [periods, twTahun, twQuarter, twSearch]);

  if (mode === "triwulan") {
    return (
      <div className="space-y-6">
        <div className="print:hidden space-y-5">
          <ComponentCard
            title="Laporan Triwulan Pelaksanaan Program MBG"
            desc="Rekapitulasi pengajuan RAB, penerimaan dana pemerintah, dan realisasi belanja per triwulan."
            actions={
              <Button
                type="button"
                variant="primary"
                size="sm"
                startIcon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Cetak Triwulan
              </Button>
            }
          >
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={twTahun}
                onChange={(e) => setTwTahun(e.target.value)}
                className="h-9 rounded-lg border border-border bg-muted px-3 text-xs font-semibold"
              >
                <option value="2026">Tahun 2026</option>
                <option value="2025">Tahun 2025</option>
              </select>
              <select
                value={twQuarter}
                onChange={(e) => setTwQuarter(e.target.value as typeof twQuarter)}
                className="h-9 rounded-lg border border-border bg-muted px-3 text-xs font-semibold"
              >
                <option value="1">Triwulan 1 (Jan–Mar)</option>
                <option value="2">Triwulan 2 (Apr–Jun)</option>
                <option value="3">Triwulan 3 (Jul–Sep)</option>
                <option value="4">Triwulan 4 (Okt–Des)</option>
              </select>

              <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold ml-auto">
                {[
                  { id: "periode", label: `Data Periode (${quarterPeriods.length})` },
                  { id: "saldo", label: "Saldo Awal & VA" },
                  { id: "ttd", label: "Identitas & TTD" },
                  { id: "cetak", label: "Pratinjau Cetak" },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setTwSubTab(st.id as typeof twSubTab)}
                    className={`px-3 py-1.5 rounded-md ${
                      twSubTab === st.id
                        ? "bg-primary text-white"
                        : "text-gray-500"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-[7px] border border-border bg-transparent/40 p-4">
                <span className="text-[11px] font-semibold text-gray-500 block">Total Pengajuan (RAB)</span>
                <span className="text-lg font-bold font-mono text-foreground mt-1 block">
                  {formatRupiah(totalPagu)}
                </span>
              </div>
              <div className="rounded-[7px] border border-border bg-transparent/40 p-4">
                <span className="text-[11px] font-semibold text-gray-500 block">Saldo Awal + Dana Baru</span>
                <span className="text-lg font-bold font-mono text-foreground mt-1 block">
                  {formatRupiah(saldoAwalTotal + totalMasuk)}
                </span>
              </div>
              <div className="rounded-[7px] border border-border bg-transparent/40 p-4">
                <span className="text-[11px] font-semibold text-gray-500 block">Realisasi Belanja</span>
                <span className="text-lg font-bold font-mono text-error-600 mt-1 block">
                  {formatRupiah(totalKeluar)}
                </span>
              </div>
              <div className="rounded-[7px] border border-brand-200 dark:border-primary/30 bg-brand-50/60 dark:bg-primary/10 p-4">
                <span className="text-[11px] font-semibold text-primary block">
                  Sisa Akhir Triwulan
                </span>
                <span className="text-lg font-bold font-mono text-brand-800 dark:text-white mt-1 block">
                  {formatRupiah(sisaDanaAktual)}
                </span>
              </div>
            </div>

            {twSubTab === "periode" && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={twSearch}
                  onChange={(e) => setTwSearch(e.target.value)}
                  placeholder="Cari periode, bulan, atau sumber..."
                  className="h-9 w-full sm:w-72 px-3 rounded-lg border border-border bg-transparent text-xs outline-none"
                />
                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                        <th className="px-4 py-3">Periode</th>
                        <th className="px-4 py-3">Tanggal Mulai</th>
                        <th className="px-4 py-3">Tanggal Selesai</th>
                        <th className="px-4 py-3 text-right">Dana Kesehatan</th>
                        <th className="px-4 py-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {quarterPeriods.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-semibold">{p.name}</td>
                          <td className="px-4 py-3">{p.start_date?.split("T")[0]}</td>
                          <td className="px-4 py-3">{p.end_date?.split("T")[0]}</td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatRupiah(p.health_fund || 0)}
                          </td>
                          <td className="px-4 py-3 text-center uppercase font-bold text-[11px]">
                            {p.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {twSubTab === "saldo" && (
              <div className="text-xs text-muted-foreground space-y-2">
                <p>
                  <strong>Nomor Rekening / VA:</strong>{" "}
                  <span className="font-mono">{activeSppg?.bank_account_no || "-"}</span>
                </p>
                <p>
                  <strong>Saldo Awal Tersimpan:</strong>{" "}
                  <span className="font-mono font-bold">{formatRupiah(saldoAwalTotal)}</span>
                </p>
              </div>
            )}

            {twSubTab === "ttd" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-3 rounded-[7px] border border-border">
                  <span className="text-gray-500 block">Ketua Yayasan</span>
                  <strong>{activeSppg?.yayasan_leader || "-"}</strong>
                </div>
                <div className="p-3 rounded-[7px] border border-border">
                  <span className="text-gray-500 block">Kepala SPPG</span>
                  <strong>{activeSppg?.kepala_sppg || "-"}</strong>
                </div>
                <div className="p-3 rounded-[7px] border border-border">
                  <span className="text-gray-500 block">Pengawas Keuangan / Akuntan</span>
                  <strong>{activeSppg?.akuntan || "-"}</strong>
                </div>
              </div>
            )}
          </ComponentCard>
        </div>

        {twSubTab === "cetak" && (
          <div className="rounded-[7px] border border-border bg-gray-100/70 dark:bg-gray-900/40 p-4 print:border-none print:bg-transparent print:p-0">
            <div className="print-only-document mx-auto max-w-[920px] bg-white text-slate-900 rounded-[7px] p-8 shadow-sm border border-gray-200">
              <div className="text-center mb-6 font-serif">
                <h1 className="text-base font-bold uppercase">
                  LAPORAN TRIWULAN {twQuarter} TAHUN {twTahun} PELAKSANAAN PROGRAM MBG
                </h1>
                <h2 className="text-sm font-bold mt-0.5">
                  SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {cleanSppgName}
                </h2>
                {activeSppg?.yayasan_name && <p className="text-xs font-bold">{activeSppg.yayasan_name}</p>}
                {locationLine && <p className="text-xs font-bold uppercase">{locationLine}</p>}
              </div>
              <table className="w-full border-collapse border border-black text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-black px-3 py-2">No</th>
                    <th className="border border-black px-3 py-2 text-left">Periode</th>
                    <th className="border border-black px-3 py-2">Tanggal</th>
                    <th className="border border-black px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {quarterPeriods.map((p, i) => (
                    <tr key={p.id}>
                      <td className="border border-black px-3 py-2 text-center">{i + 1}</td>
                      <td className="border border-black px-3 py-2">{p.name}</td>
                      <td className="border border-black px-3 py-2 text-center">
                        {p.start_date?.split("T")[0]} s/d {p.end_date?.split("T")[0]}
                      </td>
                      <td className="border border-black px-3 py-2 text-center uppercase">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── MODE: LAPORAN PERTANGGUNGJAWABAN KEUANGAN (6 SUBTABS) ────────────────
  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-5">
        <ComponentCard
          title="Laporan Pertanggungjawaban Keuangan"
          desc="LP. Anggaran, SP Tanggung Jawab, BAP Sisa Dana, Catatan Harian, Daftar Nominatif, dan Ekspor Excel."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setVersiCetak("juknis")}
                  className={`px-2.5 py-1 rounded-md ${
                    versiCetak === "juknis" ? "bg-primary text-white" : "text-gray-500"
                  }`}
                >
                  Versi Juknis
                </button>
                <button
                  type="button"
                  onClick={() => setVersiCetak("master")}
                  className={`px-2.5 py-1 rounded-md ${
                    versiCetak === "master" ? "bg-primary text-white" : "text-gray-500"
                  }`}
                >
                  Versi Master
                </button>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                startIcon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Unduh / Cetak Laporan
              </Button>
            </div>
          }
        >
          {!controlledDoc && (
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "lp_anggaran", label: "LP. Anggaran" },
                { id: "sp_tanggungjawab", label: "SP Tanggung Jawab" },
                { id: "bap_sisadana", label: "BAP Sisa Dana" },
                { id: "catatan_harian", label: "Catatan Harian" },
                { id: "dafnom", label: "Daftar Nominatif" },
                { id: "excel", label: "Excel" },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSubLaporan(st.id as typeof internalSubLaporan)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    subLaporan === st.id
                      ? "bg-primary text-white border-primary"
                      : "bg-card text-foreground border-border hover:bg-lightprimary hover:text-primary dark:border-gray-700"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          )}

          {(subLaporan === "lp_anggaran" || subLaporan === "bap_sisadana") && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Nomor Surat / Laporan
                </label>
                <input
                  type="text"
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs font-mono"
                />
              </div>
              {subLaporan === "bap_sisadana" && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Periode Selanjutnya
                  </label>
                  <select
                    value={nextPeriodId}
                    onChange={(e) => setNextPeriodId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs"
                  >
                    <option value="">-- Pilih Periode --</option>
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  startIcon={<Save className="w-3.5 h-3.5" />}
                  onClick={() => showToast("Pengaturan nomor surat laporan disimpan.", "success")}
                >
                  Simpan Pengaturan
                </Button>
              </div>
            </div>
          )}

          {subLaporan === "dafnom" && (
            <div className="p-3.5 rounded-[7px] border border-primary/30 bg-lightprimary/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-semibold text-foreground">
                  Daftar Nominatif Relawan ({payroll.length} relawan)
                </p>
                <p className="text-muted-foreground">
                  Total Upah:{" "}
                  <strong className="font-mono text-primary">
                    {formatRupiah(
                      payroll.reduce(
                        (s, p) => s + Number(p.total_insentif || p.hari_hadir * p.tarif_harian || 0),
                        0
                      )
                    )}
                  </strong>
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                startIcon={<Save className="w-3.5 h-3.5" />}
                onClick={handlePostDafNomToJurnal}
              >
                Posting DafNom ke Transaksi
              </Button>
            </div>
          )}

          {subLaporan === "excel" && (
            <div className="p-4 rounded-[7px] border border-dashed border-primary/40 bg-lightprimary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground space-y-0.5">
                <p className="font-bold text-foreground">
                  Ekspor Workbook Excel Resmi Format BPK (.xlsx — 14 Sheet)
                </p>
                <p>
                  Berisi sheet Setup, Saldo Buku, Anggaran 3 Pos Harian, Transaksi, BKU, BP Bank, BP Petty Cash, BP Bahan Baku, BP Operasional, BP Fasilitas, LPA, SPTJ, BAPSD, Catatan, dan DafNom.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                startIcon={<FileSpreadsheet className="w-4 h-4" />}
                onClick={handleExportWorkbookCsv}
              >
                Unduh Excel BPK (.xlsx)
              </Button>
            </div>
          )}
        </ComponentCard>
      </div>

      {/* PRINTABLE PREVIEW DOCUMENT */}
      {subLaporan !== "excel" && (
        <div className="rounded-[7px] border border-border bg-gray-100/70 dark:bg-gray-900/40 p-3 sm:p-6 print:border-none print:bg-transparent print:p-0">
          <div className="print-only-document mx-auto max-w-[920px] bg-white text-slate-900 rounded-[7px] p-8 md:p-10 shadow-sm border border-gray-200 overflow-x-auto print:max-w-none print:shadow-none print:border-none print:p-0">
            <div className="text-center mb-6 font-serif">
              <h1 className="text-base font-bold uppercase text-black">
                {subLaporan === "lp_anggaran" && "LAPORAN PERTANGGUNGJAWABAN ANGGARAN"}
                {subLaporan === "sp_tanggungjawab" && "SURAT PERNYATAAN TANGGUNG JAWAB BELANJA"}
                {subLaporan === "bap_sisadana" && "BERITA ACARA PENGALIHAN SISA DANA"}
                {subLaporan === "catatan_harian" && "CATATAN HARIAN PENGGUNAAN DANA"}
                {subLaporan === "dafnom" && "DAFTAR NOMINATIF PENERIMAAN HONORARIUM RELAWAN"}
              </h1>
              <h2 className="text-sm font-bold text-black mt-0.5">
                SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {cleanSppgName}
              </h2>
              {activeSppg?.yayasan_name && <p className="text-xs font-bold">{activeSppg.yayasan_name}</p>}
              {locationLine && <p className="text-xs font-bold uppercase">{locationLine}</p>}
              <p className="text-xs text-slate-600 font-sans mt-1">
                Nomor: {nomorSurat} &middot; Periode: {activePeriod?.name || "-"} ({versiCetak.toUpperCase()})
              </p>
            </div>

            {subLaporan === "lp_anggaran" && (
              <div className="space-y-4 text-xs">
                <p className="font-bold">I. RINCIAN KEGIATAN</p>
                <table className="w-full border-collapse border border-black">
                  <thead>
                    <tr className="bg-slate-100 font-bold">
                      <th className="border border-black px-3 py-2 text-left">Komponen Biaya</th>
                      <th className="border border-black px-3 py-2 text-right">Dana Diajukan (Pagu)</th>
                      <th className="border border-black px-3 py-2 text-right">Dana Terealisasi</th>
                      <th className="border border-black px-3 py-2 text-right">Sisa Dana</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-black px-3 py-2">Bahan Baku</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(paguBahan)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(realisasiBahan)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(paguBahan - realisasiBahan)}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2">Operasional</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(paguOps)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(realisasiOps)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(paguOps - realisasiOps)}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2">Insentif Fasilitas / Sewa</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(paguFasilitas)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(realisasiFasilitas)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(paguFasilitas - realisasiFasilitas)}</td>
                    </tr>
                    <tr className="font-bold bg-slate-50">
                      <td className="border border-black px-3 py-2">TOTAL</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(totalPagu)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(totalRealisasi)}</td>
                      <td className="border border-black px-3 py-2 text-right font-mono">{formatRupiah(totalPagu - totalRealisasi)}</td>
                    </tr>
                  </tbody>
                </table>
                <p className="font-bold pt-2">II. KETERANGAN</p>
                <p>No. Rekening / Virtual Account SPPG: {activeSppg?.bank_account_no || "-"}</p>
              </div>
            )}

            {subLaporan === "sp_tanggungjawab" && (
              <div className="space-y-4 text-xs leading-relaxed">
                <p>
                  Yang bertanda tangan di bawah ini Kepala SPPG {cleanSppgName} menyatakan bahwa saya bertanggung jawab penuh atas penggunaan dana bantuan Program Makan Bergizi Gratis (APBN/DIPA Badan Gizi Nasional) pada periode {activePeriod?.name || "-"} dengan rincian:
                </p>
                <table className="w-full border-collapse border border-black">
                  <tbody>
                    <tr>
                      <td className="border border-black px-3 py-2">1. Jumlah Penerimaan Dana</td>
                      <td className="border border-black px-3 py-2 text-right font-mono font-bold">{formatRupiah(saldoAwalTotal + totalMasuk)}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2">2. Jumlah Pengeluaran Dana</td>
                      <td className="border border-black px-3 py-2 text-right font-mono font-bold">{formatRupiah(totalKeluar)}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold">3. Sisa Dana</td>
                      <td className="border border-black px-3 py-2 text-right font-mono font-bold">{formatRupiah(sisaDanaAktual)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {subLaporan === "bap_sisadana" && (
              <div className="space-y-4 text-xs leading-relaxed">
                <p>
                  Pada hari ini dilakukan pencatatan pengalihan sisa dana operasional SPPG {cleanSppgName} sebesar{" "}
                  <strong>{formatRupiah(sisaDanaAktual)}</strong> untuk digunakan pada periode operasional selanjutnya.
                </p>
              </div>
            )}

            {subLaporan === "catatan_harian" && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-2 border border-black p-3">
                  <div>Sisa Dana Lalu: <strong>{formatRupiah(saldoAwalTotal)}</strong></div>
                  <div>Dana Diterima: <strong>{formatRupiah(totalMasuk)}</strong></div>
                  <div>Total Pengeluaran: <strong>{formatRupiah(totalKeluar)}</strong></div>
                  <div>Sisa Dana Saat Ini: <strong>{formatRupiah(sisaDanaAktual)}</strong></div>
                </div>
                <table className="w-full border-collapse border border-black">
                  <thead>
                    <tr className="bg-slate-100 font-bold">
                      <th className="border border-black px-3 py-2">Tanggal</th>
                      <th className="border border-black px-3 py-2 text-left">Uraian Transaksi</th>
                      <th className="border border-black px-3 py-2 text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.filter((t) => t.tipe === "KELUAR").map((t) => (
                      <tr key={t.id}>
                        <td className="border border-black px-3 py-1.5 text-center">{formatTanggalIndo(t.tanggal)}</td>
                        <td className="border border-black px-3 py-1.5">{t.uraian}</td>
                        <td className="border border-black px-3 py-1.5 text-right font-mono">{formatRupiah(t.nominal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {subLaporan === "dafnom" && (
              <table className="w-full border-collapse border border-black text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-black px-2 py-2">NO</th>
                    <th className="border border-black px-2 py-2 text-left">JENIS PEKERJAAN</th>
                    <th className="border border-black px-2 py-2 text-left">NAMA</th>
                    <th className="border border-black px-2 py-2 text-center">HADIR</th>
                    <th className="border border-black px-2 py-2 text-right">TARIF / HARI</th>
                    <th className="border border-black px-2 py-2 text-right">DANA KESEHATAN</th>
                    <th className="border border-black px-2 py-2 text-right">TOTAL UPAH</th>
                  </tr>
                </thead>
                <tbody>
                  {payroll.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="border border-black px-2 py-1.5 text-center">{idx + 1}</td>
                      <td className="border border-black px-2 py-1.5">{p.jabatan}</td>
                      <td className="border border-black px-2 py-1.5 font-semibold">{p.nama_relawan}</td>
                      <td className="border border-black px-2 py-1.5 text-center">{p.hari_hadir}</td>
                      <td className="border border-black px-2 py-1.5 text-right font-mono">{formatRupiah(p.tarif_harian)}</td>
                      <td className="border border-black px-2 py-1.5 text-right font-mono">{formatRupiah(activePeriod?.health_fund || 0)}</td>
                      <td className="border border-black px-2 py-1.5 text-right font-mono font-bold">
                        {formatRupiah((Number(p.total_insentif) || 0) + (Number(activePeriod?.health_fund) || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 3-Party Signature Block */}
            <div className="mt-10 grid grid-cols-3 gap-4 text-center font-serif text-xs text-black print:break-inside-avoid">
              <div>
                <p className="mb-14">Ketua Yayasan</p>
                <p className="font-bold border-b border-black inline-block px-3 pb-0.5 min-w-[140px]">
                  {activeSppg?.yayasan_leader || "......................."}
                </p>
              </div>
              <div>
                <p className="mb-14">Pengawas Keuangan / Akuntan</p>
                <p className="font-bold border-b border-black inline-block px-3 pb-0.5 min-w-[140px]">
                  {activeSppg?.akuntan || "......................."}
                </p>
              </div>
              <div>
                <p className="mb-14">Kepala SPPG</p>
                <p className="font-bold border-b border-black inline-block px-3 pb-0.5 min-w-[140px]">
                  {activeSppg?.kepala_sppg || "......................."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
