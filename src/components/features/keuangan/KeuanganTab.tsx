"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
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
  type BalanceRow,
  type LpdhRow,
  type PayrollRow,
  type PoSummaryRow,
  type TransactionRow,
} from "./finance-utils";
import { exportBpkExcelWorkbook, type DailyAnggaranRow } from "@/lib/bpk-excel-export";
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
  const [fasilitasRatePerDay, setFasilitasRatePerDay] = useState(6000000);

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
  const [showAddJurnal, setShowAddJurnal] = useState(false);
  const [showSaldoModal, setShowSaldoModal] = useState(false);
  const [savingJurnal, setSavingJurnal] = useState(false);
  const [editingTrxId, setEditingTrxId] = useState<string | null>(null);
  const [scopeByPeriod, setScopeByPeriod] = useState(true);
  const [importingPos, setImportingPos] = useState(false);

  // Active beneficiaries counts for BPK Anggaran (Rp8.000 kecil vs Rp10.000 besar)
  const [kpmCounts, setKpmCounts] = useState<{ kecil: number; besar: number } | null>(null);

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
      }
      const [finRes, poRes, kpmRes, psRes] = await Promise.all([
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
        fetchCachedJson<{ status?: string; data?: Array<Record<string, unknown>> }>("/api/kelompok-penerima-manfaat", { force }).catch(() => null),
        activePeriod?.id
          ? fetchCachedJson<{ status?: string; data?: Record<string, unknown> }>(
              `/api/kelompok-penerima-manfaat/period-state?period_id=${encodeURIComponent(activePeriod.id)}`,
              { force }
            ).catch(() => null)
          : Promise.resolve(null),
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
      if (kpmRes?.status === "success" && Array.isArray(kpmRes.data) && kpmRes.data.length > 0) {
        const ovMap = (psRes?.status === "success" && psRes?.data ? psRes.data : {}) as Record<
          string,
          { is_active?: boolean; porsi_kecil?: number; porsi_besar?: number; guru?: number; balita?: number; bumil?: number; busui?: number }
        >;
        let kecil = 0;
        let besar = 0;
        for (const u of kpmRes.data) {
          const idStr = String(u.id || "");
          const ov = ovMap[idStr] || {};
          if (ov.is_active === false) continue;
          // BPK Rule (Anggaran): Balita + PAUD/TK/RA + SD 1-3 @ Rp8.000; SD 4-6 + SMP + SMA + Guru + Bumil + Busui @ Rp10.000
          kecil += Number(ov.porsi_kecil ?? u.porsi_kecil ?? 0) + Number(ov.balita ?? u.balita ?? 0);
          besar +=
            Number(ov.porsi_besar ?? u.porsi_besar ?? 0) +
            Number(ov.guru ?? u.guru ?? 0) +
            Number(ov.bumil ?? u.bumil ?? 0) +
            Number(ov.busui ?? u.busui ?? 0);
        }
        setKpmCounts({ kecil, besar });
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

  // Use exact per-period Dapur Online initial balances when available for the selected period
  const effectiveBalances = useMemo<BalanceRow[]>(() => {
    if (!scopeByPeriod || !activePeriodKey || !periodBalances[activePeriodKey]) {
      return balances;
    }
    const pb = periodBalances[activePeriodKey];
    const overrideMap: Record<string, number> = {
      bku: Number(pb.bku ?? 0),
      petty: Number(pb.petty ?? 0),
      bank: Number(pb.bank ?? 0),
      banper: Number(pb.banper ?? 0),
    };
    const merged = balances.map((b) =>
      b.akun in overrideMap ? { ...b, saldo_awal: overrideMap[b.akun] } : b
    );
    const existingAkuns = new Set(merged.map((b) => b.akun));
    for (const [akun, val] of Object.entries(overrideMap)) {
      if (!existingAkuns.has(akun)) {
        merged.push({ id: `pb-${akun}`, akun, saldo_awal: val, keterangan: "Periode Dapur Online" });
      }
    }
    return merged;
  }, [balances, periodBalances, scopeByPeriod, activePeriodKey]);

  // Period-scoped transactions (BPK 2-week period)
  const scopedTransactions = useMemo(
    () =>
      scopeByPeriod && activePeriod
        ? filterTransactionsByPeriod(transactions, activePeriod.start_date, activePeriod.end_date)
        : transactions,
    [transactions, scopeByPeriod, activePeriod]
  );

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
  const totalPorsiSppg = dailyPaketKecil + dailyPaketBesar;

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

  const activeDaysInPeriod = Math.max(1, periodDates.length || 10);

  // Daily BPK 3-Pos Anggaran Matrix (RAB vs Aktual per tanggal)
  const dailyAnggaran: DailyAnggaranRow[] = useMemo(() => {
    const rabBahanPerDay = dailyPaketKecil * 8000 + dailyPaketBesar * 10000;
    const rabOpsPerDay = totalPorsiSppg * opsRatePerPorsi;
    const dates = periodDates.length > 0 ? periodDates : [today];

    return dates.map((tgl) => {
      const dayTrx = scopedTransactions.filter(
        (t) => t.tipe === "KELUAR" && (t.tanggal || "").slice(0, 10) === tgl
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
        paketKecil: dailyPaketKecil,
        paketBesar: dailyPaketBesar,
        totalPaket: totalPorsiSppg,
        rabBahan: rabBahanPerDay,
        aktualBahan,
        rabOps: rabOpsPerDay,
        aktualOps,
        rabFasilitas: fasilitasRatePerDay,
        aktualFasilitas,
      };
    });
  }, [
    periodDates,
    today,
    scopedTransactions,
    dailyPaketKecil,
    dailyPaketBesar,
    totalPorsiSppg,
    opsRatePerPorsi,
    fasilitasRatePerDay,
  ]);

  const paguBahan = (dailyPaketKecil * 8000 + dailyPaketBesar * 10000) * activeDaysInPeriod;
  const paguOps = totalPorsiSppg * activeDaysInPeriod * opsRatePerPorsi;
  const paguFasilitas = activeDaysInPeriod * fasilitasRatePerDay;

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

  const handleImportPeriodPos = async () => {
    setImportingPos(true);
    try {
      const start = activePeriod?.start_date?.slice(0, 10);
      const end = activePeriod?.end_date?.slice(0, 10);
      const eligiblePos = poList.filter((po) => {
        if (Number(po.total || 0) <= 0) return false;
        if (activePeriod?.id && po.period_id) return po.period_id === activePeriod.id;
        if (start && end && po.tanggal_po) {
          const d = po.tanggal_po.slice(0, 10);
          return d >= start && d <= end;
        }
        return true;
      });

      if (eligiblePos.length === 0) {
        showToast("Tidak ada Nota PO ditemukan pada periode ini.", "error");
        return;
      }

      const items = eligiblePos.map((po) => {
        const isOps =
          String(po.id_sppg || "").toUpperCase() === "OPERASIONAL" ||
          String(po.jenis || "").toUpperCase() === "OPERASIONAL";
        return {
          sppg_id: activeSppg?.id || null,
          tanggal: (po.tanggal_po || today).slice(0, 10),
          nomor_bukti: po.nomor_po,
          buku_pembantu: isOps ? "bp_operasional" : "bp_bahan",
          tipe: "KELUAR",
          uraian: `${isOps ? "Pembelian Barang Operasional" : "Pembelian Bahan Baku"} - Nota No. ${po.nomor_po} (${po.kepada})`,
          penerima_dana: po.kepada || "",
          nominal: Number(po.total || 0),
          catatan: encodeTrxCatatan("Impor otomatis dari Nota PO", "bp_bank", po.id),
        };
      });

      const res = await fetch("/api/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "batch_transactions", items }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(
          `Impor PO selesai: ${json.inserted} nota ditambahkan (${json.skipped} sudah tercatat).`,
          "success"
        );
        fetchAll(true);
      }
    } catch {
      showToast("Gagal menarik Nota PO ke Transaksi.", "error");
    } finally {
      setImportingPos(false);
    }
  };

  const handleDeleteTrx = async (id: string) => {
    await fetch(`/api/keuangan?id=${id}`, { method: "DELETE" });
    showToast("Transaksi dihapus.", "success");
    fetchAll();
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
        if (t.buku_pembantu === "mutasi_kas") continue;
        mapped.push({ ...t, debet: t.tipe === "MASUK" ? nom : 0, kredit: t.tipe === "KELUAR" ? nom : 0 });
      } else if (bpTab === "bp_bank" || bpTab === "bp_petty") {
        if (t.buku_pembantu === "mutasi_kas") {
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

  const handleExportExcelBpk = () => {
    try {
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
        fasilitasRatePerDay,
      });
      showToast("Workbook Excel Format BPK (.xlsx, 14 Sheet) berhasil diunduh!", "success");
    } catch {
      showToast("Gagal mengekspor Excel BPK.", "error");
    }
  };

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

        {/* 4 COMPACT PASTEL KPI CARDS (TailwindAdmin Executive Finance) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-primary">Saldo Akhir BKU</p>
              <h4 className="text-base font-bold font-mono text-primary mt-0.5 truncate">
                {formatRupiah(saldoKasAkhir)}
              </h4>
              <p className="text-[10px] text-primary/80 truncate mt-0.5">
                Bank {formatRupiah(bpk.saldoAkhirBank)} • Petty {formatRupiah(bpk.saldoAkhirPetty)}
              </p>
            </div>
            <Icon icon="solar:wallet-money-linear" width={24} height={24} className="text-primary opacity-80 shrink-0" />
          </div>

          <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-success">Total Penerimaan</p>
              <h4 className="text-base font-bold font-mono text-success mt-0.5 truncate">
                {formatRupiah(totalMasuk)}
              </h4>
              <p className="text-[10px] text-success/80 truncate mt-0.5">
                Saldo Awal {formatRupiah(bpk.saldoAwalBku)}
              </p>
            </div>
            <Icon icon="solar:arrow-left-down-linear" width={24} height={24} className="text-success opacity-80 shrink-0" />
          </div>

          <div className="rounded-[7px] bg-lighterror px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-error">Total Pengeluaran</p>
              <h4 className="text-base font-bold font-mono text-error mt-0.5 truncate">
                {formatRupiah(totalKeluar)}
              </h4>
              <p className="text-[10px] text-error/80 truncate mt-0.5">
                Bahan {formatRupiah(realisasiBahan)} • Ops {formatRupiah(realisasiOps)}
              </p>
            </div>
            <Icon icon="solar:arrow-right-up-linear" width={24} height={24} className="text-error opacity-80 shrink-0" />
          </div>

          <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-secondary">Transaksi &amp; Balance</p>
              <h4 className="text-base font-bold text-secondary mt-0.5 truncate">
                {scopedTransactions.length.toLocaleString("id-ID")} Transaksi
              </h4>
              <p className="text-[10px] text-secondary/80 truncate mt-0.5">
                {isKasMatch && isBanperMatch ? "Cek Saldo BPK: Seimbang" : "Perlu cek Saldo Awal"}
              </p>
            </div>
            <Icon icon="solar:book-2-linear" width={24} height={24} className="text-secondary opacity-80 shrink-0" />
          </div>
        </div>

        {/* UNIFIED 4-TAB FLAT NAVIGATION BAR */}
        <div className="rounded-[7px] border border-border bg-card px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-md bg-muted p-1 gap-1">
            {[
              { id: "transaksi", label: "Transaksi", icon: "solar:wallet-money-linear" },
              { id: "anggaran", label: "Anggaran", icon: "solar:pie-chart-2-linear" },
              { id: "buku_pembantu", label: "Buku Kas & Pembantu", icon: "solar:book-2-linear" },
              { id: "dokumen", label: "Laporan & Dokumen", icon: "solar:document-text-linear" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMainTab(t.id as typeof mainTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold transition-colors ${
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activePeriod && (
              <button
                type="button"
                onClick={() => setScopeByPeriod((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold border transition-colors ${
                  scopeByPeriod
                    ? "bg-lightprimary border-primary/30 text-primary"
                    : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
                title="Klik untuk beralih antara filter Periode Aktif atau Semua Periode"
              >
                <Icon icon="solar:calendar-linear" width={13} height={13} />
                <span>{scopeByPeriod ? activePeriod.name : "Semua Periode"}</span>
              </button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
              onClick={handleExportExcelBpk}
            >
              Excel BPK (.xlsx)
            </Button>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: TRANSAKSI (0 SUB-TAB, SALDO AWAL & INPUT VIA MODAL)      */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "transaksi" && (() => {
          const filteredJurnal = scopedTransactions
            .filter((t) => (jurnalPosFilter === "all" ? true : t.buku_pembantu === jurnalPosFilter))
            .filter((t) =>
              !jurnalSearch.trim()
                ? true
                : t.uraian.toLowerCase().includes(jurnalSearch.toLowerCase()) ||
                  (t.nomor_bukti || "").toLowerCase().includes(jurnalSearch.toLowerCase()) ||
                  (t.penerima_dana || "").toLowerCase().includes(jurnalSearch.toLowerCase())
            );
          const sumDebet = filteredJurnal
            .filter((t) => t.tipe === "MASUK")
            .reduce((s, t) => s + Number(t.nominal || 0), 0);
          const sumKredit = filteredJurnal
            .filter((t) => t.tipe === "KELUAR")
            .reduce((s, t) => s + Number(t.nominal || 0), 0);

          return (
            <ComponentCard
              title="Jurnal Transaksi Keuangan"
              desc="Satu sumber pencatatan kas & bank yang otomatis mengalir ke BKU, Buku Pembantu, dan Laporan BPK."
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSaldoModal(true)}
                    className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors ${
                      isKasMatch && isBanperMatch
                        ? "border-success/30 bg-lightsuccess text-success hover:bg-success hover:text-white"
                        : "border-warning/40 bg-lightwarning text-warning hover:bg-warning hover:text-white"
                    }`}
                  >
                    <Icon icon="solar:wallet-money-linear" width={15} height={15} />
                    <span>Saldo Awal BPK</span>
                    <span className="text-[10px] opacity-90">
                      ({isKasMatch && isBanperMatch ? "Seimbang" : "Selisih"})
                    </span>
                  </button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={importingPos}
                    startIcon={<RefreshCw className={`w-3.5 h-3.5 ${importingPos ? "animate-spin" : ""}`} />}
                    onClick={handleImportPeriodPos}
                  >
                    {importingPos ? "Menarik PO..." : "Tarik Nota PO"}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    startIcon={<Plus className="w-4 h-4" />}
                    onClick={() => {
                      resetJurnalForm();
                      setShowAddJurnal(true);
                    }}
                  >
                    Tambah Transaksi
                  </Button>
                </div>
              }
            >
              <div className="space-y-4">
                {/* Baris Filter Ringkas (Search + Dropdown Pos + Refresh) */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={jurnalSearch}
                        onChange={(e) => setJurnalSearch(e.target.value)}
                        placeholder="Cari uraian, no. bukti, supplier..."
                        className="h-9 w-full pl-9 pr-3 rounded-md border border-border bg-transparent text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <select
                      value={jurnalPosFilter}
                      onChange={(e) => setJurnalPosFilter(e.target.value)}
                      className="h-9 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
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
                  <button
                    type="button"
                    onClick={() => void fetchAll(true)}
                    title="Muat ulang data keuangan"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {/* Tabel Jurnal Profesional */}
                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                        <th className="px-3.5 py-3">Tanggal</th>
                        <th className="px-3.5 py-3">No. Bukti</th>
                        <th className="px-3.5 py-3">Uraian Transaksi</th>
                        <th className="px-3.5 py-3">Pos &amp; Kas</th>
                        <th className="px-3.5 py-3 text-right">Debet (Masuk)</th>
                        <th className="px-3.5 py-3 text-right">Kredit (Keluar)</th>
                        <th className="px-3.5 py-3 text-right w-20">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredJurnal.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                            <div className="flex flex-col items-center gap-2">
                              <Icon icon="solar:document-text-linear" width={28} height={28} className="opacity-50" />
                              <p className="text-xs font-medium text-foreground">
                                Belum ada transaksi pada filter ini
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Klik <strong>Tambah Transaksi</strong> atau <strong>Tarik Nota PO</strong> untuk mulai mencatat pembukuan.
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredJurnal.map((t) => {
                          const { kasAkun } = extractTrxMeta(t);
                          return (
                            <tr key={t.id} className="hover:bg-lightprimary/30 transition-colors">
                              <td className="px-3.5 py-2.5 whitespace-nowrap text-muted-foreground">
                                {formatTanggalIndo(t.tanggal)}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-[11px] whitespace-nowrap">
                                {t.nomor_bukti || "-"}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <p className="font-semibold text-foreground leading-snug">{t.uraian}</p>
                                {t.penerima_dana && (
                                  <p className="text-[11px] text-muted-foreground mt-0.5">{t.penerima_dana}</p>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <div className="flex flex-col gap-1 items-start">
                                  <Badge color="info" className="text-[10px]">
                                    {getBukuPembantuLabel(t.buku_pembantu)}
                                  </Badge>
                                  <span className="text-[10px] font-medium text-muted-foreground">
                                    {kasAkun === "bp_bank" ? "Kas di Bank" : "Petty Cash"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-success whitespace-nowrap">
                                {t.tipe === "MASUK" ? formatRupiah(t.nominal) : "-"}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-error whitespace-nowrap">
                                {t.tipe === "KELUAR" ? formatRupiah(t.nominal) : "-"}
                              </td>
                              <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleEditTrx(t)}
                                    title="Edit transaksi"
                                    className="p-1.5 rounded-md border border-border text-primary hover:bg-lightprimary transition-colors"
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTrx(t.id)}
                                    title="Hapus transaksi"
                                    className="p-1.5 rounded-md border border-border text-error hover:bg-lighterror transition-colors"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {filteredJurnal.length > 0 && (
                      <tfoot>
                        <tr className="bg-muted/50 border-t border-border font-bold">
                          <td colSpan={4} className="px-3.5 py-2.5 text-right text-[11px] uppercase text-muted-foreground">
                            Total ({filteredJurnal.length} transaksi)
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-success whitespace-nowrap">
                            {formatRupiah(sumDebet)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-error whitespace-nowrap">
                            {formatRupiah(sumKredit)}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            </ComponentCard>
          );
        })()}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: ANGGARAN 3 POS HARIAN BPK (0 SUB-TAB, 3 KARTU INTERAKTIF)*/}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "anggaran" && (() => {
          const posCards = [
            {
              id: "bahan" as const,
              title: "1. Bahan Baku",
              pagu: paguBahan,
              real: realisasiBahan,
              meta: `${dailyPaketKecil} Kecil (@Rp8rb) + ${dailyPaketBesar} Besar (@Rp10rb)`,
            },
            {
              id: "ops" as const,
              title: "2. Operasional",
              pagu: paguOps,
              real: realisasiOps,
              meta: `${totalPorsiSppg} paket × ${formatRupiah(opsRatePerPorsi)}/hari`,
            },
            {
              id: "fasilitas" as const,
              title: "3. Insentif Fasilitas",
              pagu: paguFasilitas,
              real: realisasiFasilitas,
              meta: `${activeDaysInPeriod} hari × ${formatRupiah(fasilitasRatePerDay)}/hari`,
            },
          ];
          const activePos = posCards.find((c) => c.id === anggaranSubTab) || posCards[0];
          const activeSisa = activePos.pagu - activePos.real;

          return (
            <ComponentCard
              title="Anggaran 3 Pos Harian (Format BPK)"
              desc="Klik salah satu kartu pos di bawah untuk melihat rincian RAB vs Aktual harian pada periode aktif."
              actions={
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span>Ops/Paket:</span>
                    <input
                      type="number"
                      value={opsRatePerPorsi}
                      onChange={(e) => setOpsRatePerPorsi(Number(e.target.value))}
                      className="w-24 h-8 rounded-md border border-border bg-card px-2 font-mono font-semibold text-foreground"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span>Fasilitas/Hari:</span>
                    <input
                      type="number"
                      value={fasilitasRatePerDay}
                      onChange={(e) => setFasilitasRatePerDay(Number(e.target.value))}
                      className="w-32 h-8 rounded-md border border-border bg-card px-2 font-mono font-semibold text-foreground"
                    />
                  </label>
                </div>
              }
            >
              <div className="space-y-4">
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
                        className={`text-left rounded-[7px] border p-4 transition-all space-y-2 ${
                          selected
                            ? "border-primary bg-lightprimary/50 ring-1 ring-primary"
                            : "border-border bg-card hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${selected ? "text-primary" : "text-foreground"}`}>
                            {c.title}
                          </span>
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            Serapan {pct}%
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-base font-bold font-mono text-foreground">
                            {formatRupiah(c.pagu)}
                          </span>
                          <span className={`text-xs font-mono font-semibold ${sisa >= 0 ? "text-success" : "text-error"}`}>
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
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                        <th className="px-3 py-2.5">Hari / Tanggal</th>
                        <th className="px-3 py-2.5 text-right">Paket Kecil</th>
                        <th className="px-3 py-2.5 text-right">Paket Besar</th>
                        <th className="px-3 py-2.5 text-right">Total Paket</th>
                        <th className="px-3 py-2.5 text-right">RAB {activePos.title}</th>
                        <th className="px-3 py-2.5 text-right">Aktual</th>
                        <th className="px-3 py-2.5 text-right">Selisih</th>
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
                        return (
                          <tr key={row.tanggal} className="hover:bg-lightprimary/30">
                            <td className="px-3 py-2 font-medium whitespace-nowrap">
                              {formatTanggalIndo(row.tanggal)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">{row.paketKecil}</td>
                            <td className="px-3 py-2 text-right font-mono">{row.paketBesar}</td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">{row.totalPaket}</td>
                            <td className="px-3 py-2 text-right font-mono">{formatRupiah(rabRow)}</td>
                            <td className="px-3 py-2 text-right font-mono text-error-600">
                              {aktRow > 0 ? formatRupiah(aktRow) : "-"}
                            </td>
                            <td className={`px-3 py-2 text-right font-mono font-semibold ${selRow >= 0 ? "text-success" : "text-error"}`}>
                              {formatRupiah(selRow)}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-muted/50 font-bold">
                        <td className="px-3 py-2.5">TOTAL PERIODE ({dailyAnggaran.length} Hari)</td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {dailyAnggaran.reduce((s, r) => s + r.paketKecil, 0).toLocaleString("id-ID")}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {dailyAnggaran.reduce((s, r) => s + r.paketBesar, 0).toLocaleString("id-ID")}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {dailyAnggaran.reduce((s, r) => s + r.totalPaket, 0).toLocaleString("id-ID")}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatRupiah(activePos.pagu)}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-error-600">{formatRupiah(activePos.real)}</td>
                        <td className={`px-3 py-2.5 text-right font-mono ${activeSisa >= 0 ? "text-success" : "text-error"}`}>
                          {formatRupiah(activeSisa)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </ComponentCard>
          );
        })()}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: BUKU KAS & PEMBANTU (1 TOOLBAR TUNGGAL, DROPDOWN BUKU)   */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "buku_pembantu" && (
          <ComponentCard
            title={BUKU_PEMBANTU_TABS.find((b) => b.id === bpTab)?.fullTitle || "Buku Kas & Pembantu"}
            desc={`Saldo Awal: ${formatRupiah(bpLedgerRows.startSaldo)}  •  Saldo Akhir: ${formatRupiah(bpLedgerRows.endingSaldo)}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md bg-muted p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setBpViewMode("tabel")}
                    className={`px-3 py-1.5 rounded ${
                      bpViewMode === "tabel" ? "bg-primary text-white" : "text-muted-foreground"
                    }`}
                  >
                    Tabel
                  </button>
                  <button
                    type="button"
                    onClick={() => setBpViewMode("cetak")}
                    className={`px-3 py-1.5 rounded ${
                      bpViewMode === "cetak" ? "bg-primary text-white" : "text-muted-foreground"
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
            }
          >
            {/* 1-Line Clean Toolbar: Dropdown Buku + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <select
                value={bpTab}
                onChange={(e) => setBpTab(e.target.value)}
                className="h-9 w-full sm:w-80 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
              >
                {BUKU_PEMBANTU_TABS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} — {b.fullTitle}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bpSearch}
                  onChange={(e) => setBpSearch(e.target.value)}
                  placeholder="Cari uraian / no. bukti..."
                  className="h-9 w-full pl-9 pr-3 rounded-md border border-border bg-transparent text-xs outline-none focus:border-primary"
                />
              </div>
            </div>

            {bpViewMode === "tabel" && (
              <div className="overflow-x-auto rounded-[7px] border border-border">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                      <th className="px-3 py-3 w-10">No</th>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">No. Bukti</th>
                      <th className="px-4 py-3">Uraian</th>
                      <th className="px-4 py-3 text-right">Debet</th>
                      <th className="px-4 py-3 text-right">Kredit</th>
                      <th className="px-4 py-3 text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    <tr className="bg-muted/30 font-semibold">
                      <td colSpan={6} className="px-4 py-2 text-muted-foreground">
                        SALDO AWAL
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">
                        {formatRupiah(bpLedgerRows.startSaldo)}
                      </td>
                    </tr>
                    {bpLedgerRows.rows.map((r, i) => (
                      <tr key={r.id} className="hover:bg-lightprimary/30">
                        <td className="px-3 py-2.5 text-center">{i + 1}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">{formatTanggalIndo(r.tanggal)}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{r.nomor_bukti || "-"}</td>
                        <td className="px-4 py-2.5 font-semibold">{r.uraian}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-success">
                          {r.debet > 0 ? formatRupiah(r.debet) : "-"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-error">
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
                  <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                  fasilitasRatePerDay={fasilitasRatePerDay}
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
                  fasilitasRatePerDay={fasilitasRatePerDay}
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
        poList={poList}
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
    </div>
  );
}
