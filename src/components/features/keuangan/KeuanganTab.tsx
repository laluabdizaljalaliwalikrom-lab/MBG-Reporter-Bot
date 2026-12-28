"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";
import {
  BUKU_PEMBANTU_TABS,
  formatKabupaten,
  formatRupiah,
  formatTanggalIndo,
  type BalanceRow,
  type LpdhRow,
  type PayrollRow,
  type PoSummaryRow,
  type TransactionRow,
} from "./finance-utils";
import KeuanganLaporanSubTab from "./KeuanganLaporanSubTab";
import KeuanganLpdhKuitansiSubTab from "./KeuanganLpdhKuitansiSubTab";

interface KeuanganTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
}

export default function KeuanganTab({ sppgList, showToast }: KeuanganTabProps) {
  const { periods, activePeriod } = usePeriod();
  const activeSppg = sppgList[0] || null;
  const today = new Date().toISOString().split("T")[0];

  // 6 Main Dapur Online /finance tabs
  const [mainTab, setMainTab] = useState<
    "transaksi" | "buku_pembantu" | "laporan" | "kuitansi" | "lpdh" | "triwulan"
  >("transaksi");

  // Transaksi subtabs
  const [trxSubTab, setTrxSubTab] = useState<"anggaran" | "saldo" | "jurnal">("jurnal");
  const [anggaranSubTab, setAnggaranSubTab] = useState<"bahan" | "ops" | "fasilitas">("bahan");
  const [opsRatePerPorsi, setOpsRatePerPorsi] = useState(3000);
  const [fasilitasRatePerDay, setFasilitasRatePerDay] = useState(6000000);

  // Buku Pembantu subtabs
  const [bpTab, setBpTab] = useState<string>("bku");
  const [bpViewMode, setBpViewMode] = useState<"tabel" | "cetak">("tabel");
  const [bpSearch, setBpSearch] = useState("");

  // Data
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [lpdh, setLpdh] = useState<LpdhRow[]>([]);
  const [payroll, setPayroll] = useState<PayrollRow[]>([]);
  const [poList, setPoList] = useState<PoSummaryRow[]>([]);
  const [jurnalSearch, setJurnalSearch] = useState("");
  const [showAddJurnal, setShowAddJurnal] = useState(false);

  // Saldo Awal 4 accounts override
  const [saldoOverrides, setSaldoOverrides] = useState<Record<string, number>>({});
  const [savingSaldo, setSavingSaldo] = useState(false);

  // Add Jurnal Modal / Form
  const [jurnalForm, setJurnalForm] = useState({
    po_id: "",
    tanggal: today,
    nomor_bukti: `JRN-${today.replace(/-/g, "")}-01`,
    uraian: "",
    debet: 0,
    kredit: 0,
    kas_akun: "bp_petty",
    buku_pembantu: "bp_bahan",
    penerima_dana: "",
  });

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [finRes, poRes] = await Promise.all([
        fetch("/api/keuangan").then((r) => r.json()),
        fetch("/api/purchase-orders").then((r) => r.json()),
      ]);
      setNeedsMigration(Boolean(finRes.needsMigration));
      if (finRes.status === "success" && finRes.data) {
        setBalances(finRes.data.balances || []);
        setTransactions(finRes.data.transactions || []);
        setLpdh(finRes.data.lpdh || []);
        setPayroll(finRes.data.payroll || []);
      }
      if (poRes.status === "success") {
        setPoList(poRes.data || []);
      }
    } catch {
      showToast("Gagal memuat data keuangan.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Derived Saldo Awal for 4 accounts (BKU, Banper, Petty, Bank)
  const getBal = (akun: string) => {
    if (saldoOverrides[akun] !== undefined) return saldoOverrides[akun];
    return Number(balances.find((b) => b.akun === akun)?.saldo_awal || 0);
  };
  const saldoBku = getBal("bku");
  const saldoBanper = getBal("banper");
  const saldoPetty = getBal("petty");
  const saldoBank = getBal("bank");
  const isKasMatch = saldoBku === saldoPetty + saldoBank;
  const isBanperMatch = saldoBku === saldoBanper;

  // Derived Pagu & Realisasi
  const totalPorsiSppg =
    (activeSppg?.porsi_besar || 0) +
    (activeSppg?.porsi_kecil || 0) +
    (activeSppg?.balita || 0) +
    (activeSppg?.bumil || 0) +
    (activeSppg?.busui || 0);

  const activeDaysInPeriod = useMemo(() => {
    if (!activePeriod?.start_date || !activePeriod?.end_date) return 10;
    const s = new Date(activePeriod.start_date);
    const e = new Date(activePeriod.end_date);
    let count = 0;
    const cur = new Date(s);
    while (cur <= e && count < 40) {
      if (cur.getDay() !== 0 && cur.getDay() !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return Math.max(1, count);
  }, [activePeriod]);

  const paguBahan =
    ((activeSppg?.porsi_besar || 0) * 10000 +
      (activeSppg?.porsi_kecil || 0) * 8000 +
      ((activeSppg?.balita || 0) + (activeSppg?.bumil || 0) + (activeSppg?.busui || 0)) * 9000) *
    activeDaysInPeriod;
  const paguOps = totalPorsiSppg * activeDaysInPeriod * opsRatePerPorsi;
  const paguFasilitas = activeDaysInPeriod * fasilitasRatePerDay;

  const realisasiBahan = useMemo(
    () =>
      transactions
        .filter((t) => t.buku_pembantu === "bp_bahan" && t.tipe === "KELUAR")
        .reduce((s, t) => s + Number(t.nominal || 0), 0),
    [transactions]
  );
  const realisasiOps = useMemo(
    () =>
      transactions
        .filter((t) => t.buku_pembantu === "bp_operasional" && t.tipe === "KELUAR")
        .reduce((s, t) => s + Number(t.nominal || 0), 0),
    [transactions]
  );
  const realisasiFasilitas = useMemo(
    () =>
      transactions
        .filter((t) => t.buku_pembantu === "bp_fasilitas" && t.tipe === "KELUAR")
        .reduce((s, t) => s + Number(t.nominal || 0), 0),
    [transactions]
  );

  // Handlers
  const handleSaveSaldoAwal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSaldo(true);
    try {
      for (const item of [
        { akun: "bku", saldo_awal: saldoBku, keterangan: "Buku Kas Umum" },
        { akun: "banper", saldo_awal: saldoBanper, keterangan: "Dana Bantuan Pemerintah" },
        { akun: "petty", saldo_awal: saldoPetty, keterangan: "Kas Tunai (Petty Cash)" },
        { akun: "bank", saldo_awal: saldoBank, keterangan: "Kas di Bank" },
      ]) {
        await fetch("/api/keuangan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "balance", sppg_id: activeSppg?.id || null, ...item }),
        });
      }
      showToast("Saldo awal keuangan berhasil disimpan!", "success");
      setSaldoOverrides({});
      fetchAll();
    } catch {
      showToast("Gagal menyimpan saldo awal.", "error");
    } finally {
      setSavingSaldo(false);
    }
  };

  const handleSaveJurnal = async (e: React.FormEvent) => {
    e.preventDefault();
    const isMasuk = Number(jurnalForm.debet) > 0;
    const nominal = isMasuk ? Number(jurnalForm.debet) : Number(jurnalForm.kredit);
    if (nominal <= 0) {
      showToast("Isi nominal Debet atau Kredit > 0.", "error");
      return;
    }
    try {
      const res = await fetch("/api/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sppg_id: activeSppg?.id || null,
          tanggal: jurnalForm.tanggal,
          nomor_bukti: jurnalForm.nomor_bukti,
          buku_pembantu: jurnalForm.buku_pembantu,
          tipe: isMasuk ? "MASUK" : "KELUAR",
          uraian: jurnalForm.uraian,
          penerima_dana: jurnalForm.penerima_dana,
          nominal,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Jurnal transaksi berhasil dicatat!", "success");
        setShowAddJurnal(false);
        setJurnalForm({
          po_id: "",
          tanggal: today,
          nomor_bukti: `JRN-${today.replace(/-/g, "")}-01`,
          uraian: "",
          debet: 0,
          kredit: 0,
          kas_akun: "bp_petty",
          buku_pembantu: "bp_bahan",
          penerima_dana: "",
        });
        fetchAll();
      }
    } catch {
      showToast("Gagal menyimpan jurnal transaksi.", "error");
    }
  };

  const handleDeleteTrx = async (id: string) => {
    await fetch(`/api/keuangan?id=${id}`, { method: "DELETE" });
    showToast("Transaksi dihapus.", "success");
    fetchAll();
  };

  // Buku Pembantu Ledger with running balance
  const bpLedgerRows = useMemo(() => {
    const startSaldo =
      bpTab === "bku"
        ? saldoBku || saldoPetty + saldoBank
        : bpTab === "bp_bank"
        ? saldoBank
        : bpTab === "bp_petty"
        ? saldoPetty
        : 0;

    const list = transactions
      .filter((t) => (bpTab === "bku" ? true : t.buku_pembantu === bpTab))
      .filter((t) =>
        !bpSearch.trim() ? true : t.uraian.toLowerCase().includes(bpSearch.toLowerCase())
      )
      .slice()
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    const acc = list.reduce<{
      rows: Array<TransactionRow & { debet: number; kredit: number; saldo: number }>;
      running: number;
    }>(
      (state, t) => {
        const debet = t.tipe === "MASUK" ? Number(t.nominal) || 0 : 0;
        const kredit = t.tipe === "KELUAR" ? Number(t.nominal) || 0 : 0;
        const nextSaldo = state.running + debet - kredit;
        return {
          running: nextSaldo,
          rows: [...state.rows, { ...t, debet, kredit, saldo: nextSaldo }],
        };
      },
      { rows: [], running: startSaldo }
    );
    return {
      startSaldo,
      rows: acc.rows,
      endingSaldo: acc.running,
    };
  }, [transactions, bpTab, bpSearch, saldoBku, saldoBank, saldoPetty]);

  const cleanSppgName = (activeSppg?.nama_sppg || "Lombok Timur Sikur Sikur 2")
    .replace(/^SPPG\s+/i, "")
    .trim();
  const locationLine = [
    activeSppg?.address_district ? `KEC. ${activeSppg.address_district.toUpperCase()}` : "",
    formatKabupaten(activeSppg?.address_city),
  ]
    .filter(Boolean)
    .join(", ");

  const totalSaldoAwal = useMemo(
    () => balances.reduce((s, b) => s + Number(b.saldo_awal || 0), 0),
    [balances]
  );
  const totalMasuk = useMemo(
    () =>
      transactions
        .filter((t) => t.tipe === "MASUK")
        .reduce((s, t) => s + Number(t.nominal || 0), 0),
    [transactions]
  );
  const totalKeluar = useMemo(
    () =>
      transactions
        .filter((t) => t.tipe === "KELUAR")
        .reduce((s, t) => s + Number(t.nominal || 0), 0),
    [transactions]
  );
  const saldoKasAkhir = totalSaldoAwal + totalMasuk - totalKeluar;

  return (
    <div className="space-y-4">
      <div className="print:hidden space-y-4">
        <PageBreadCrumb pageTitle="Keuangan & Pelaporan SPPG" />

        {needsMigration && (
          <div className="rounded-[7px] border border-warning/30 bg-lightwarning p-3.5 flex items-start gap-3 text-xs">
            <Icon icon="solar:danger-triangle-linear" width={20} height={20} className="text-warning shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-warning">Tabel Keuangan Belum Dimigrasi</p>
              <p className="text-muted-foreground mt-0.5">
                Jalankan SQL modul Keuangan di <code>schema.sql</code> pada Supabase SQL Editor.
              </p>
            </div>
          </div>
        )}

        {/* 4 COMPACT PASTEL KPI CARDS (TailwindAdmin style) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-primary">Saldo Kas &amp; Bank</p>
              <h4 className="text-base font-semibold text-primary mt-0.5 truncate">
                {formatRupiah(saldoKasAkhir)}
              </h4>
            </div>
            <Icon icon="solar:wallet-money-linear" width={24} height={24} className="text-primary opacity-80 shrink-0" />
          </div>

          <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-success">Total Pemasukan</p>
              <h4 className="text-base font-semibold text-success mt-0.5 truncate">
                {formatRupiah(totalMasuk)}
              </h4>
            </div>
            <Icon icon="solar:arrow-left-down-linear" width={24} height={24} className="text-success opacity-80 shrink-0" />
          </div>

          <div className="rounded-[7px] bg-lighterror px-4 py-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-error">Total Pengeluaran</p>
              <h4 className="text-base font-semibold text-error mt-0.5 truncate">
                {formatRupiah(totalKeluar)}
              </h4>
            </div>
            <Icon icon="solar:arrow-right-up-linear" width={24} height={24} className="text-error opacity-80 shrink-0" />
          </div>

          <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-secondary">Jurnal Transaksi</p>
              <h4 className="text-base font-semibold text-secondary mt-0.5 truncate">
                {transactions.length.toLocaleString("id-ID")} Baris
              </h4>
            </div>
            <Icon icon="solar:book-2-linear" width={24} height={24} className="text-secondary opacity-80 shrink-0" />
          </div>
        </div>

        {/* UNIFIED 6-TAB NAVIGATION BAR (DAPUR ONLINE /finance PARITY) */}
        <div className="rounded-[7px] border border-border bg-card px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-md bg-muted p-1 gap-1">
            {[
              { id: "transaksi", label: "Transaksi", icon: "solar:wallet-money-linear" },
              { id: "buku_pembantu", label: "Buku Pembantu", icon: "solar:book-2-linear" },
              { id: "laporan", label: "Laporan", icon: "solar:chart-square-linear" },
              { id: "kuitansi", label: "Kuitansi", icon: "solar:bill-list-linear" },
              { id: "lpdh", label: "LPDH", icon: "solar:document-text-linear" },
              { id: "triwulan", label: "Triwulan", icon: "solar:calendar-mark-linear" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMainTab(t.id as typeof mainTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                  mainTab === t.id
                    ? "bg-primary text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon icon={t.icon} width={15} height={15} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activePeriod && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-lightprimary px-2.5 py-1 text-[11px] font-medium text-primary">
                <Icon icon="solar:calendar-linear" width={13} height={13} />
                {activePeriod.name}
              </span>
            )}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* 1. TRANSAKSI (ANGGARAN | SALDO AWAL | JURNAL TRANSAKSI)         */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "transaksi" && (
          <ComponentCard
            title="Transaksi Keuangan & Jurnal BKU"
            desc="Pantau pagu anggaran, atur saldo awal, dan catat jurnal transaksi kas/bank."
            actions={
              <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                {[
                  { id: "anggaran", label: "Anggaran" },
                  { id: "saldo", label: "Saldo Awal" },
                  { id: "jurnal", label: "Jurnal Transaksi" },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setTrxSubTab(st.id as typeof trxSubTab)}
                    className={`px-3 py-1.5 rounded-md ${
                      trxSubTab === st.id
                        ? "bg-primary text-white"
                        : "text-gray-500"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            }
          >
            {trxSubTab === "anggaran" && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "bahan", label: "Bahan Baku" },
                    { id: "ops", label: "Operasional" },
                    { id: "fasilitas", label: "Insentif Fasilitas" },
                  ].map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAnggaranSubTab(a.id as typeof anggaranSubTab)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
                        anggaranSubTab === a.id
                          ? "bg-primary text-white border-primary"
                          : "bg-card text-foreground border-border hover:bg-lightprimary hover:text-primary"
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>

                {anggaranSubTab === "ops" && (
                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-[7px] bg-muted/40 border border-border text-xs">
                    <span>
                      Total Porsi Periode: <strong>{(totalPorsiSppg * activeDaysInPeriod).toLocaleString("id-ID")}</strong> &times; Tarif/Porsi (Rp):
                    </span>
                    <input
                      type="number"
                      value={opsRatePerPorsi}
                      onChange={(e) => setOpsRatePerPorsi(Number(e.target.value))}
                      className="w-28 h-8 rounded-lg border border-border bg-card px-2 font-mono font-bold"
                    />
                  </div>
                )}

                {anggaranSubTab === "fasilitas" && (
                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-[7px] bg-muted/40 border border-border text-xs">
                    <span>
                      Hari Aktif (Non-Libur): <strong>{activeDaysInPeriod} hari</strong> &times; Tarif Flat Harian (Rp):
                    </span>
                    <input
                      type="number"
                      value={fasilitasRatePerDay}
                      onChange={(e) => setFasilitasRatePerDay(Number(e.target.value))}
                      className="w-36 h-8 rounded-lg border border-border bg-card px-2 font-mono font-bold"
                    />
                  </div>
                )}

                {(() => {
                  const pagu =
                    anggaranSubTab === "bahan"
                      ? paguBahan
                      : anggaranSubTab === "ops"
                      ? paguOps
                      : paguFasilitas;
                  const real =
                    anggaranSubTab === "bahan"
                      ? realisasiBahan
                      : anggaranSubTab === "ops"
                      ? realisasiOps
                      : realisasiFasilitas;
                  const sisa = pagu - real;
                  const label =
                    anggaranSubTab === "bahan"
                      ? "BAHAN BAKU"
                      : anggaranSubTab === "ops"
                      ? "OPERASIONAL"
                      : "FASILITAS";
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="rounded-[7px] border border-border p-4">
                        <span className="text-[11px] font-bold text-gray-500 uppercase">PAGU ANGGARAN {label}</span>
                        <span className="text-xl font-bold font-mono text-foreground mt-1 block">
                          {formatRupiah(pagu)}
                        </span>
                      </div>
                      <div className="rounded-[7px] border border-border p-4">
                        <span className="text-[11px] font-bold text-gray-500 uppercase">REALISASI {label}</span>
                        <span className="text-xl font-bold font-mono text-error-600 mt-1 block">
                          {formatRupiah(real)}
                        </span>
                      </div>
                      <div className="rounded-[7px] border border-primary/30 bg-lightprimary p-4">
                        <span className="text-[11px] font-bold text-primary uppercase">SISA ANGGARAN {label}</span>
                        <span className="text-xl font-bold font-mono text-success mt-1 block">
                          {formatRupiah(sisa)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {trxSubTab === "saldo" && (
              <form onSubmit={handleSaveSaldoAwal} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { key: "bku", label: "Buku Kas Umum", val: saldoBku },
                    { key: "banper", label: "Dana Bantuan Pemerintah", val: saldoBanper },
                    { key: "petty", label: "Kas Tunai (Petty Cash)", val: saldoPetty },
                    { key: "bank", label: "Kas di Bank", val: saldoBank },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        {f.label}
                      </label>
                      <input
                        type="number"
                        value={f.val}
                        onChange={(e) =>
                          setSaldoOverrides((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))
                        }
                        className="w-full h-10 rounded-lg border border-border bg-transparent px-3 text-sm font-mono font-bold"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <Badge color={isKasMatch ? "success" : "warning"}>
                    Status BKU = BP Kas (Petty + Bank): {isKasMatch ? "✓ Oke, Cocok" : "Selisih"}
                  </Badge>
                  <Badge color={isBanperMatch ? "success" : "warning"}>
                    Status BKU = BP Banper: {isBanperMatch ? "✓ Oke, Cocok" : "Selisih"}
                  </Badge>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingSaldo}
                  startIcon={<Save className="w-4 h-4" />}
                >
                  {savingSaldo ? "Menyimpan..." : "Simpan Saldo Awal"}
                </Button>
              </form>
            )}

            {trxSubTab === "jurnal" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={jurnalSearch}
                      onChange={(e) => setJurnalSearch(e.target.value)}
                      placeholder="Cari uraian transaksi..."
                      className="h-9 w-full pl-9 pr-3 rounded-lg border border-border bg-transparent text-xs outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      startIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
                      onClick={fetchAll}
                    >
                      Refresh
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      startIcon={<Plus className="w-4 h-4" />}
                      onClick={() => setShowAddJurnal((v) => !v)}
                    >
                      Tambah Jurnal
                    </Button>
                  </div>
                </div>

                {showAddJurnal && (
                  <form
                    onSubmit={handleSaveJurnal}
                    className="rounded-[7px] border border-primary/30 bg-lightprimary p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={jurnalForm.po_id}
                        onChange={(e) => {
                          const pid = e.target.value;
                          const po = poList.find((p) => p.id === pid);
                          setJurnalForm((prev) => ({
                            ...prev,
                            po_id: pid,
                            nomor_bukti: po ? po.nomor_po : prev.nomor_bukti,
                            uraian: po ? `Pembayaran PO ${po.nomor_po} (${po.kepada})` : prev.uraian,
                            kredit: po ? Number(po.total) || 0 : prev.kredit,
                            debet: 0,
                            penerima_dana: po ? po.kepada : prev.penerima_dana,
                            buku_pembantu: po?.id_sppg === "OPERASIONAL" ? "bp_operasional" : "bp_bahan",
                          }));
                        }}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs"
                      >
                        <option value="">Tarik dari Nota Pesanan (Pilihan)...</option>
                        {poList.map((po) => (
                          <option key={po.id} value={po.id}>
                            {po.nomor_po} — {po.kepada} ({formatRupiah(po.total)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        required
                        value={jurnalForm.tanggal}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, tanggal: e.target.value })}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Nomor Bukti"
                        value={jurnalForm.nomor_bukti}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, nomor_bukti: e.target.value })}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        required
                        placeholder="Uraian Transaksi *"
                        value={jurnalForm.uraian}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, uraian: e.target.value })}
                        className="sm:col-span-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Debet (Masuk)"
                        value={jurnalForm.debet}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, debet: Number(e.target.value), kredit: 0 })}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Kredit (Keluar)"
                        value={jurnalForm.kredit}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, kredit: Number(e.target.value), debet: 0 })}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={jurnalForm.buku_pembantu}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, buku_pembantu: e.target.value })}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs"
                      >
                        {BUKU_PEMBANTU_TABS.filter((b) => b.id !== "bku").map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                      <input
                        placeholder="Penerima Dana / Supplier"
                        value={jurnalForm.penerima_dana}
                        onChange={(e) => setJurnalForm({ ...jurnalForm, penerima_dana: e.target.value })}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <Button type="submit" variant="primary" size="sm">
                          Simpan Transaksi
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowAddJurnal(false)}>
                          Batal
                        </Button>
                      </div>
                    </div>
                  </form>
                )}

                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Nomor Bukti</th>
                        <th className="px-4 py-3">Uraian Transaksi</th>
                        <th className="px-4 py-3 text-right">Nominal (D/K)</th>
                        <th className="px-4 py-3">Buku Pembantu</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {transactions
                        .filter((t) =>
                          !jurnalSearch.trim()
                            ? true
                            : t.uraian.toLowerCase().includes(jurnalSearch.toLowerCase()) ||
                              (t.nomor_bukti || "").toLowerCase().includes(jurnalSearch.toLowerCase())
                        )
                        .map((t) => (
                          <tr key={t.id} className="hover:bg-lightprimary/40">
                            <td className="px-4 py-3 whitespace-nowrap">{formatTanggalIndo(t.tanggal)}</td>
                            <td className="px-4 py-3 font-mono">{t.nomor_bukti || "-"}</td>
                            <td className="px-4 py-3 font-semibold text-foreground">
                              {t.uraian}
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-mono font-bold ${
                                t.tipe === "MASUK" ? "text-success-600" : "text-error-600"
                              }`}
                            >
                              {t.tipe === "MASUK" ? "(D) " : "(K) "}
                              {formatRupiah(t.nominal)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge color="info">{t.buku_pembantu}</Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteTrx(t.id)}
                                className="p-1.5 rounded-lg border border-border text-error-600 hover:bg-error-50"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </ComponentCard>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* 2. BUKU PEMBANTU (BKU, BANK, PETTY CASH, BAHAN, OPS, FASILITAS)*/}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "buku_pembantu" && (
          <ComponentCard
            title="Buku Pembantu Kas & Bank"
            desc={`Saldo Akhir Aktual: ${formatRupiah(bpLedgerRows.endingSaldo)}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setBpViewMode("tabel")}
                    className={`px-3 py-1.5 rounded-md ${
                      bpViewMode === "tabel" ? "bg-primary text-white" : "text-gray-500"
                    }`}
                  >
                    Tabel Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setBpViewMode("cetak")}
                    className={`px-3 py-1.5 rounded-md ${
                      bpViewMode === "cetak" ? "bg-primary text-white" : "text-gray-500"
                    }`}
                  >
                    Pratinjau Laporan
                  </button>
                </div>
                {bpViewMode === "cetak" && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    startIcon={<Printer className="w-4 h-4" />}
                    onClick={() => window.print()}
                  >
                    Unduh / Cetak
                  </Button>
                )}
              </div>
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {BUKU_PEMBANTU_TABS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBpTab(b.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      bpTab === b.id
                        ? "bg-primary text-white border-primary"
                        : "bg-card text-foreground border-border hover:bg-lightprimary hover:text-primary"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={bpSearch}
                onChange={(e) => setBpSearch(e.target.value)}
                placeholder="Cari uraian..."
                className="h-9 w-full sm:w-56 px-3 rounded-lg border border-border bg-transparent text-xs outline-none"
              />
            </div>

            {bpViewMode === "tabel" && (
              <div className="overflow-x-auto rounded-[7px] border border-border">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                      <th className="px-3 py-3 w-10">No</th>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Uraian</th>
                      <th className="px-4 py-3 text-right">Debet</th>
                      <th className="px-4 py-3 text-right">Kredit</th>
                      <th className="px-4 py-3 text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {bpLedgerRows.rows.map((r, i) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2.5 text-center">{i + 1}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">{formatTanggalIndo(r.tanggal)}</td>
                        <td className="px-4 py-2.5 font-semibold">{r.uraian}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-success-600">
                          {r.debet > 0 ? formatRupiah(r.debet) : "-"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-error-600">
                          {r.kredit > 0 ? formatRupiah(r.kredit) : "-"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">
                          {formatRupiah(r.saldo)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ComponentCard>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* 3-6. LAPORAN, KUITANSI, LPDH, TRIWULAN                           */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {(mainTab === "laporan" || mainTab === "triwulan") && (
          <KeuanganLaporanSubTab
            mode={mainTab}
            activeSppg={activeSppg}
            activePeriod={activePeriod}
            periods={periods}
            balances={balances}
            transactions={transactions}
            payroll={payroll}
            paguBahan={paguBahan}
            paguOps={paguOps}
            paguFasilitas={paguFasilitas}
            realisasiBahan={realisasiBahan}
            realisasiOps={realisasiOps}
            realisasiFasilitas={realisasiFasilitas}
            showToast={showToast}
          />
        )}

        {(mainTab === "kuitansi" || mainTab === "lpdh") && (
          <KeuanganLpdhKuitansiSubTab
            mode={mainTab}
            activeSppg={activeSppg}
            activePeriod={activePeriod}
            transactions={transactions}
            payroll={payroll}
            lpdhRows={lpdh}
            onRefresh={fetchAll}
            showToast={showToast}
          />
        )}
      </div>

      {/* PRINTABLE BUKU PEMBANTU REPORT */}
      {mainTab === "buku_pembantu" && bpViewMode === "cetak" && (
        <div className="rounded-[7px] border border-border bg-gray-100/70 dark:bg-gray-900/40 p-4 print:border-none print:bg-transparent print:p-0">
          <div className="print-only-document mx-auto max-w-[920px] bg-white text-slate-900 rounded-[7px] p-8 shadow-sm border border-gray-200">
            <div className="text-center mb-6 font-serif">
              <h1 className="text-base font-bold uppercase">
                {bpTab === "bku"
                  ? "BUKU KAS UMUM (BKU)"
                  : `BUKU PEMBANTU ${BUKU_PEMBANTU_TABS.find((b) => b.id === bpTab)?.label.toUpperCase()}`}
              </h1>
              <h2 className="text-sm font-bold mt-0.5">
                SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {cleanSppgName}
              </h2>
              {activeSppg?.yayasan_name && <p className="text-xs font-bold">{activeSppg.yayasan_name}</p>}
              {locationLine && <p className="text-xs font-bold uppercase">{locationLine}</p>}
              <p className="text-xs font-sans mt-1">Periode: {activePeriod?.name || "-"}</p>
            </div>
            <table className="w-full border-collapse border border-black text-xs">
              <thead>
                <tr className="bg-slate-100 font-bold text-center">
                  <th className="border border-black px-2 py-2">NO</th>
                  <th className="border border-black px-2 py-2">TANGGAL</th>
                  <th className="border border-black px-2 py-2">NO. BUKTI</th>
                  <th className="border border-black px-2 py-2 text-left">URAIAN</th>
                  <th className="border border-black px-2 py-2 text-right">PEMASUKAN (DEBET)</th>
                  <th className="border border-black px-2 py-2 text-right">PENGELUARAN (KREDIT)</th>
                  <th className="border border-black px-2 py-2 text-right">SALDO</th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-semibold bg-slate-50">
                  <td colSpan={6} className="border border-black px-2 py-1.5">SALDO AWAL BULAN BERJALAN</td>
                  <td className="border border-black px-2 py-1.5 text-right font-mono">{formatRupiah(bpLedgerRows.startSaldo)}</td>
                </tr>
                {bpLedgerRows.rows.map((r, i) => (
                  <tr key={r.id}>
                    <td className="border border-black px-2 py-1.5 text-center">{i + 1}</td>
                    <td className="border border-black px-2 py-1.5 text-center">{formatTanggalIndo(r.tanggal)}</td>
                    <td className="border border-black px-2 py-1.5 font-mono">{r.nomor_bukti || "-"}</td>
                    <td className="border border-black px-2 py-1.5">{r.uraian}</td>
                    <td className="border border-black px-2 py-1.5 text-right font-mono">{r.debet > 0 ? formatRupiah(r.debet) : "-"}</td>
                    <td className="border border-black px-2 py-1.5 text-right font-mono">{r.kredit > 0 ? formatRupiah(r.kredit) : "-"}</td>
                    <td className="border border-black px-2 py-1.5 text-right font-mono font-bold">{formatRupiah(r.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-10 grid grid-cols-2 gap-8 text-center font-serif text-xs text-black print:break-inside-avoid">
              <div>
                <p className="mb-14">Kepala SPPG</p>
                <p className="font-bold border-b border-black inline-block px-4">{activeSppg?.kepala_sppg || "................"}</p>
              </div>
              <div>
                <p className="mb-14">Akuntan SPPG</p>
                <p className="font-bold border-b border-black inline-block px-4">{activeSppg?.akuntan || "................"}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
