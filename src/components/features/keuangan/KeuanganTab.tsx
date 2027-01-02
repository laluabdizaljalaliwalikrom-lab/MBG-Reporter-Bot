"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Search,
} from "lucide-react";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import SbModal from "@/components/ui/SbModal";
import { usePeriod } from "@/context/PeriodContext";
import { fetchCachedJson, invalidateCache } from "@/lib/client-cache";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";
import {
  BPK_SALDO_ACCOUNTS,
  BUKU_PEMBANTU_TABS,
  computeBpkSummary,
  encodeTrxCatatan,
  extractTrxMeta,
  filterTransactionsByPeriod,
  formatKabupaten,
  formatRupiah,
  formatTanggalIndo,
  getBukuPembantuLabel,
  isExplicitMutasiKas,
  isMutasiKasTransaction,
  resolveEffectivePeriodBalances,
  type BalanceRow,
  type LpdhRow,
  type PayrollRow,
  type PoSummaryRow,
  type TransactionRow,
} from "./finance-utils";
import type { DailyAnggaranRow } from "@/lib/bpk-excel-export";
import TransactionModal, { type TransactionFormState } from "./TransactionModal";
import SaldoAwalModal from "./SaldoAwalModal";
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

  // 4 Flat Executive Tabs (No 3-level nesting!)
  const [mainTab, setMainTab] = useState<
    "transaksi" | "anggaran" | "buku_pembantu" | "dokumen"
  >("transaksi");

  // Active document inside Tab 4 (2-column Document Center)
  const [activeDoc, setActiveDoc] = useState<
    "lp_anggaran" | "sp_tanggungjawab" | "bap_sisadana" | "catatan_harian" | "dafnom" | "kuitansi" | "lpdh" | "triwulan"
  >("lp_anggaran");

  // Anggaran focus card
  const [anggaranSubTab, setAnggaranSubTab] = useState<"bahan" | "ops" | "fasilitas">("bahan");
  const [opsRatePerPorsi, setOpsRatePerPorsi] = useState(3000);
  const [fasilitasRatePerPorsi, setFasilitasRatePerPorsi] = useState(2000);

  // Buku Pembantu state
  const [bpTab, setBpTab] = useState<string>("bku");
  const [bpViewMode, setBpViewMode] = useState<"tabel" | "cetak">("tabel");
  const [bpSearch, setBpSearch] = useState("");

  // Data
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [periodBalances, setPeriodBalances] = useState<
    Record<string, { bku?: number; petty?: number; bank?: number; banper?: number }>
  >({});
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [lpdh, setLpdh] = useState<LpdhRow[]>([]);
  const [payroll, setPayroll] = useState<PayrollRow[]>([]);
  const [poList, setPoList] = useState<PoSummaryRow[]>([]);
  const [jurnalSearch, setJurnalSearch] = useState("");
  const [jurnalPosFilter, setJurnalPosFilter] = useState<string>("all");
  const [jurnalTypeFilter, setJurnalTypeFilter] = useState<"all" | "KELUAR" | "MASUK" | "MUTASI">("all");
  const [showAddJurnal, setShowAddJurnal] = useState(false);
  const [showSaldoModal, setShowSaldoModal] = useState(false);
  const [savingJurnal, setSavingJurnal] = useState(false);
  const [editingTrxId, setEditingTrxId] = useState<string | null>(null);

  // Active beneficiaries counts for BPK Anggaran (Rp8.000 kecil vs Rp10.000 besar) — per-date dynamic!
  const [kpmCounts, setKpmCounts] = useState<{ kecil: number; besar: number } | null>(null);
  const [dailyKpmByDate, setDailyKpmByDate] = useState<
    Record<string, { paket_kecil_bgn: number; paket_besar_bgn: number; total_aktif: number }>
  >({});
  const [menuHolidayMap, setMenuHolidayMap] = useState<Record<string, string>>({});

  // Saldo Awal accounts override
  const [saldoOverrides, setSaldoOverrides] = useState<Record<string, number>>({});
  const [savingSaldo, setSavingSaldo] = useState(false);

  // Add / Edit Jurnal Modal Form
  const [jurnalForm, setJurnalForm] = useState<TransactionFormState>({
    po_id: "",
    tanggal: today,
    nomor_bukti: `JRN-${today.replace(/-/g, "")}-01`,
    uraian: "",
    debet: 0,
    kredit: 0,
    kas_akun: "bp_bank",
    buku_pembantu: "bp_bahan",
    penerima_dana: "",
    catatan: "",
  });

  const fetchAll = async (force = false) => {
    setLoading(true);
    try {
      if (force) {
        invalidateCache("/api/keuangan");
        invalidateCache("/api/purchase-orders");
        invalidateCache("/api/menus/holidays");
      }
      const rangeStart = activePeriod?.start_date?.slice(0, 10) || today;
      const rangeEnd = activePeriod?.end_date?.slice(0, 10) || today;
      const [finRes, poRes, dailyKpmRes, holidayRes] = await Promise.all([
        fetchCachedJson<{
          status?: string;
          needsMigration?: boolean;
          data?: {
            balances?: BalanceRow[];
            periodBalances?: Record<string, { bku?: number; petty?: number; bank?: number; banper?: number }>;
            transactions?: TransactionRow[];
            lpdh?: LpdhRow[];
            payroll?: PayrollRow[];
          };
        }>("/api/keuangan", { force }),
        fetchCachedJson<{ status?: string; data?: PoSummaryRow[] }>("/api/purchase-orders?summary=1", { force }),
        fetchCachedJson<{
          status?: string;
          data?: {
            byDate?: Record<string, { paket_kecil_bgn: number; paket_besar_bgn: number; total_aktif: number }>;
          };
        }>(
          `/api/kelompok-penerima-manfaat/daily-state?start_date=${encodeURIComponent(rangeStart)}&end_date=${encodeURIComponent(rangeEnd)}`,
          { force }
        ).catch(() => null),
        fetchCachedJson<{
          status?: string;
          data?: Array<{ tanggal?: string; keterangan?: string }>;
        }>("/api/menus/holidays", { force }).catch(() => null),
      ]);
      setNeedsMigration(Boolean(finRes.needsMigration));
      if (finRes.status === "success" && finRes.data) {
        setBalances(finRes.data.balances || []);
        setPeriodBalances(finRes.data.periodBalances || {});
        setTransactions(finRes.data.transactions || []);
        setLpdh(finRes.data.lpdh || []);
        setPayroll(finRes.data.payroll || []);
      }
      if (poRes.status === "success") {
        setPoList(poRes.data || []);
      }
      if (dailyKpmRes?.status === "success" && dailyKpmRes.data?.byDate) {
        const byDate = dailyKpmRes.data.byDate;
        setDailyKpmByDate(byDate);
        const firstDay = Object.values(byDate)[0];
        if (firstDay) {
          setKpmCounts({
            kecil: Number(firstDay.paket_kecil_bgn || 0),
            besar: Number(firstDay.paket_besar_bgn || 0),
          });
        }
      }
      if (holidayRes?.status === "success" && Array.isArray(holidayRes.data)) {
        const hMap: Record<string, string> = {};
        for (const h of holidayRes.data) {
          const d = (h.tanggal || "").slice(0, 10);
          if (d) hMap[d] = String(h.keterangan || "Hari Libur Operasional");
        }
        setMenuHolidayMap(hMap);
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
  }, [activePeriod?.id]);

  const activePeriodKey =
    activePeriod?.start_date && activePeriod?.end_date
      ? `${activePeriod.start_date.slice(0, 10)}|${activePeriod.end_date.slice(0, 10)}`
      : "";

  // Resolve opening balance: explicit period balance if saved, else automatic carry-forward from previous period's closing balance
  const effectiveBalances = useMemo<BalanceRow[]>(
    () =>
      resolveEffectivePeriodBalances(
        activePeriod,
        periods,
        balances,
        periodBalances,
        transactions
      ),
    [activePeriod, periods, balances, periodBalances, transactions]
  );

  // Period-scoped transactions (follows universal activePeriod from topbar)
  const scopedTransactions = useMemo(
    () =>
      activePeriod
        ? filterTransactionsByPeriod(transactions, activePeriod.start_date, activePeriod.end_date)
        : transactions,
    [transactions, activePeriod]
  );

  // Period-scoped PO list (for Quick PO Pull inside TransactionModal)
  const scopedPoList = useMemo(() => {
    if (!activePeriod) return poList;
    const s = activePeriod.start_date?.slice(0, 10) || "";
    const e = activePeriod.end_date?.slice(0, 10) || "";
    return poList.filter((po) => {
      if (po.period_id && po.period_id === activePeriod.id) return true;
      const d = (po.tanggal_po || "").slice(0, 10);
      return Boolean(d && s && e && d >= s && d <= e);
    });
  }, [poList, activePeriod]);

  // Official BPK Summary & Cek Balance (BKU = Petty + Bank = Banper)
  const bpk = useMemo(
    () => computeBpkSummary(effectiveBalances, scopedTransactions, saldoOverrides),
    [effectiveBalances, scopedTransactions, saldoOverrides]
  );

  const getBal = (akun: string) => {
    if (saldoOverrides[akun] !== undefined) return saldoOverrides[akun];
    return Number(effectiveBalances.find((b) => b.akun === akun)?.saldo_awal || 0);
  };
  const saldoBku = bpk.saldoAwalBku;
  const saldoBanper = bpk.saldoAwalBanper;
  const saldoPetty = bpk.saldoAwalPetty;
  const saldoBank = bpk.saldoAwalBank;
  const isKasMatch = bpk.isKasBalanced;
  const isBanperMatch = bpk.isBanperBalanced;

  // Derived daily paket counts (BPK: Rp8.000 Kecil vs Rp10.000 Besar)
  const dailyPaketKecil = kpmCounts
    ? kpmCounts.kecil
    : (activeSppg?.porsi_kecil || 0) + (activeSppg?.balita || 0);
  const dailyPaketBesar = kpmCounts
    ? kpmCounts.besar
    : (activeSppg?.porsi_besar || 0) + (activeSppg?.bumil || 0) + (activeSppg?.busui || 0);

  // Daily dates in active period (Mon-Fri weekdays)
  const periodDates = useMemo(() => {
    const out: string[] = [];
    if (!activePeriod?.start_date || !activePeriod?.end_date) return out;
    const s = new Date(activePeriod.start_date.slice(0, 10) + "T00:00:00");
    const e = new Date(activePeriod.end_date.slice(0, 10) + "T00:00:00");
    const cur = new Date(s);
    while (cur <= e && out.length < 31) {
      if (cur.getDay() !== 0 && cur.getDay() !== 6) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, "0");
        const d = String(cur.getDate()).padStart(2, "0");
        out.push(`${y}-${m}-${d}`);
      }
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }, [activePeriod]);

  // Daily BPK 3-Pos Anggaran Matrix (RAB vs Aktual per tanggal — dinamis sesuai penerima aktif harian & libur!)
  const dailyAnggaran: DailyAnggaranRow[] = useMemo(() => {
    const dates = periodDates.length > 0 ? periodDates : [today];

    return dates.map((tgl) => {
      const isMenuHoliday = Boolean(menuHolidayMap[tgl]);
      const dayKpm = dailyKpmByDate[tgl];
      const pk = isMenuHoliday
        ? 0
        : dayKpm
        ? Number(dayKpm.paket_kecil_bgn || 0)
        : dailyPaketKecil;
      const pb = isMenuHoliday
        ? 0
        : dayKpm
        ? Number(dayKpm.paket_besar_bgn || 0)
        : dailyPaketBesar;
      const tot = pk + pb;
      const rabBahan = pk * 8000 + pb * 10000;
      const rabOps = tot * opsRatePerPorsi;
      const rabFasilitas = tot * fasilitasRatePerPorsi;

      const dayTrx = scopedTransactions.filter(
        (t) =>
          t.tipe === "KELUAR" &&
          !isMutasiKasTransaction(t) &&
          (t.tanggal || "").slice(0, 10) === tgl
      );
      const aktualBahan = dayTrx
        .filter((t) => t.buku_pembantu === "bp_bahan")
        .reduce((s, t) => s + Number(t.nominal || 0), 0);
      const aktualOps = dayTrx
        .filter((t) => t.buku_pembantu === "bp_operasional")
        .reduce((s, t) => s + Number(t.nominal || 0), 0);
      const aktualFasilitas = dayTrx
        .filter((t) => t.buku_pembantu === "bp_fasilitas")
        .reduce((s, t) => s + Number(t.nominal || 0), 0);

      return {
        tanggal: tgl,
        paketKecil: pk,
        paketBesar: pb,
        totalPaket: tot,
        rabBahan,
        aktualBahan,
        rabOps,
        aktualOps,
        rabFasilitas,
        aktualFasilitas,
      };
    });
  }, [
    periodDates,
    today,
    menuHolidayMap,
    dailyKpmByDate,
    scopedTransactions,
    dailyPaketKecil,
    dailyPaketBesar,
    opsRatePerPorsi,
    fasilitasRatePerPorsi,
  ]);

  const activeOperationalDays = dailyAnggaran.filter((r) => r.totalPaket > 0).length;
  const holidayOperationalDays = dailyAnggaran.length - activeOperationalDays;

  const paguBahan = dailyAnggaran.reduce((s, r) => s + r.rabBahan, 0);
  const paguOps = dailyAnggaran.reduce((s, r) => s + r.rabOps, 0);
  const paguFasilitas = dailyAnggaran.reduce((s, r) => s + r.rabFasilitas, 0);

  const realisasiBahan = bpk.totalBahanBaku;
  const realisasiOps = bpk.totalOperasional;
  const realisasiFasilitas = bpk.totalFasilitas;

  // Handlers
  const handleSaveSaldoAwal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSaldo(true);
    try {
      const toSave = [
        { akun: "bku", saldo_awal: saldoPetty + saldoBank, keterangan: "Buku Kas Umum (Petty + Bank)" },
        { akun: "petty", saldo_awal: saldoPetty, keterangan: "Kas Tunai (Petty Cash)" },
        { akun: "bank", saldo_awal: saldoBank, keterangan: "Kas di Bank" },
        { akun: "banper", saldo_awal: saldoBanper, keterangan: "Dana Bantuan Pemerintah" },
        ...BPK_SALDO_ACCOUNTS.filter((a) => a.group === "pajak").map((acc) => ({
          akun: acc.akun,
          saldo_awal: getBal(acc.akun),
          keterangan: acc.nama,
        })),
      ];
      for (const item of toSave) {
        await fetch("/api/keuangan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "balance",
            sppg_id: activeSppg?.id || null,
            period_key: activePeriodKey,
            ...item,
          }),
        });
      }
      showToast("Saldo awal buku BPK berhasil disimpan!", "success");
      setSaldoOverrides({});
      setShowSaldoModal(false);
      fetchAll(true);
    } catch {
      showToast("Gagal menyimpan saldo awal.", "error");
    } finally {
      setSavingSaldo(false);
    }
  };

  const resetJurnalForm = () => {
    setEditingTrxId(null);
    setJurnalForm({
      po_id: "",
      tanggal: activePeriod?.start_date?.slice(0, 10) || today,
      nomor_bukti: `JRN-${today.replace(/-/g, "")}-01`,
      uraian: "",
      debet: 0,
      kredit: 0,
      kas_akun: "bp_bank",
      buku_pembantu: "bp_bahan",
      penerima_dana: "",
      catatan: "",
    });
  };

  const handleEditTrx = (trx: TransactionRow) => {
    const meta = extractTrxMeta(trx);
    setEditingTrxId(trx.id);
    setJurnalForm({
      po_id: meta.poId,
      tanggal: (trx.tanggal || today).slice(0, 10),
      nomor_bukti: trx.nomor_bukti || "",
      uraian: trx.uraian || "",
      debet: trx.tipe === "MASUK" ? Number(trx.nominal || 0) : 0,
      kredit: trx.tipe === "KELUAR" ? Number(trx.nominal || 0) : 0,
      kas_akun: meta.kasAkun,
      buku_pembantu: trx.buku_pembantu || "bp_bahan",
      penerima_dana: trx.penerima_dana || "",
      catatan: meta.cleanCatatan,
    });
    setShowAddJurnal(true);
  };

  const handleSaveJurnal = async (e: React.FormEvent) => {
    e.preventDefault();
    const isMasuk = Number(jurnalForm.debet) > 0;
    const nominal = isMasuk ? Number(jurnalForm.debet) : Number(jurnalForm.kredit);
    if (nominal <= 0) {
      showToast("Isi nominal transaksi lebih dari Rp 0.", "error");
      return;
    }
    setSavingJurnal(true);
    try {
      const payload = {
        id: editingTrxId || undefined,
        sppg_id: activeSppg?.id || null,
        tanggal: jurnalForm.tanggal,
        nomor_bukti: jurnalForm.nomor_bukti,
        buku_pembantu: jurnalForm.buku_pembantu,
        tipe: isMasuk ? "MASUK" : "KELUAR",
        uraian: jurnalForm.uraian,
        penerima_dana: jurnalForm.penerima_dana,
        nominal,
        catatan: encodeTrxCatatan(jurnalForm.catatan, jurnalForm.kas_akun, jurnalForm.po_id),
      };
      const res = await fetch("/api/keuangan", {
        method: editingTrxId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(
          editingTrxId ? "Transaksi berhasil diperbarui!" : "Transaksi berhasil dicatat!",
          "success"
        );
        setShowAddJurnal(false);
        resetJurnalForm();
        fetchAll(true);
      } else {
        showToast(json.message || "Gagal menyimpan transaksi.", "error");
      }
    } catch {
      showToast("Gagal menyimpan jurnal transaksi.", "error");
    } finally {
      setSavingJurnal(false);
    }
  };

  const [deletingTrxTarget, setDeletingTrxTarget] = useState<TransactionRow | null>(null);
  const [deletingTrx, setDeletingTrx] = useState(false);

  const handleConfirmDeleteTrx = async () => {
    if (!deletingTrxTarget) return;
    setDeletingTrx(true);
    try {
      const res = await fetch(`/api/keuangan?id=${deletingTrxTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.status !== "error") {
        invalidateCache("/api/keuangan");
        showToast("Transaksi berhasil dihapus.", "success");
        setDeletingTrxTarget(null);
        fetchAll(true);
      } else {
        showToast(json?.message || "Gagal menghapus transaksi.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menghapus transaksi.", "error");
    } finally {
      setDeletingTrx(false);
    }
  };

  // Buku Pembantu Ledger with accurate dual-dimension BPK rules
  const bpLedgerRows = useMemo(() => {
    const startSaldo =
      bpTab === "bku"
        ? saldoBku
        : bpTab === "bp_bank"
        ? saldoBank
        : bpTab === "bp_petty"
        ? saldoPetty
        : 0;

    const sorted = scopedTransactions
      .slice()
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    const mapped: Array<TransactionRow & { debet: number; kredit: number }> = [];
    for (const t of sorted) {
      const { kasAkun } = extractTrxMeta(t);
      const nom = Number(t.nominal || 0);
      if (bpTab === "bku") {
        if (isMutasiKasTransaction(t)) continue;
        mapped.push({ ...t, debet: t.tipe === "MASUK" ? nom : 0, kredit: t.tipe === "KELUAR" ? nom : 0 });
      } else if (bpTab === "bp_bank" || bpTab === "bp_petty") {
        if (isExplicitMutasiKas(t)) {
          const isSource = kasAkun === bpTab;
          if (t.tipe === "KELUAR") {
            mapped.push({
              ...t,
              uraian: isSource
                ? `${t.uraian} (Mutasi Keluar)`
                : `${t.uraian} (Mutasi Masuk)`,
              debet: isSource ? 0 : nom,
              kredit: isSource ? nom : 0,
            });
          } else {
            mapped.push({
              ...t,
              debet: isSource ? nom : 0,
              kredit: isSource ? 0 : nom,
            });
          }
        } else if (kasAkun === bpTab) {
          mapped.push({ ...t, debet: t.tipe === "MASUK" ? nom : 0, kredit: t.tipe === "KELUAR" ? nom : 0 });
        }
      } else if (t.buku_pembantu === bpTab) {
        mapped.push({ ...t, debet: t.tipe === "MASUK" ? nom : 0, kredit: t.tipe === "KELUAR" ? nom : 0 });
      }
    }

    const filtered = !bpSearch.trim()
      ? mapped
      : mapped.filter(
          (t) =>
            t.uraian.toLowerCase().includes(bpSearch.toLowerCase()) ||
            (t.nomor_bukti || "").toLowerCase().includes(bpSearch.toLowerCase())
        );

    const acc = filtered.reduce<{
      rows: Array<TransactionRow & { debet: number; kredit: number; saldo: number }>;
      running: number;
    }>(
      (state, t) => {
        const nextSaldo =
          bpTab === "bku" || bpTab === "bp_bank" || bpTab === "bp_petty"
            ? state.running + t.debet - t.kredit
            : state.running + t.kredit - t.debet;
        return {
          running: nextSaldo,
          rows: [...state.rows, { ...t, saldo: nextSaldo }],
        };
      },
      { rows: [], running: startSaldo }
    );
    return {
      startSaldo,
      rows: acc.rows,
      endingSaldo: acc.running,
    };
  }, [scopedTransactions, bpTab, bpSearch, saldoBku, saldoBank, saldoPetty]);

  const cleanSppgName = (activeSppg?.nama_sppg || "Lombok Timur Sikur Sikur 2")
    .replace(/^SPPG\s+/i, "")
    .trim();
  const locationLine = [
    activeSppg?.address_district ? `KEC. ${activeSppg.address_district.toUpperCase()}` : "",
    formatKabupaten(activeSppg?.address_city),
  ]
    .filter(Boolean)
    .join(", ");

  const totalMasuk = bpk.totalPenerimaan;
  const totalKeluar = bpk.totalPengeluaran;
  const saldoKasAkhir = bpk.saldoAkhirBku;
  const totalPagu = paguBahan + paguOps + paguFasilitas;
  const totalRealisasi = realisasiBahan + realisasiOps + realisasiFasilitas;
  const serapanPct = totalPagu > 0 ? Math.min(100, Math.round((totalRealisasi / totalPagu) * 100)) : 0;

  const handleExportExcelBpk = async () => {
    try {
      const { exportBpkExcelWorkbook } = await import("@/lib/bpk-excel-export");
      exportBpkExcelWorkbook({
        activeSppg,
        activePeriod,
        balances,
        transactions: scopedTransactions,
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

  return (
    <div className="space-y-5">
      <div className="print:hidden space-y-5">
        {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              Keuangan &amp; BPK
            </h2>
            <button
              type="button"
              onClick={() => setShowSaldoModal(true)}
              title="Kelola Saldo Awal Buku BPK"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-150 active:scale-[0.98] ${
                isKasMatch && isBanperMatch
                  ? "border-success/30 bg-lightsuccess text-success hover:bg-success hover:text-white"
                  : "border-warning/40 bg-lightwarning text-warning hover:bg-warning hover:text-white"
              }`}
            >
              <Icon
                icon={isKasMatch && isBanperMatch ? "solar:check-circle-linear" : "solar:danger-triangle-linear"}
                width={14}
                height={14}
              />
              <span>Saldo Awal: {isKasMatch && isBanperMatch ? "Seimbang" : "Perlu Cek"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
              onClick={handleExportExcelBpk}
              className="h-10 sm:h-9"
            >
              Excel BPK
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              startIcon={<Icon icon="solar:add-circle-linear" width={16} height={16} />}
              onClick={() => {
                resetJurnalForm();
                setShowAddJurnal(true);
              }}
              className="h-10 sm:h-9"
            >
              Tambah Transaksi
            </Button>
          </div>
        </div>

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

        {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Saldo Akhir BKU</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
                <Icon icon="solar:wallet-money-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-foreground truncate">
                {formatRupiah(saldoKasAkhir)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums truncate mt-0.5">
                Bank {formatRupiah(bpk.saldoAkhirBank)} · Petty {formatRupiah(bpk.saldoAkhirPetty)}
              </p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Total Pemasukan</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
                <Icon icon="solar:arrow-left-down-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-success truncate">
                {formatRupiah(totalMasuk)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums truncate mt-0.5">
                Saldo Awal {formatRupiah(bpk.saldoAwalBku)}
              </p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Total Pengeluaran</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lighterror text-error shrink-0">
                <Icon icon="solar:arrow-right-up-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-foreground truncate">
                {formatRupiah(totalKeluar)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums truncate mt-0.5">
                Bahan {formatRupiah(realisasiBahan)} · Ops {formatRupiah(realisasiOps)}
              </p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Serapan Anggaran</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
                <Icon icon="solar:pie-chart-2-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-base sm:text-lg font-bold tabular-nums text-foreground">
                  {serapanPct}%
                </p>
                <span className="text-[11px] text-muted-foreground tabular-nums truncate">
                  {scopedTransactions.length.toLocaleString("id-ID")} trx
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    totalRealisasi > totalPagu ? "bg-error" : "bg-primary"
                  }`}
                  style={{ width: `${serapanPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* CLEAN UNDERLINE TAB NAVIGATION */}
        <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "transaksi", label: "Transaksi", icon: "solar:wallet-money-linear", count: scopedTransactions.length },
            { id: "anggaran", label: "Anggaran", icon: "solar:pie-chart-2-linear" },
            { id: "buku_pembantu", label: "Buku Kas & Pembantu", icon: "solar:book-2-linear" },
            { id: "dokumen", label: "Laporan & Dokumen", icon: "solar:document-text-linear" },
          ].map((t) => {
            const active = mainTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMainTab(t.id as typeof mainTab)}
                className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                }`}
              >
                <Icon icon={t.icon} width={16} height={16} />
                <span>{t.label}</span>
                {typeof t.count === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
                      active ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: TRANSAKSI (5 KOLOM SCANNABLE + FILTER CEPAT TIPE)        */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "transaksi" && (() => {
          const filteredJurnal = scopedTransactions
            .filter((t) => {
              const isMutasi = isMutasiKasTransaction(t);
              if (jurnalTypeFilter === "all") return true;
              if (jurnalTypeFilter === "MUTASI") return isMutasi;
              return !isMutasi && t.tipe === jurnalTypeFilter;
            })
            .filter((t) => {
              if (jurnalPosFilter === "all") return true;
              if (jurnalPosFilter === "mutasi_kas") return isMutasiKasTransaction(t);
              return !isMutasiKasTransaction(t) && t.buku_pembantu === jurnalPosFilter;
            })
            .filter((t) =>
              !jurnalSearch.trim()
                ? true
                : t.uraian.toLowerCase().includes(jurnalSearch.toLowerCase()) ||
                  (t.nomor_bukti || "").toLowerCase().includes(jurnalSearch.toLowerCase()) ||
                  (t.penerima_dana || "").toLowerCase().includes(jurnalSearch.toLowerCase())
            );
          const sumDebet = filteredJurnal
            .filter((t) => t.tipe === "MASUK" && !isMutasiKasTransaction(t))
            .reduce((s, t) => s + Number(t.nominal || 0), 0);
          const sumKredit = filteredJurnal
            .filter((t) => t.tipe === "KELUAR" && !isMutasiKasTransaction(t))
            .reduce((s, t) => s + Number(t.nominal || 0), 0);
          const sumMutasi = filteredJurnal
            .filter((t) => isMutasiKasTransaction(t))
            .reduce((s, t) => s + Number(t.nominal || 0), 0);

          return (
            <div className="animate-ui-enter rounded-[7px] border border-border bg-card overflow-hidden">
              {/* Baris Filter Ringkas (Search + Quick Type Pills + Dropdown Pos + Refresh) */}
              <div className="p-3.5 sm:p-4 border-b border-border flex flex-col lg:flex-row lg:flex-nowrap lg:items-center justify-between gap-2.5">
                <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 flex-1 min-w-0">
                  <div className="relative w-full sm:w-52 lg:w-auto lg:flex-1 lg:min-w-[160px] lg:max-w-[240px]">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={jurnalSearch}
                      onChange={(e) => setJurnalSearch(e.target.value)}
                      placeholder="Cari uraian, bukti..."
                      className="h-10 sm:h-9 w-full pl-9 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                    />
                  </div>

                  {/* Quick Type Filter Pills */}
                  <div className="inline-flex shrink-0 rounded-[7px] bg-muted p-0.5 text-xs font-semibold">
                    {[
                      { id: "all", label: "Semua" },
                      { id: "KELUAR", label: "Pengeluaran" },
                      { id: "MASUK", label: "Pemasukan" },
                      { id: "MUTASI", label: "Mutasi" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setJurnalTypeFilter(opt.id as typeof jurnalTypeFilter)}
                        className={`px-2.5 py-1.5 rounded-[5px] whitespace-nowrap transition-all duration-150 ${
                          jurnalTypeFilter === opt.id
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={jurnalPosFilter}
                    onChange={(e) => setJurnalPosFilter(e.target.value)}
                    className="h-10 sm:h-9 w-full sm:w-auto lg:max-w-[190px] shrink-0 rounded-[7px] border border-border bg-background px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary"
                  >
                    <option value="all">Semua Pos Buku</option>
                    <option value="bp_bahan">2120 — Bahan Baku</option>
                    <option value="bp_operasional">2130 — Operasional</option>
                    <option value="bp_fasilitas">2140 — Insentif Fasilitas</option>
                    <option value="banper">2110 — Bantuan Pemerintah</option>
                    <option value="bp_pajak">2150 — Pajak</option>
                    <option value="mutasi_kas">1100 — Mutasi Kas</option>
                  </select>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0 whitespace-nowrap">
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    <strong className="text-foreground">{filteredJurnal.length}</strong> trx
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchAll(true)}
                    title="Muat ulang data keuangan"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border border-border bg-background text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.98]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>

              {/* Tabel Jurnal 5 Kolom Scannable */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 whitespace-nowrap">Tanggal &amp; Bukti</th>
                      <th className="px-4 py-3">Uraian &amp; Penerima</th>
                      <th className="px-4 py-3 whitespace-nowrap">Pos &amp; Akun Kas</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Nominal</th>
                      <th className="px-4 py-3 text-right w-20">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredJurnal.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                          <div className="flex flex-col items-center gap-2">
                            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                              <Icon icon="solar:document-text-linear" width={22} height={22} />
                            </span>
                            <p className="text-sm font-semibold text-foreground">
                              Belum ada transaksi pada filter ini
                            </p>
                            <p className="text-xs text-muted-foreground max-w-sm">
                              Klik <strong>Tambah Transaksi</strong> di kanan atas untuk mencatat kas atau menarik langsung dari Nota PO.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredJurnal.map((t) => {
                        const { kasAkun } = extractTrxMeta(t);
                        const isMutasi = isMutasiKasTransaction(t);
                        const isMasuk = t.tipe === "MASUK";
                        const transferLabel =
                          (t.tipe === "KELUAR" && kasAkun === "bp_bank") ||
                          (t.tipe === "MASUK" && kasAkun === "bp_petty")
                            ? "Bank → Petty"
                            : "Petty → Bank";
                        return (
                          <tr key={t.id} className="hover:bg-lightprimary/25 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap align-top">
                              <p className="font-semibold text-foreground">
                                {formatTanggalIndo(t.tanggal)}
                              </p>
                              <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                                {t.nomor_bukti || "Tanpa No. Bukti"}
                              </p>
                            </td>
                            <td className="px-4 py-3 align-top max-w-[360px]">
                              <p className="font-semibold text-foreground leading-snug">
                                {t.uraian}
                              </p>
                              {t.penerima_dana && (
                                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                                  {t.penerima_dana}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap align-top">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isMutasi ? (
                                  <Badge color="primary" className="text-[11px]">
                                    ⇄ {transferLabel}
                                  </Badge>
                                ) : (
                                  <>
                                    <Badge color="info" className="text-[11px]">
                                      {getBukuPembantuLabel(t.buku_pembantu)}
                                    </Badge>
                                    <span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                      {kasAkun === "bp_bank" ? "Kas Bank" : "Petty Cash"}
                                    </span>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap align-top">
                              <span
                                className={`font-bold tabular-nums text-sm ${
                                  isMutasi
                                    ? "text-primary"
                                    : isMasuk
                                    ? "text-success"
                                    : "text-error"
                                }`}
                              >
                                {isMutasi ? "⇄ " : isMasuk ? "+" : "-"}
                                {formatRupiah(t.nominal)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap align-top">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditTrx(t)}
                                  title="Edit transaksi"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.96]"
                                >
                                  <Icon icon="solar:pen-2-linear" width={16} height={16} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingTrxTarget(t)}
                                  title="Hapus transaksi"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error transition-all duration-150 active:scale-[0.96]"
                                >
                                  <Icon icon="solar:trash-bin-trash-linear" width={16} height={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {filteredJurnal.length > 0 && (
                <div className="px-4 py-3 bg-muted/40 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-muted-foreground font-medium">
                    Ringkasan {filteredJurnal.length} transaksi terfilter
                  </span>
                  <div className="flex flex-wrap items-center gap-4 tabular-nums">
                    <span className="text-muted-foreground">
                      Masuk:{" "}
                      <strong className="text-success">{formatRupiah(sumDebet)}</strong>
                    </span>
                    <span className="text-muted-foreground">
                      Keluar:{" "}
                      <strong className="text-error">{formatRupiah(sumKredit)}</strong>
                    </span>
                    {sumMutasi > 0 && (
                      <span className="text-muted-foreground">
                        Mutasi Kas:{" "}
                        <strong className="text-primary">{formatRupiah(sumMutasi)}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: ANGGARAN 3 POS HARIAN BPK (3 KARTU INTERAKTIF + TABEL)   */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "anggaran" && (() => {
          const totalKecilPeriode = dailyAnggaran.reduce((s, r) => s + r.paketKecil, 0);
          const totalBesarPeriode = dailyAnggaran.reduce((s, r) => s + r.paketBesar, 0);
          const totalPaketPeriode = totalKecilPeriode + totalBesarPeriode;

          const posCards = [
            {
              id: "bahan" as const,
              title: "1. Bahan Baku",
              pagu: paguBahan,
              real: realisasiBahan,
              meta: `${totalKecilPeriode.toLocaleString("id-ID")} Kecil (@Rp8rb) + ${totalBesarPeriode.toLocaleString("id-ID")} Besar (@Rp10rb)`,
            },
            {
              id: "ops" as const,
              title: "2. Operasional",
              pagu: paguOps,
              real: realisasiOps,
              meta: `${totalPaketPeriode.toLocaleString("id-ID")} paket × ${formatRupiah(opsRatePerPorsi)}`,
            },
            {
              id: "fasilitas" as const,
              title: "3. Insentif Fasilitas",
              pagu: paguFasilitas,
              real: realisasiFasilitas,
              meta: `${totalPaketPeriode.toLocaleString("id-ID")} paket × ${formatRupiah(fasilitasRatePerPorsi)}`,
            },
          ];
          const activePos = posCards.find((c) => c.id === anggaranSubTab) || posCards[0];
          const activeSisa = activePos.pagu - activePos.real;

          return (
            <div className="animate-ui-enter rounded-[7px] border border-border bg-card p-5 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Anggaran 3 Pos Harian (Format BPK)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pilih salah satu pos untuk membandingkan RAB vs Aktual harian pada periode aktif.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1.5 rounded-[7px] border border-border bg-background px-2.5 py-1 text-muted-foreground">
                    <span className="text-[11px] font-medium">Ops/Paket</span>
                    <input
                      type="number"
                      value={opsRatePerPorsi}
                      onChange={(e) => setOpsRatePerPorsi(Number(e.target.value))}
                      className="w-20 bg-transparent text-right tabular-nums font-semibold text-foreground outline-none"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 rounded-[7px] border border-border bg-background px-2.5 py-1 text-muted-foreground">
                    <span className="text-[11px] font-medium">Fasilitas/Paket</span>
                    <input
                      type="number"
                      value={fasilitasRatePerPorsi}
                      onChange={(e) => setFasilitasRatePerPorsi(Number(e.target.value))}
                      className="w-20 bg-transparent text-right tabular-nums font-semibold text-foreground outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* 3 Kartu Pos Interaktif Berdampingan */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {posCards.map((c) => {
                  const sisa = c.pagu - c.real;
                  const pct = c.pagu > 0 ? Math.min(100, Math.round((c.real / c.pagu) * 100)) : 0;
                  const selected = anggaranSubTab === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAnggaranSubTab(c.id)}
                      className={`text-left rounded-[7px] border p-4 transition-all duration-150 active:scale-[0.99] space-y-2 ${
                        selected
                          ? "border-primary bg-lightprimary/40 ring-1 ring-primary"
                          : "border-border bg-background hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${selected ? "text-primary" : "text-foreground"}`}>
                          {c.title}
                        </span>
                        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                          Serapan {pct}%
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {formatRupiah(c.pagu)}
                        </span>
                        <span className={`text-xs tabular-nums font-semibold ${sisa >= 0 ? "text-success" : "text-error"}`}>
                          Sisa {formatRupiah(sisa)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${sisa >= 0 ? "bg-primary" : "bg-error"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">{c.meta}</p>
                    </button>
                  );
                })}
              </div>

              {/* Tabel Rincian Harian */}
              <div className="overflow-x-auto rounded-[7px] border border-border">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-3.5 py-2.5">Hari / Tanggal</th>
                      <th className="px-3.5 py-2.5 text-right">Paket Kecil</th>
                      <th className="px-3.5 py-2.5 text-right">Paket Besar</th>
                      <th className="px-3.5 py-2.5 text-right">Total Paket</th>
                      <th className="px-3.5 py-2.5 text-right">RAB {activePos.title}</th>
                      <th className="px-3.5 py-2.5 text-right">Aktual</th>
                      <th className="px-3.5 py-2.5 text-right">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dailyAnggaran.map((row) => {
                      const rabRow =
                        anggaranSubTab === "bahan"
                          ? row.rabBahan
                          : anggaranSubTab === "ops"
                          ? row.rabOps
                          : row.rabFasilitas;
                      const aktRow =
                        anggaranSubTab === "bahan"
                          ? row.aktualBahan
                          : anggaranSubTab === "ops"
                          ? row.aktualOps
                          : row.aktualFasilitas;
                      const selRow = rabRow - aktRow;
                      const isHolidayRow = row.totalPaket === 0;
                      const holidayReason = menuHolidayMap[row.tanggal] || "Libur / 0 penerima aktif";
                      return (
                        <tr
                          key={row.tanggal}
                          className={`transition-colors ${
                            isHolidayRow
                              ? "bg-muted/30 text-muted-foreground"
                              : "hover:bg-lightprimary/25"
                          }`}
                        >
                          <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span>{formatTanggalIndo(row.tanggal)}</span>
                              {isHolidayRow && (
                                <span
                                  title={holidayReason}
                                  className="inline-flex items-center rounded bg-lightwarning px-1.5 py-0.5 text-[11px] font-semibold text-warning"
                                >
                                  Libur
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums">{row.paketKecil.toLocaleString("id-ID")}</td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums">{row.paketBesar.toLocaleString("id-ID")}</td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">{row.totalPaket.toLocaleString("id-ID")}</td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums">{formatRupiah(rabRow)}</td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums text-error">
                            {aktRow > 0 ? formatRupiah(aktRow) : "-"}
                          </td>
                          <td className={`px-3.5 py-2.5 text-right tabular-nums font-semibold ${selRow >= 0 ? "text-success" : "text-error"}`}>
                            {formatRupiah(selRow)}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-muted/50 font-bold">
                      <td className="px-3.5 py-2.5">
                        TOTAL PERIODE ({activeOperationalDays} Hari Aktif
                        {holidayOperationalDays > 0 ? ` · ${holidayOperationalDays} Libur` : ""})
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {dailyAnggaran.reduce((s, r) => s + r.paketKecil, 0).toLocaleString("id-ID")}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {dailyAnggaran.reduce((s, r) => s + r.paketBesar, 0).toLocaleString("id-ID")}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {dailyAnggaran.reduce((s, r) => s + r.totalPaket, 0).toLocaleString("id-ID")}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{formatRupiah(activePos.pagu)}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-error">{formatRupiah(activePos.real)}</td>
                      <td className={`px-3.5 py-2.5 text-right tabular-nums ${activeSisa >= 0 ? "text-success" : "text-error"}`}>
                        {formatRupiah(activeSisa)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: BUKU KAS & PEMBANTU (1-CLICK PILL STRIP + RINGKASAN)     */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "buku_pembantu" && (() => {
          const activeBook = BUKU_PEMBANTU_TABS.find((b) => b.id === bpTab);
          const mutasiNetto = bpLedgerRows.endingSaldo - bpLedgerRows.startSaldo;

          return (
            <div className="animate-ui-enter rounded-[7px] border border-border bg-card overflow-hidden">
              {/* 1-Click Horizontal Book Switcher Strip */}
              <div className="px-4 py-3 border-b border-border flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-muted/30">
                {BUKU_PEMBANTU_TABS.map((b) => {
                  const active = bpTab === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBpTab(b.id)}
                      className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                        active
                          ? "bg-primary text-white shadow-xs"
                          : "bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>

              {/* Book Title + 3-Stat Summary + View/Search Toolbar */}
              <div className="p-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground truncate">
                    {activeBook?.fullTitle || "Buku Kas & Pembantu"}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs tabular-nums">
                    <span className="text-muted-foreground">
                      Saldo Awal: <strong className="text-foreground">{formatRupiah(bpLedgerRows.startSaldo)}</strong>
                    </span>
                    <span className="text-muted-foreground">
                      Mutasi:{" "}
                      <strong className={mutasiNetto >= 0 ? "text-success" : "text-error"}>
                        {mutasiNetto >= 0 ? "+" : ""}
                        {formatRupiah(mutasiNetto)}
                      </strong>
                    </span>
                    <span className="text-muted-foreground">
                      Saldo Akhir: <strong className="text-primary">{formatRupiah(bpLedgerRows.endingSaldo)}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {bpViewMode === "tabel" && (
                    <div className="relative w-full sm:w-56">
                      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={bpSearch}
                        onChange={(e) => setBpSearch(e.target.value)}
                        placeholder="Cari uraian / no. bukti..."
                        className="h-9 w-full pl-9 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                      />
                    </div>
                  )}
                  <div className="inline-flex rounded-[7px] bg-muted p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setBpViewMode("tabel")}
                      className={`px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                        bpViewMode === "tabel" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Tabel
                    </button>
                    <button
                      type="button"
                      onClick={() => setBpViewMode("cetak")}
                      className={`px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                        bpViewMode === "cetak" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Pratinjau Cetak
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
                      Cetak
                    </Button>
                  )}
                </div>
              </div>

              {bpViewMode === "tabel" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        <th className="px-3.5 py-3 w-10 text-center">No</th>
                        <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                        <th className="px-4 py-3 whitespace-nowrap">No. Bukti</th>
                        <th className="px-4 py-3">Uraian</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Debet</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Kredit</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      <tr className="bg-muted/30 font-semibold">
                        <td colSpan={6} className="px-4 py-2.5 text-muted-foreground">
                          SALDO AWAL
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                          {formatRupiah(bpLedgerRows.startSaldo)}
                        </td>
                      </tr>
                      {bpLedgerRows.rows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                            Belum ada mutasi pada buku ini di periode aktif.
                          </td>
                        </tr>
                      ) : (
                        bpLedgerRows.rows.map((r, i) => (
                          <tr key={r.id} className="hover:bg-lightprimary/25 transition-colors">
                            <td className="px-3.5 py-2.5 text-center text-muted-foreground tabular-nums">{i + 1}</td>
                            <td className="px-4 py-2.5 whitespace-nowrap">{formatTanggalIndo(r.tanggal)}</td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">{r.nomor_bukti || "-"}</td>
                            <td className="px-4 py-2.5 font-semibold text-foreground">{r.uraian}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-success whitespace-nowrap">
                              {r.debet > 0 ? formatRupiah(r.debet) : "-"}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-error whitespace-nowrap">
                              {r.kredit > 0 ? formatRupiah(r.kredit) : "-"}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums font-bold text-foreground whitespace-nowrap">
                              {formatRupiah(r.saldo)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 4: PUSAT LAPORAN & DOKUMEN (LAYOUT 2 KOLOM ALA MENU BPK)    */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "dokumen" && (
          <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
            {/* Sidebar Daftar Dokumen BPK */}
            <div className="rounded-[7px] border border-border bg-card p-3 space-y-4 lg:sticky lg:top-[84px]">
              {[
                {
                  group: "Laporan Resmi BPK",
                  items: [
                    { id: "lp_anggaran", label: "LP. Penggunaan Dana (LPA)", icon: "solar:chart-square-linear" },
                    { id: "sp_tanggungjawab", label: "SP Tanggung Jawab (SPTJ)", icon: "solar:shield-check-linear" },
                    { id: "bap_sisadana", label: "BAP Sisa Dana (BAPSD)", icon: "solar:document-medicine-linear" },
                    { id: "catatan_harian", label: "Catatan Pengeluaran Harian", icon: "solar:notebook-linear" },
                    { id: "dafnom", label: "Daftar Nominatif Relawan", icon: "solar:users-group-rounded-linear" },
                  ],
                },
                {
                  group: "Bukti & Harian",
                  items: [
                    { id: "kuitansi", label: "Cetak Kuitansi", icon: "solar:bill-list-linear" },
                    { id: "lpdh", label: "LPDH Harian", icon: "solar:calendar-date-linear" },
                  ],
                },
                {
                  group: "Rekap Periodik",
                  items: [
                    { id: "triwulan", label: "Laporan Triwulan", icon: "solar:calendar-mark-linear" },
                  ],
                },
              ].map((sec) => (
                <div key={sec.group} className="space-y-1">
                  <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {sec.group}
                  </p>
                  {sec.items.map((item) => {
                    const active = activeDoc === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveDoc(item.id as typeof activeDoc)}
                        className={`w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? "bg-primary text-white font-semibold"
                            : "text-foreground hover:bg-lightprimary hover:text-primary"
                        }`}
                      >
                        <Icon icon={item.icon} width={15} height={15} className="shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}

              <div className="pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={handleExportExcelBpk}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white px-3 py-2 text-xs font-semibold text-success transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Unduh Excel BPK (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* Konten Dokumen Aktif */}
            <div className="min-w-0">
              {activeDoc === "kuitansi" || activeDoc === "lpdh" ? (
                <KeuanganLpdhKuitansiSubTab
                  mode={activeDoc}
                  activeSppg={activeSppg}
                  activePeriod={activePeriod}
                  transactions={scopedTransactions}
                  payroll={payroll}
                  lpdhRows={lpdh}
                  onRefresh={() => fetchAll(true)}
                  showToast={showToast}
                />
              ) : activeDoc === "triwulan" ? (
                <KeuanganLaporanSubTab
                  mode="triwulan"
                  activeSppg={activeSppg}
                  activePeriod={activePeriod}
                  periods={periods}
                  balances={effectiveBalances}
                  transactions={scopedTransactions}
                  payroll={payroll}
                  paguBahan={paguBahan}
                  paguOps={paguOps}
                  paguFasilitas={paguFasilitas}
                  realisasiBahan={realisasiBahan}
                  realisasiOps={realisasiOps}
                  realisasiFasilitas={realisasiFasilitas}
                  dailyAnggaran={dailyAnggaran}
                  opsRatePerPorsi={opsRatePerPorsi}
                  fasilitasRatePerPorsi={fasilitasRatePerPorsi}
                  onRefresh={() => fetchAll(true)}
                  showToast={showToast}
                />
              ) : (
                <KeuanganLaporanSubTab
                  mode="laporan"
                  controlledDoc={activeDoc}
                  activeSppg={activeSppg}
                  activePeriod={activePeriod}
                  periods={periods}
                  balances={effectiveBalances}
                  transactions={scopedTransactions}
                  payroll={payroll}
                  paguBahan={paguBahan}
                  paguOps={paguOps}
                  paguFasilitas={paguFasilitas}
                  realisasiBahan={realisasiBahan}
                  realisasiOps={realisasiOps}
                  realisasiFasilitas={realisasiFasilitas}
                  dailyAnggaran={dailyAnggaran}
                  opsRatePerPorsi={opsRatePerPorsi}
                  fasilitasRatePerPorsi={fasilitasRatePerPorsi}
                  onRefresh={() => fetchAll(true)}
                  showToast={showToast}
                />
              )}
            </div>
          </div>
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
      <TransactionModal
        open={showAddJurnal}
        isEditing={Boolean(editingTrxId)}
        saving={savingJurnal}
        form={jurnalForm}
        poList={scopedPoList}
        onChange={setJurnalForm}
        onClose={() => {
          setShowAddJurnal(false);
          resetJurnalForm();
        }}
        onSubmit={handleSaveJurnal}
      />

      <SaldoAwalModal
        open={showSaldoModal}
        saving={savingSaldo}
        bpk={bpk}
        getBal={getBal}
        onOverrideChange={(akun, value) =>
          setSaldoOverrides((prev) => ({ ...prev, [akun]: value }))
        }
        onClose={() => setShowSaldoModal(false)}
        onSubmit={handleSaveSaldoAwal}
      />

      {/* Modal Konfirmasi Hapus Transaksi */}
      <SbModal
        open={Boolean(deletingTrxTarget)}
        onClose={() => !deletingTrx && setDeletingTrxTarget(null)}
        title="Hapus Transaksi Keuangan?"
        subtitle="Pastikan transaksi yang akan dihapus sudah benar"
        widthClassName="max-w-md"
      >
        {deletingTrxTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[7px] border border-error/30 bg-lighterror/60 p-3">
              <Icon
                icon="solar:danger-triangle-bold-duotone"
                width={20}
                height={20}
                className="text-error shrink-0 mt-0.5"
              />
              <p className="text-xs text-foreground leading-relaxed">
                Tindakan ini <strong>tidak dapat dibatalkan</strong> dan akan
                langsung memengaruhi saldo BKU serta Buku Pembantu periode ini.
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-muted/40 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Tanggal</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatTanggalIndo(deletingTrxTarget.tanggal)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Pos Buku</span>
                <span className="font-medium text-foreground">
                  {getBukuPembantuLabel(deletingTrxTarget.buku_pembantu)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-muted-foreground shrink-0">Uraian</span>
                <span className="font-semibold text-foreground text-right break-words">
                  {deletingTrxTarget.uraian}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                <span className="text-muted-foreground">Nominal</span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    deletingTrxTarget.tipe === "MASUK"
                      ? "text-success"
                      : "text-error"
                  }`}
                >
                  {deletingTrxTarget.tipe === "MASUK" ? "+" : "-"}
                  {formatRupiah(deletingTrxTarget.nominal)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                disabled={deletingTrx}
                onClick={() => setDeletingTrxTarget(null)}
                className="h-10 sm:h-9 px-4 rounded-[7px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingTrx}
                onClick={() => void handleConfirmDeleteTrx()}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 px-4 rounded-[7px] bg-error hover:bg-erroremphasis text-xs font-semibold text-white disabled:opacity-50 transition-all duration-150 active:scale-[0.98]"
              >
                <Icon
                  icon={deletingTrx ? "solar:refresh-linear" : "solar:trash-bin-trash-linear"}
                  width={15}
                  height={15}
                  className={deletingTrx ? "animate-spin" : ""}
                />
                <span>{deletingTrx ? "Menghapus..." : "Ya, Hapus Transaksi"}</span>
              </button>
            </div>
          </div>
        )}
      </SbModal>
    </div>
  );
}
