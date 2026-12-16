"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  BookText,
  CheckCircle2,
  FileCheck2,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbStatCard from "@/components/ui/SbStatCard";
import SbCard from "@/components/ui/SbCard";
import SbTable from "@/components/ui/SbTable";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";

interface BalanceRow {
  id: string;
  akun: string;
  saldo_awal: number;
  keterangan: string;
}

interface TransactionRow {
  id: string;
  tanggal: string;
  nomor_bukti: string;
  buku_pembantu: string;
  tipe: "MASUK" | "KELUAR";
  uraian: string;
  penerima_dana: string;
  nominal: number;
}

interface LpdhRow {
  id: string;
  tanggal: string;
  total_bahan: number;
  total_operasional: number;
  total_relawan: number;
  status: string;
  catatan: string;
}

interface PayrollRow {
  id: string;
  nama_relawan: string;
  jabatan: string;
  hari_hadir: number;
  tarif_harian: number;
  total_insentif: number;
  status: string;
}

const BUKU_PEMBANTU_LIST = [
  { id: "bp_bahan", label: "BP Bahan Baku" },
  { id: "bp_operasional", label: "BP Operasional" },
  { id: "bp_fasilitas", label: "BP Fasilitas" },
  { id: "bp_bank", label: "BP Bank" },
  { id: "bp_petty", label: "BP Petty Cash" },
];

interface KeuanganTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
}

export default function KeuanganTab({ sppgList, showToast }: KeuanganTabProps) {
  const { activePeriodId, activePeriod } = usePeriod();
  const [subTab, setSubTab] = useState<"bku" | "saldo" | "kuitansi" | "lpdh" | "payroll">("bku");
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [filterBuku, setFilterBuku] = useState("ALL");

  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [lpdh, setLpdh] = useState<LpdhRow[]>([]);
  const [payroll, setPayroll] = useState<PayrollRow[]>([]);
  const [selectedKuitansi, setSelectedKuitansi] = useState<TransactionRow | null>(null);

  const today = new Date().toISOString().split("T")[0];

  const [trxForm, setTrxForm] = useState({
    tanggal: today,
    nomor_bukti: `KW-${today.replace(/-/g, "")}-01`,
    buku_pembantu: "bp_bahan",
    tipe: "KELUAR",
    uraian: "",
    penerima_dana: "",
    nominal: 0,
  });

  const [balForm, setBalForm] = useState({
    akun: "bank",
    saldo_awal: 0,
    keterangan: "",
  });

  const [lpdhDate, setLpdhDate] = useState(today);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/keuangan").then((r) => r.json());
      setNeedsMigration(Boolean(res.needsMigration));
      if (res.status === "success" && res.data) {
        setBalances(res.data.balances || []);
        setTransactions(res.data.transactions || []);
        setLpdh(res.data.lpdh || []);
        setPayroll(res.data.payroll || []);
      }
    } catch {
      showToast("Gagal memuat data keuangan.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => void fetchAll(), 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const sppgId = sppgList[0]?.id || null;

  const totalSaldoAwal = balances.reduce((a, b) => a + (Number(b.saldo_awal) || 0), 0);
  const totalMasuk = transactions.filter((t) => t.tipe === "MASUK").reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const totalKeluar = transactions.filter((t) => t.tipe === "KELUAR").reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const saldoKas = totalSaldoAwal + totalMasuk - totalKeluar;

  const filteredTrx = filterBuku === "ALL" ? transactions : transactions.filter((t) => t.buku_pembantu === filterBuku);

  const handleSaveTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/keuangan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...trxForm, sppg_id: sppgId, period_id: activePeriodId || null }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Transaksi BKU dicatat.", "success");
      setTrxForm((p) => ({ ...p, uraian: "", nominal: 0, penerima_dana: "" }));
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menyimpan transaksi.", "error");
    }
  };

  const handleSaveBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/keuangan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "balance", ...balForm, sppg_id: sppgId }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Saldo awal berhasil disimpan.", "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menyimpan saldo awal.", "error");
    }
  };

  const handleValidateLpdh = async () => {
    const res = await fetch("/api/keuangan/lpdh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sppg_id: sppgId, tanggal: lpdhDate }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(`LPDH tanggal ${lpdhDate} berhasil divalidasi!`, "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal memvalidasi LPDH.", "error");
    }
  };

  const handleGeneratePayroll = async () => {
    const res = await fetch("/api/keuangan/payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sppg_id: sppgId }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(json.message, "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menghitung payroll.", "error");
    }
  };

  const handlePaySlip = async (id: string) => {
    const res = await fetch("/api/keuangan/payroll", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "Dibayarkan" }),
    });
    if (res.ok) {
      showToast("Slip insentif ditandai Dibayarkan.", "success");
      void fetchAll();
    }
  };

  const handleDeleteTrx = async (id: string) => {
    if (!confirm("Hapus transaksi ini?")) return;
    const res = await fetch(`/api/keuangan?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Transaksi dihapus.", "success");
      void fetchAll();
    }
  };

  return (
    <div className="space-y-6">
      <SbPageHeader
        title="Keuangan, BKU, LPDH & Penggajian"
        subtitle={`Buku Kas Umum, Kuitansi, LPDH & Insentif Relawan${activePeriod ? ` • Periode: ${activePeriod.name}` : ""}`}
        icon={<Wallet className="w-5 h-5" />}
        actions={
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Muat Ulang</span>
          </button>
        }
      />

      {needsMigration && (
        <div className="rounded-2xl border border-bgn-gold/50 bg-bgn-gold-50 dark:bg-bgn-gold/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-bgn-gold-600 dark:text-bgn-gold shrink-0 mt-0.5" />
          <div className="text-xs text-gray-700 dark:text-gray-200">
            <p className="font-bold text-bgn-navy dark:text-bgn-gold">Tabel Fase 6 Belum Dibuat di Supabase</p>
            <p>Jalankan blok SQL <code className="font-mono font-bold">FASE 6: Keuangan</code> pada <code className="font-mono font-bold">schema.sql</code> di Supabase SQL Editor (pilih Run without RLS).</p>
          </div>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SbStatCard label="Saldo Kas SPPG" value={`Rp ${saldoKas.toLocaleString("id-ID")}`} tone="primary" icon={<Wallet className="w-6 h-6" />} />
        <SbStatCard label="Saldo Awal Periode" value={`Rp ${totalSaldoAwal.toLocaleString("id-ID")}`} tone="info" icon={<Banknote className="w-6 h-6" />} />
        <SbStatCard label="Total Pemasukan" value={`Rp ${totalMasuk.toLocaleString("id-ID")}`} tone="success" icon={<Plus className="w-6 h-6" />} />
        <SbStatCard label="Total Pengeluaran" value={`Rp ${totalKeluar.toLocaleString("id-ID")}`} tone="danger" icon={<Receipt className="w-6 h-6" />} />
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "bku", label: "BKU & Buku Pembantu", icon: <BookText className="w-4 h-4" /> },
          { id: "saldo", label: "Saldo Awal Periode", icon: <Wallet className="w-4 h-4" /> },
          { id: "kuitansi", label: "Cetak Kuitansi", icon: <Receipt className="w-4 h-4" /> },
          { id: "lpdh", label: "LPDH Harian", icon: <FileCheck2 className="w-4 h-4" /> },
          { id: "payroll", label: "Penggajian Relawan", icon: <Banknote className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              subTab === t.id
                ? "bg-brand-500 text-white shadow-theme-xs"
                : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 1. BKU & BUKU PEMBANTU */}
      {subTab === "bku" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Input Transaksi Kas" subtitle="Catat ke BKU & Buku Pembantu">
              <form onSubmit={handleSaveTrx} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" required value={trxForm.tanggal} onChange={(e) => setTrxForm({ ...trxForm, tanggal: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                  <input type="text" placeholder="No. Bukti" value={trxForm.nomor_bukti} onChange={(e) => setTrxForm({ ...trxForm, nomor_bukti: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-mono" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={trxForm.buku_pembantu} onChange={(e) => setTrxForm({ ...trxForm, buku_pembantu: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs">
                    {BUKU_PEMBANTU_LIST.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                  </select>
                  <select value={trxForm.tipe} onChange={(e) => setTrxForm({ ...trxForm, tipe: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold">
                    <option value="KELUAR">Pengeluaran (-)</option>
                    <option value="MASUK">Pemasukan (+)</option>
                  </select>
                </div>
                <input type="text" required placeholder="Uraian Transaksi" value={trxForm.uraian} onChange={(e) => setTrxForm({ ...trxForm, uraian: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" placeholder="Penerima / Supplier" value={trxForm.penerima_dana} onChange={(e) => setTrxForm({ ...trxForm, penerima_dana: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="number" min="0" required placeholder="Nominal (Rp)" value={trxForm.nominal} onChange={(e) => setTrxForm({ ...trxForm, nominal: Number(e.target.value) || 0 })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold" />
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan Transaksi
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard
              title="Buku Kas Umum (BKU)"
              subtitle={`${filteredTrx.length} transaksi`}
              actions={
                <select value={filterBuku} onChange={(e) => setFilterBuku(e.target.value)} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-xs">
                  <option value="ALL">Semua Buku Pembantu</option>
                  {BUKU_PEMBANTU_LIST.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              }
            >
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Tanggal & Uraian</th>
                      <th className="px-4 py-3">Buku</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {filteredTrx.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada transaksi tercatat.</td></tr>
                    ) : filteredTrx.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-gray-900 dark:text-white block">{t.uraian}</span>
                          <span className="text-[11px] text-gray-400">{t.tanggal} • {t.nomor_bukti || "-"} {t.penerima_dana ? `• ${t.penerima_dana}` : ""}</span>
                        </td>
                        <td className="px-4 py-3"><Badge color="info">{t.buku_pembantu}</Badge></td>
                        <td className={`px-4 py-3 text-right font-mono font-bold ${t.tipe === "MASUK" ? "text-success-600" : "text-error-500"}`}>
                          {t.tipe === "MASUK" ? "+" : "-"} Rp {Number(t.nominal).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1">
                          <button type="button" onClick={() => { setSelectedKuitansi(t); setSubTab("kuitansi"); }} className="p-1.5 rounded-lg text-brand-700 hover:bg-brand-50" title="Cetak Kuitansi">
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDeleteTrx(t.id)} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 2. SALDO AWAL PERIODE */}
      {subTab === "saldo" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Atur Saldo Awal" subtitle="Bank, Petty Cash, Bahan, Operasional, Fasilitas">
              <form onSubmit={handleSaveBalance} className="space-y-3">
                <select value={balForm.akun} onChange={(e) => setBalForm({ ...balForm, akun: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold">
                  <option value="bank">Rekening Bank SPPG</option>
                  <option value="petty_cash">Petty Cash / Tunai</option>
                  <option value="bahan_baku">Pos Anggaran Bahan Baku</option>
                  <option value="operasional">Pos Anggaran Operasional</option>
                  <option value="fasilitas">Pos Anggaran Fasilitas</option>
                </select>
                <input type="number" min="0" required placeholder="Saldo Awal (Rp)" value={balForm.saldo_awal} onChange={(e) => setBalForm({ ...balForm, saldo_awal: Number(e.target.value) || 0 })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold" />
                <input type="text" placeholder="Keterangan" value={balForm.keterangan} onChange={(e) => setBalForm({ ...balForm, keterangan: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <button type="submit" className="w-full rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">Simpan Saldo Awal</button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Daftar Saldo Awal Akun" subtitle="Posisi awal dana operasional SPPG">
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Akun / Pos</th>
                      <th className="px-4 py-3 text-right">Saldo Awal</th>
                      <th className="px-4 py-3">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {balances.length === 0 ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-400">Belum ada saldo awal diatur.</td></tr>
                    ) : balances.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 font-bold uppercase text-gray-900 dark:text-white">{b.akun.replace("_", " ")}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-brand-700 dark:text-bgn-gold">Rp {Number(b.saldo_awal).toLocaleString("id-ID")}</td>
                        <td className="px-4 py-3 text-gray-500">{b.keterangan || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 3. KUITANSI */}
      {subTab === "kuitansi" && (
        <SbCard
          title="Cetak Kuitansi Resmi SPPG"
          subtitle="Pilih transaksi dari BKU untuk mencetak kuitansi"
          actions={
            selectedKuitansi && (
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-xs font-bold text-white">
                <Printer className="w-4 h-4" /> Cetak Kuitansi
              </button>
            )
          }
        >
          {selectedKuitansi ? (
            <div className="border-2 border-gray-800 dark:border-gray-600 rounded-xl p-6 space-y-4 bg-white text-gray-900 max-w-2xl mx-auto">
              <div className="flex justify-between border-b border-gray-300 pb-3">
                <div>
                  <h4 className="font-extrabold text-base uppercase">KUITANSI PEMBAYARAN MBG</h4>
                  <p className="text-xs text-gray-500">{sppgList[0]?.nama_sppg || "SPPG Badan Gizi Nasional"}</p>
                </div>
                <div className="text-right text-xs font-mono">
                  <p>No: {selectedKuitansi.nomor_bukti || "-"}</p>
                  <p>Tgl: {selectedKuitansi.tanggal}</p>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                <p><strong>Sudah terima dari:</strong> Bendahara / Akuntan SPPG</p>
                <p><strong>Untuk pembayaran:</strong> {selectedKuitansi.uraian}</p>
                <p><strong>Penerima Dana:</strong> {selectedKuitansi.penerima_dana || "-"}</p>
              </div>
              <div className="p-3 bg-gray-100 rounded-lg font-mono text-lg font-extrabold">
                Jumlah: Rp {Number(selectedKuitansi.nominal).toLocaleString("id-ID")}
              </div>
            </div>
          ) : (
            <p className="text-xs text-gray-400 text-center py-8">Klik ikon Printer pada salah satu transaksi di tab BKU untuk menampilkan kuitansi.</p>
          )}
        </SbCard>
      )}

      {/* 4. LPDH HARIAN */}
      {subTab === "lpdh" && (
        <SbCard
          title="Laporan Pertanggungjawaban Dana Harian (LPDH)"
          subtitle="Rekap & validasi belanja bahan, operasional, dan relawan per tanggal"
          actions={
            <div className="flex items-center gap-2">
              <input type="date" value={lpdhDate} onChange={(e) => setLpdhDate(e.target.value)} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-xs" />
              <button type="button" onClick={handleValidateLpdh} className="inline-flex items-center gap-1.5 rounded-xl bg-success-500 hover:bg-success-600 px-3.5 py-1.5 text-xs font-bold text-white">
                <CheckCircle2 className="w-3.5 h-3.5" /> Validasi LPDH
              </button>
            </div>
          }
        >
          <SbTable>
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3 text-right">Belanja Bahan</th>
                  <th className="px-4 py-3 text-right">Operasional</th>
                  <th className="px-4 py-3 text-right">Total Harian</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {lpdh.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Belum ada LPDH tervalidasi. Pilih tanggal lalu klik Validasi LPDH.</td></tr>
                ) : lpdh.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-mono font-bold">{d.tanggal}</td>
                    <td className="px-4 py-3 text-right font-mono">Rp {Number(d.total_bahan).toLocaleString("id-ID")}</td>
                    <td className="px-4 py-3 text-right font-mono">Rp {Number(d.total_operasional).toLocaleString("id-ID")}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-brand-700 dark:text-bgn-gold">
                      Rp {(Number(d.total_bahan) + Number(d.total_operasional) + Number(d.total_relawan)).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3"><Badge color="success">{d.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SbTable>
        </SbCard>
      )}

      {/* 5. PENGGAJIAN RELAWAN */}
      {subTab === "payroll" && (
        <SbCard
          title="Penggajian & Insentif Relawan"
          subtitle="Perhitungan otomatis dari absensi hadir × tarif harian jabatan"
          actions={
            <button type="button" onClick={handleGeneratePayroll} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 px-3.5 py-2 text-xs font-bold text-white">
              <Banknote className="w-3.5 h-3.5" /> Hitung Otomatis dari Absensi
            </button>
          }
        >
          <SbTable>
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-4 py-3">Nama Relawan</th>
                  <th className="px-4 py-3">Jabatan</th>
                  <th className="px-4 py-3 text-right">Hadir</th>
                  <th className="px-4 py-3 text-right">Tarif/Hari</th>
                  <th className="px-4 py-3 text-right">Total Insentif</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {payroll.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Belum ada slip insentif. Klik &quot;Hitung Otomatis dari Absensi&quot;.</td></tr>
                ) : payroll.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{p.nama_relawan}</td>
                    <td className="px-4 py-3 text-gray-500">{p.jabatan}</td>
                    <td className="px-4 py-3 text-right font-mono">{p.hari_hadir} hari</td>
                    <td className="px-4 py-3 text-right font-mono">Rp {Number(p.tarif_harian).toLocaleString("id-ID")}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-brand-700 dark:text-bgn-gold">Rp {Number(p.total_insentif).toLocaleString("id-ID")}</td>
                    <td className="px-4 py-3"><Badge color={p.status === "Dibayarkan" ? "success" : "warning"}>{p.status}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      {p.status !== "Dibayarkan" && (
                        <button type="button" onClick={() => handlePaySlip(p.id)} className="px-2.5 py-1 rounded-lg bg-success-50 text-success-700 text-[10px] font-bold">
                          Tandai Dibayar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SbTable>
        </SbCard>
      )}
    </div>
  );
}
