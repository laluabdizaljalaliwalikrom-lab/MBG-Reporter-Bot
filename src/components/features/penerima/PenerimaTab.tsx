"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  Copy,
  Download,
  Edit,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { usePeriod } from "@/context/PeriodContext";
import type { BeneficiaryData, KelompokData } from "@/types/penerima";
import type { SppgData } from "@/types/sppg";
import { KELOMPOK_JENIS_DAPUR_ONLINE } from "@/lib/penerima-options";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import SbTable from "@/components/ui/SbTable";
import SbCard from "@/components/ui/SbCard";
import Badge from "@/components/ui/Badge";

interface PenerimaTabProps {
  beneficiaryView: "kelompok" | "individu";
  setBeneficiaryView: (value: "kelompok" | "individu") => void;
  kelompokFilterSppg: string;
  setKelompokFilterSppg: (value: string) => void;
  sppgList: SppgData[];
  loadingKelompok: boolean;
  kelompokList: KelompokData[];
  handleEditKelompok: (value: KelompokData) => void;
  handleDeleteKelompok: (id: string) => void;
  onAddKelompok: () => void;
  onOpenKpmImport: () => void;
  onRefreshKelompok?: () => void;
  loadingBeneficiary: boolean;
  beneficiaryList: BeneficiaryData[];
  beneficiarySearch: string;
  setBeneficiarySearch: (value: string) => void;
  beneficiaryFilterSppg: string;
  setBeneficiaryFilterSppg: (value: string) => void;
  beneficiaryFilterKategori: string;
  setBeneficiaryFilterKategori: (value: string) => void;
  beneficiaryFilterStatus: string;
  setBeneficiaryFilterStatus: (value: string) => void;
  onFetchBeneficiary: () => void;
  onAddBeneficiary: () => void;
  onEditBeneficiary: (value: BeneficiaryData) => void;
  onDeleteBeneficiary: (id: string) => void;

  setKelompokForm: (value: KelompokData) => void;
  setEditingKelompokId: (value: string | null) => void;
  setShowKelompokModal: (value: boolean) => void;
  setKpmImportSppgId: (value: string) => void;
  setShowKpmImportModal: (value: boolean) => void;
  setBeneficiaryForm: (value: BeneficiaryData) => void;
  setEditingBeneficiaryId: (value: string | null) => void;
  setShowBeneficiaryModal: (value: boolean) => void;
  setImportSppgId: (value: string) => void;
  setImportKelompokId: (value: string) => void;
  setImportAutoCreate: (value: boolean) => void;
  setShowImportModal: (value: boolean) => void;
  handleDownloadTemplate: () => void;
  fetchBeneficiaryList: () => void;
}

export default function PenerimaTab(props: PenerimaTabProps) {
  const {
    beneficiaryView,
    setBeneficiaryView,
    kelompokFilterSppg,
    sppgList,
    loadingKelompok,
    kelompokList,
    handleEditKelompok,
    handleDeleteKelompok,
    loadingBeneficiary,
    beneficiaryList,
    beneficiarySearch,
    setBeneficiarySearch,
    beneficiaryFilterKategori,
    setBeneficiaryFilterKategori,
    beneficiaryFilterStatus,
    setBeneficiaryFilterStatus,
    onEditBeneficiary: handleEditBeneficiary,
    onDeleteBeneficiary: handleDeleteBeneficiary,
  } = props;

  const {
    setKelompokForm,
    setEditingKelompokId,
    setShowKelompokModal,
    setKpmImportSppgId,
    setShowKpmImportModal,
    setBeneficiaryForm,
    setEditingBeneficiaryId,
    setShowBeneficiaryModal,
    setImportSppgId,
    setImportKelompokId,
    setImportAutoCreate,
    setShowImportModal,
    handleDownloadTemplate,
    fetchBeneficiaryList,
    onRefreshKelompok,
  } = props;

  const { activePeriod, periods } = usePeriod();
  const [kelompokSearch, setKelompokSearch] = useState("");
  const [kelompokFilterJenis, setKelompokFilterJenis] = useState("");
  const [kelompokFilterActive, setKelompokFilterActive] = useState<"all" | "on" | "off">("all");
  const [syncingDapurOnline, setSyncingDapurOnline] = useState(false);
  const [periodOverrides, setPeriodOverrides] = useState<Record<string, Partial<KelompokData>>>({});
  const [copySourcePeriodId, setCopySourcePeriodId] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const activePeriodId = activePeriod?.id || "";

  useEffect(() => {
    if (!activePeriodId) return;
    let cancelled = false;
    fetch(`/api/kelompok-penerima-manfaat/period-state?period_id=${encodeURIComponent(activePeriodId)}`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json.status === "success" && json.data) {
          setPeriodOverrides(json.data);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [activePeriodId]);

  const periodKelompokList = useMemo(
    () =>
      (kelompokList || []).map((k) => {
        const ov = k.id ? periodOverrides[k.id] : undefined;
        return {
          ...k,
          ...(ov || {}),
          is_active: ov?.is_active !== undefined ? Boolean(ov.is_active) : k.is_active !== false,
        };
      }),
    [kelompokList, periodOverrides]
  );

  // Hitung jumlah individu terdaftar per kelompok
  const individuCountByKelompok = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of beneficiaryList || []) {
      if (b.kelompok_id) {
        map.set(b.kelompok_id, (map.get(b.kelompok_id) || 0) + 1);
      }
    }
    return map;
  }, [beneficiaryList]);

  const filteredKelompok = periodKelompokList.filter((k) => {
    const matchSearch =
      !kelompokSearch.trim() ||
      k.nama_kelompok.toLowerCase().includes(kelompokSearch.toLowerCase()) ||
      (k.nama_kader || "").toLowerCase().includes(kelompokSearch.toLowerCase());
    const matchJenis = !kelompokFilterJenis || k.jenis === kelompokFilterJenis || k.kategori === kelompokFilterJenis;
    const isOn = k.is_active !== false;
    const matchStatus =
      kelompokFilterActive === "all" ||
      (kelompokFilterActive === "on" && isOn) ||
      (kelompokFilterActive === "off" && !isOn);
    return matchSearch && matchJenis && matchStatus;
  });

  const activeUnitCount = periodKelompokList.filter((k) => k.is_active !== false).length;
  const offUnitCount = periodKelompokList.length - activeUnitCount;

  // Rekap total dari unit yang statusnya ON (pada seluruh unit periode agar selalu akurat meski sedang difilter)
  const kelompokSummary = useMemo(() => {
    return periodKelompokList.reduce(
      (acc, k) => {
        const totalRow =
          (Number(k.porsi_kecil) || 0) +
          (Number(k.porsi_besar) || 0) +
          (Number(k.guru) || 0) +
          (Number(k.balita) || 0) +
          (Number(k.bumil) || 0) +
          (Number(k.busui) || 0) +
          (Number(k.lainnya) || 0);
        acc.totalKapasitas += totalRow;
        if (k.is_active === false) return acc;
        acc.kecil += Number(k.porsi_kecil) || 0;
        acc.besar += Number(k.porsi_besar) || 0;
        acc.guru += Number(k.guru) || 0;
        acc.balita += Number(k.balita) || 0;
        acc.bumil += Number(k.bumil) || 0;
        acc.busui += Number(k.busui) || 0;
        acc.lainnya += Number(k.lainnya) || 0;
        acc.totalAktif += totalRow;
        return acc;
      },
      { kecil: 0, besar: 0, guru: 0, balita: 0, bumil: 0, busui: 0, lainnya: 0, totalAktif: 0, totalKapasitas: 0 }
    );
  }, [periodKelompokList]);

  // Rekap per jenjang/kategori (unit ON)
  const kategoriRecap = useMemo(() => {
    const keys = ["PAUD/TK/RA", "SD/MI", "SMP/MTs", "SMA/MA/SMK", "Posyandu"];
    return keys.map((jenis) => {
      const matched = periodKelompokList.filter((k) => (k.jenis || k.kategori) === jenis);
      const activeMatched = matched.filter((k) => k.is_active !== false);
      const totalPorsi = activeMatched.reduce(
        (s, k) =>
          s +
          (Number(k.porsi_kecil) || 0) +
          (Number(k.porsi_besar) || 0) +
          (Number(k.guru) || 0) +
          (Number(k.balita) || 0) +
          (Number(k.bumil) || 0) +
          (Number(k.busui) || 0) +
          (Number(k.lainnya) || 0),
        0
      );
      return { jenis, activeCount: activeMatched.length, totalCount: matched.length, totalPorsi };
    });
  }, [periodKelompokList]);

  const handleExportRecapCsv = () => {
    const activeRows = periodKelompokList.filter((k) => k.is_active !== false);
    const headers = ["Kode", "Nama Unit", "Kategori", "P.Kecil", "P.Besar", "Guru", "Balita", "Bumil", "Busui", "Total", "PIC", "Telepon"];
    const lines = [
      headers.join(","),
      ...activeRows.map((k) => {
        const tot =
          (Number(k.porsi_kecil) || 0) +
          (Number(k.porsi_besar) || 0) +
          (Number(k.guru) || 0) +
          (Number(k.balita) || 0) +
          (Number(k.bumil) || 0) +
          (Number(k.busui) || 0) +
          (Number(k.lainnya) || 0);
        return [
          `"${k.kode || ""}"`,
          `"${(k.nama_kelompok || "").replace(/"/g, '""')}"`,
          `"${k.jenis || k.kategori || ""}"`,
          k.porsi_kecil || 0,
          k.porsi_besar || 0,
          k.guru || 0,
          k.balita || 0,
          k.bumil || 0,
          k.busui || 0,
          tot,
          `"${(k.nama_kader || "").replace(/"/g, '""')}"`,
          `"${k.telepon || ""}"`,
        ].join(",");
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-penerima-${activePeriod?.name?.replace(/\s+/g, "_") || "periode"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleKelompokActive = async (k: KelompokData) => {
    if (!k.id) return;
    if (!activePeriodId) {
      alert("Pilih periode aktif terlebih dahulu di header.");
      return;
    }
    const nextActive = k.is_active === false;
    setTogglingId(k.id);
    try {
      const res = await fetch("/api/kelompok-penerima-manfaat/period-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: activePeriodId,
          kelompok_id: k.id,
          is_active: nextActive,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        setPeriodOverrides(json.data);
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleBulkToggle = async (nextActive: boolean) => {
    if (!activePeriodId) return;
    const ids = filteredKelompok.map((k) => k.id).filter(Boolean) as string[];
    if (ids.length === 0) return;
    const res = await fetch("/api/kelompok-penerima-manfaat/period-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "bulk_toggle",
        period_id: activePeriodId,
        is_active: nextActive,
        kelompok_ids: ids,
      }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success" && json.data) {
      setPeriodOverrides(json.data);
    }
  };

  const handleCopyFromPeriod = async () => {
    if (!activePeriodId || !copySourcePeriodId) return;
    const res = await fetch("/api/kelompok-penerima-manfaat/period-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "copy_from_period",
        source_period_id: copySourcePeriodId,
        target_period_id: activePeriodId,
      }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success" && json.data) {
      setPeriodOverrides(json.data);
    }
  };

  const handleSyncDapurOnline = async () => {
    const targetSppgId = kelompokFilterSppg || sppgList[0]?.id;
    if (!targetSppgId) {
      alert("Pilih atau tambahkan data SPPG terlebih dahulu!");
      return;
    }
    setSyncingDapurOnline(true);
    try {
      const res = await fetch("/api/kelompok-penerima-manfaat/sync-dapur-online", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sppg_id: targetSppgId }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        onRefreshKelompok?.();
      } else {
        alert(json.message || "Gagal menyinkronkan data Dapur Online.");
      }
    } catch {
      alert("Gagal menghubungi server untuk sinkronisasi.");
    } finally {
      setSyncingDapurOnline(false);
    }
  };

  const totalBeneficiaries = (beneficiaryList || []).length;
  const aktifCount = (beneficiaryList || []).filter((b) => b.status === "Aktif").length;
  const nonaktifCount = totalBeneficiaries - aktifCount;

  return (
    <div className="space-y-4">
      <PageBreadCrumb pageTitle="Penerima Manfaat" />

      {/* Unified Navigation & Period ON/OFF Bar */}
      <div className="rounded-[7px] border border-border bg-card px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-md bg-muted p-1 self-start">
          <button
            type="button"
            onClick={() => setBeneficiaryView("kelompok")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              beneficiaryView === "kelompok"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon icon="solar:buildings-2-linear" width={15} height={15} />
            <span>Unit &amp; Kelompok</span>
          </button>
          <button
            type="button"
            onClick={() => setBeneficiaryView("individu")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              beneficiaryView === "individu"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon icon="solar:users-group-rounded-linear" width={15} height={15} />
            <span>Data Individu</span>
          </button>
        </div>

        {beneficiaryView === "kelompok" && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-lightprimary px-2.5 py-1 text-[11px] font-medium text-primary">
              <Icon icon="solar:calendar-linear" width={13} height={13} />
              {activePeriod?.name || "Belum dipilih"}
            </span>
            <span className="rounded-full bg-lightsuccess px-2 py-0.5 text-[11px] font-semibold text-success">
              {activeUnitCount} ON
            </span>
            {offUnitCount > 0 && (
              <span className="rounded-full bg-lightwarning px-2 py-0.5 text-[11px] font-semibold text-warning">
                {offUnitCount} Libur
              </span>
            )}
            {periods.length > 1 && (
              <div className="flex items-center gap-1">
                <select
                  value={copySourcePeriodId}
                  onChange={(e) => setCopySourcePeriodId(e.target.value)}
                  className="h-8 rounded-md border border-border bg-transparent px-2 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="">Salin periode...</option>
                  {periods
                    .filter((p) => p.id !== activePeriodId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!copySourcePeriodId}
                  onClick={handleCopyFromPeriod}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-2.5 text-xs font-medium text-foreground transition-colors disabled:opacity-40"
                >
                  <Copy size={12} /> Salin
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => handleBulkToggle(true)}
              className="h-8 px-2.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white text-success text-xs font-medium transition-colors"
            >
              ON Semua
            </button>
            <button
              type="button"
              onClick={() => handleBulkToggle(false)}
              className="h-8 px-2.5 rounded-md bg-lightwarning hover:bg-warning hover:text-white text-warning text-xs font-medium transition-colors"
            >
              OFF Semua
            </button>
          </div>
        )}
      </div>

      {beneficiaryView === "kelompok" && (
        <div className="space-y-4">
          {/* 4 COMPACT PASTEL KPI CARDS */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-primary">Total Ompreng Aktif (ON)</p>
                <h4 className="text-lg font-semibold text-primary mt-0.5">
                  {kelompokSummary.totalAktif.toLocaleString("id-ID")}
                </h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                  {offUnitCount > 0
                    ? `-${(kelompokSummary.totalKapasitas - kelompokSummary.totalAktif).toLocaleString("id-ID")} porsi libur`
                    : "100% unit aktif"}
                </p>
              </div>
              <Icon icon="solar:bowl-spoon-linear" width={26} height={26} className="text-primary opacity-80 shrink-0" />
            </div>

            <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-success">Total Porsi Kecil (BGN)</p>
                <h4 className="text-lg font-semibold text-success mt-0.5">
                  {(kelompokSummary.kecil + kelompokSummary.balita).toLocaleString("id-ID")}
                </h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                  Sekolah {kelompokSummary.kecil} &middot; Balita {kelompokSummary.balita}
                </p>
              </div>
              <Icon icon="solar:cup-hot-linear" width={26} height={26} className="text-success opacity-80 shrink-0" />
            </div>

            <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-secondary">Total Porsi Besar (BGN)</p>
                <h4 className="text-lg font-semibold text-secondary mt-0.5">
                  {(kelompokSummary.besar + kelompokSummary.guru + kelompokSummary.bumil + kelompokSummary.busui).toLocaleString("id-ID")}
                </h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                  Siswa {kelompokSummary.besar} &middot; Guru {kelompokSummary.guru} &middot; B3 {kelompokSummary.bumil + kelompokSummary.busui}
                </p>
              </div>
              <Icon icon="solar:users-group-rounded-linear" width={26} height={26} className="text-secondary opacity-80 shrink-0" />
            </div>

            <div className="rounded-[7px] bg-lightwarning px-4 py-3 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-warning">Unit Operasional</p>
                <h4 className="text-lg font-semibold text-warning mt-0.5">
                  {activeUnitCount} / {periodKelompokList.length}
                </h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                  {offUnitCount > 0 ? `${offUnitCount} unit libur` : "Semua unit ON"}
                </p>
              </div>
              <Icon icon="solar:buildings-2-linear" width={26} height={26} className="text-warning opacity-80 shrink-0" />
            </div>
          </div>

          {/* Baris 2: Mini Rekap per Jenjang (Interaktif Filter) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <button
              type="button"
              onClick={() => setKelompokFilterJenis("")}
              className={`text-left px-3 py-2.5 rounded-[7px] border transition-colors ${
                kelompokFilterJenis === ""
                  ? "bg-lightprimary border-primary text-primary"
                  : "bg-card border-border hover:border-primary/40"
              }`}
            >
              <span className="text-[10px] font-semibold text-muted-foreground uppercase block">Semua Jenjang</span>
              <span className="text-sm font-semibold text-foreground">{kelompokSummary.totalAktif.toLocaleString("id-ID")} porsi</span>
              <span className="text-[10px] text-muted-foreground block">{activeUnitCount} unit aktif</span>
            </button>
            {kategoriRecap.map((cat) => (
              <button
                key={cat.jenis}
                type="button"
                onClick={() => setKelompokFilterJenis(kelompokFilterJenis === cat.jenis ? "" : cat.jenis)}
                className={`text-left px-3 py-2.5 rounded-[7px] border transition-colors ${
                  kelompokFilterJenis === cat.jenis
                    ? "bg-lightprimary border-primary text-primary"
                    : "bg-card border-border hover:border-primary/40"
                }`}
              >
                <span className="text-[10px] font-semibold text-muted-foreground uppercase block truncate">{cat.jenis}</span>
                <span className="text-sm font-semibold text-foreground">{cat.totalPorsi.toLocaleString("id-ID")} porsi</span>
                <span className="text-[10px] text-muted-foreground block">{cat.activeCount}/{cat.totalCount} unit ON</span>
              </button>
            ))}
          </div>

          <SbCard
            title="Unit Penerima Manfaat (Standar Dapur Online)"
            subtitle={`Menampilkan ${filteredKelompok.length} dari ${kelompokList.length} unit sekolah & posyandu`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSyncDapurOnline}
                  disabled={syncingDapurOnline}
                  className="inline-flex h-8 items-center gap-1.5 px-3 rounded-md bg-lightwarning hover:bg-warning hover:text-white text-warning text-xs font-medium transition-colors disabled:opacity-50"
                  title="Sinkronkan 30 unit penerima manfaat dari sppgsikur2.dapuronline.id"
                >
                  <RefreshCw size={13} className={syncingDapurOnline ? "animate-spin" : ""} />
                  <span>{syncingDapurOnline ? "Menyinkronkan..." : "Sync Dapur Online"}</span>
                </button>
                <button
                  onClick={() => {
                    setKelompokForm({
                      sppg_id: kelompokFilterSppg || null,
                      nama_kelompok: "",
                      jenis: "SD/MI",
                      kode: "",
                      kategori: "SD/MI",
                      nama_kader: "",
                      jabatan_pic: "",
                      telepon: "",
                      email: "",
                      alamat: "",
                      kontak: "",
                      catatan: "",
                      porsi_kecil: 0,
                      porsi_besar: 0,
                      guru: 0,
                      balita: 0,
                      bumil: 0,
                      busui: 0,
                      lainnya: 0,
                    });
                    setEditingKelompokId(null);
                    setShowKelompokModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primaryemphasis text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Plus size={14} /> Tambah Unit
                </button>
                <button
                  type="button"
                  onClick={handleExportRecapCsv}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-muted hover:bg-gray-200 text-foreground text-xs font-bold transition-colors border border-border"
                  title="Export rekap unit aktif periode ini ke CSV"
                >
                  <Download size={14} /> Export Rekap
                </button>
                <button
                  onClick={() => {
                    setKpmImportSppgId(kelompokFilterSppg || "");
                    setShowKpmImportModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-success-500 hover:bg-success-600 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Upload size={14} /> Import CSV
                </button>
              </div>
            }
          >
            {/* Search, Category & Status Filter */}
            <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={kelompokSearch}
                  onChange={(e) => setKelompokSearch(e.target.value)}
                  placeholder="Cari nama sekolah / posyandu / alias / PIC..."
                  className="w-full pl-9 pr-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <select
                value={kelompokFilterJenis}
                onChange={(e) => setKelompokFilterJenis(e.target.value)}
                className="bg-muted border border-border rounded-xl px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="">Semua Kategori</option>
                {KELOMPOK_JENIS_DAPUR_ONLINE.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
              <div className="inline-flex rounded-xl border border-border bg-muted p-0.5 shrink-0">
                {(
                  [
                    ["all", "Semua"],
                    ["on", "ON"],
                    ["off", "Libur (OFF)"],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setKelompokFilterActive(val)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                      kelompokFilterActive === val
                        ? "bg-card text-brand-700 dark:text-white shadow-xs"
                        : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {loadingKelompok ? (
              <p className="text-gray-400 text-xs py-8 text-center">Memuat unit penerima manfaat...</p>
            ) : filteredKelompok.length === 0 ? (
              <p className="text-muted-foreground text-xs py-8 text-center">
                Belum ada unit yang sesuai. Klik &quot;Sync Dapur Online&quot; atau &quot;Tambah Unit&quot;.
              </p>
            ) : (
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-muted-foreground uppercase font-bold bg-muted/80 border-b border-border">
                    <tr>
                      <th className="px-4 py-3">Unit / Sekolah / Posyandu</th>
                      <th className="px-3 py-3">Kategori</th>
                      <th className="px-2.5 py-3 text-right">P. Kecil</th>
                      <th className="px-2.5 py-3 text-right">P. Besar</th>
                      <th className="px-2.5 py-3 text-right">Guru</th>
                      <th className="px-2.5 py-3 text-right">Balita</th>
                      <th className="px-2.5 py-3 text-right">Bumil</th>
                      <th className="px-2.5 py-3 text-right">Busui</th>
                      <th className="px-3 py-3 text-right">Total</th>
                      <th className="px-3 py-3">PIC & Telepon</th>
                      <th className="px-3 py-3 text-center">Status MBG</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredKelompok.map((k) => {
                      const isUnitOn = k.is_active !== false;
                      const totalUnit =
                        (Number(k.porsi_kecil) || 0) +
                        (Number(k.porsi_besar) || 0) +
                        (Number(k.guru) || 0) +
                        (Number(k.balita) || 0) +
                        (Number(k.bumil) || 0) +
                        (Number(k.busui) || 0) +
                        (Number(k.lainnya) || 0);
                      const badgeColor =
                        k.jenis === "Posyandu"
                          ? "gold"
                          : k.jenis === "PAUD/TK/RA"
                          ? "success"
                          : k.jenis === "SD/MI"
                          ? "primary"
                          : "info";

                      return (
                        <tr
                          key={k.id}
                          className={`hover:bg-lightprimary/40 text-foreground ${
                            !isUnitOn ? "opacity-55 bg-gray-50/70 dark:bg-gray-900/40" : ""
                          }`}
                        >
                          <td className="px-4 py-3">
                            {(() => {
                              const matchAlias = k.nama_kelompok.match(/^(.*?)\s*\(([^)]+)\)$/);
                              const mainName = matchAlias ? matchAlias[1] : k.nama_kelompok;
                              const aliasName = matchAlias ? matchAlias[2] : "";
                              const indCount = k.id ? (individuCountByKelompok.get(k.id) || 0) : 0;
                              return (
                                <>
                                  <span className="font-semibold text-foreground block">{mainName}</span>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    {aliasName && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-50 dark:bg-brand-950/50 text-primary">
                                        Alias: {aliasName}
                                      </span>
                                    )}
                                    {k.kode && <span className="text-[10px] font-mono text-gray-400">{k.kode}</span>}
                                    {indCount > 0 && (
                                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        • {indCount} individu
                                      </span>
                                    )}
                                  </div>
                                </>
                              );
                            })()}
                          </td>
                          <td className="px-3 py-3">
                            <Badge color={badgeColor}>{k.jenis || k.kategori || "-"}</Badge>
                          </td>
                          <td className="px-2.5 py-3 text-right font-mono">{k.porsi_kecil || 0}</td>
                          <td className="px-2.5 py-3 text-right font-mono">{k.porsi_besar || 0}</td>
                          <td className="px-2.5 py-3 text-right font-mono">{k.guru || 0}</td>
                          <td className="px-2.5 py-3 text-right font-mono">{k.balita || 0}</td>
                          <td className="px-2.5 py-3 text-right font-mono">{k.bumil || 0}</td>
                          <td className="px-2.5 py-3 text-right font-mono">{k.busui || 0}</td>
                          <td className="px-3 py-3 text-right font-bold text-brand-700 dark:text-bgn-gold font-mono">
                            {totalUnit.toLocaleString("id-ID")}
                          </td>
                          <td className="px-3 py-3">
                            <span className="font-medium text-foreground block">{k.nama_kader || "-"}</span>
                            <span className="text-[10px] text-gray-400 block">
                              {k.jabatan_pic ? `${k.jabatan_pic} • ` : ""}{k.telepon || ""}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              disabled={togglingId === k.id}
                              onClick={() => handleToggleKelompokActive(k)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black transition-all border ${
                                isUnitOn
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                  : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                              }`}
                              title={isUnitOn ? "Klik untuk menonaktifkan (Libur)" : "Klik untuk mengaktifkan (Terima MBG)"}
                            >
                              <Power size={10} />
                              <span>{isUnitOn ? "ON" : "OFF"}</span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button onClick={() => handleEditKelompok(k)} className="p-1.5 rounded-lg bg-muted hover:bg-brand-50 text-primary border border-border transition-colors inline-block" title="Edit"><Edit size={13} /></button>
                            <button onClick={() => k.id && handleDeleteKelompok(k.id)} className="p-1.5 rounded-lg bg-muted hover:bg-error-50 text-error-500 border border-border transition-colors inline-block" title="Hapus"><Trash2 size={13} /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </SbTable>
            )}
          </SbCard>
        </div>
      )}

      {beneficiaryView === "individu" && (
        <div className="space-y-4">
          {/* 4 COMPACT PASTEL KPI CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-primary">Total Penerima</p>
                <h4 className="text-lg font-semibold text-primary mt-0.5">
                  {beneficiaryList.length.toLocaleString("id-ID")}
                </h4>
              </div>
              <Icon icon="solar:users-group-rounded-linear" width={24} height={24} className="text-primary opacity-80" />
            </div>
            <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-success">Penerima Aktif</p>
                <h4 className="text-lg font-semibold text-success mt-0.5">
                  {aktifCount.toLocaleString("id-ID")}
                </h4>
              </div>
              <Icon icon="solar:user-check-rounded-linear" width={24} height={24} className="text-success opacity-80" />
            </div>
            <div className="rounded-[7px] bg-lighterror px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-error">Nonaktif</p>
                <h4 className="text-lg font-semibold text-error mt-0.5">
                  {nonaktifCount.toLocaleString("id-ID")}
                </h4>
              </div>
              <Icon icon="solar:user-cross-rounded-linear" width={24} height={24} className="text-error opacity-80" />
            </div>
            <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-secondary">Total Kelompok</p>
                <h4 className="text-lg font-semibold text-secondary mt-0.5">
                  {kelompokList.length.toLocaleString("id-ID")}
                </h4>
              </div>
              <Icon icon="solar:buildings-2-linear" width={24} height={24} className="text-secondary opacity-80" />
            </div>
          </div>

          <SbCard
            title="Daftar Penerima Manfaat"
            subtitle="Data individual penerima manfaat makanan bergizi gratis"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={beneficiarySearch}
                  onChange={(e) => setBeneficiarySearch(e.target.value)}
                  placeholder="Cari nama..."
                  className="h-8 bg-card border border-border rounded-md px-3 text-xs text-foreground outline-none focus:border-primary min-w-[140px]"
                />
                <select
                  value={beneficiaryFilterKategori}
                  onChange={(e) => setBeneficiaryFilterKategori(e.target.value)}
                  className="h-8 bg-card border border-border rounded-md px-2.5 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="">Semua Kategori</option>
                  {Array.from(new Set(beneficiaryList.map((b) => b.kategori).filter(Boolean))).map((k) => (
                    <option key={k as string} value={k as string}>{k as string}</option>
                  ))}
                </select>
                <select
                  value={beneficiaryFilterStatus}
                  onChange={(e) => setBeneficiaryFilterStatus(e.target.value)}
                  className="h-8 bg-card border border-border rounded-md px-2.5 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="All">Semua Status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
                <button
                  onClick={fetchBeneficiaryList}
                  className="h-8 px-3 rounded-md bg-card hover:bg-lightprimary hover:text-primary border border-border text-foreground text-xs font-medium transition-colors"
                >
                  Refresh
                </button>
                <button
                  onClick={() => {
                    setBeneficiaryForm({ sppg_id: sppgList[0]?.id || null, kelompok_id: null, nama_lengkap: "", tanggal_lahir: "", gender: "", nik: "", identity_type: "nik", identity_code: "", kategori: "", sub_kategori: "", status: "Aktif", tanggal_mulai: "", tanggal_berhenti: "", catatan: "" });
                    setEditingBeneficiaryId(null);
                    setShowBeneficiaryModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#0e357a] hover:bg-[#071e49] text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Plus size={14} /> Tambah
                </button>
                <button
                  onClick={() => {
                    setImportSppgId(sppgList[0]?.id || "");
                    setImportKelompokId("");
                    setImportAutoCreate(false);
                    setShowImportModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#12b76a] hover:bg-[#039855] text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Upload size={14} /> Import CSV
                </button>
                <button
                  onClick={handleDownloadTemplate}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#f9fafb] dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 border border-[#d0d5dd] dark:border-gray-600 text-foreground text-xs font-semibold"
                >
                  <Download size={14} /> Template
                </button>
              </div>
            }
          >
            {/* Detail table */}
            {loadingBeneficiary ? (
              <p className="text-gray-400 text-xs py-8 text-center">Memuat penerima manfaat...</p>
            ) : beneficiaryList.length === 0 ? (
              <p className="text-muted-foreground text-xs py-8 text-center">Belum ada penerima manfaat.</p>
            ) : (
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-[#0e357a] dark:text-gray-300 uppercase font-bold bg-[#f9fafb] dark:bg-gray-800/80 border-b border-[#e4e7ec] dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3 text-left">Nama</th>
                      <th className="px-4 py-3 text-left">Tgl Lahir</th>
                      <th className="px-4 py-3 text-left">Gender</th>
                      <th className="px-4 py-3 text-left">Identitas</th>
                      <th className="px-4 py-3 text-left">Kategori</th>
                      <th className="px-4 py-3 text-left">Kelompok</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4e7ec] dark:divide-gray-700">
                    {beneficiaryList.map((b) => (
                      <tr key={b.id} className="hover:bg-[#f9fafb]/80 dark:hover:bg-gray-700/40 text-foreground">
                        <td className="px-4 py-3 font-semibold text-foreground">{(b.nama_lengkap || "").toUpperCase()}</td>
                        <td className="px-4 py-3 font-mono">{b.tanggal_lahir || "-"}</td>
                        <td className="px-4 py-3 font-mono">{b.gender || "-"}</td>
                        <td className="px-4 py-3 font-mono">
                          {b.nik ? `NIK ${b.nik}` : ""}
                          {b.identity_code ? (b.nik ? " / " : "") + `${b.identity_type} ${b.identity_code}` : ""}
                          {!b.nik && !b.identity_code ? "-" : ""}
                        </td>
                        <td className="px-4 py-3">{b.kategori}{b.sub_kategori ? ` - ${b.sub_kategori}` : ""}</td>
                        <td className="px-4 py-3 font-medium">
                          {b.kelompok_nama ||
                            (b.kelompok && !Array.isArray(b.kelompok) ? b.kelompok.nama_kelompok : null) ||
                            (Array.isArray(b.kelompok) && b.kelompok[0]?.nama_kelompok) ||
                            kelompokList.find((k) => k.id === b.kelompok_id)?.nama_kelompok ||
                            "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            b.status === "Aktif"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                          }`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5">
                          <button onClick={() => handleEditBeneficiary(b)} className="p-1.5 rounded bg-[#f9fafb] dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[#0e357a] border border-[#d0d5dd] dark:border-gray-600 transition-colors inline-block" title="Edit"><Edit size={13} /></button>
                          <button onClick={() => b.id && handleDeleteBeneficiary(b.id)} className="p-1.5 rounded bg-[#f9fafb] dark:bg-gray-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 border border-[#d0d5dd] dark:border-gray-600 transition-colors inline-block" title="Hapus"><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            )}
          </SbCard>

          {/* Ringkasan per kategori */}
          <SbCard
            title="Ringkasan per Kategori"
            subtitle="Statistik jumlah penerima berdasarkan kategori"
          >
            <SbTable>
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] text-[#0e357a] dark:text-gray-300 uppercase font-bold bg-[#f9fafb] dark:bg-gray-800/80 border-b border-[#e4e7ec] dark:border-gray-700">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Kategori</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-right">Aktif</th>
                    <th className="px-4 py-2.5 text-right">Nonaktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e7ec] dark:divide-gray-700 text-foreground">
                  {Array.from(new Set(beneficiaryList.map((b) => b.kategori).filter(Boolean))).map((k) => {
                    const grp = beneficiaryList.filter((b) => b.kategori === k);
                    return (
                      <tr key={k as string} className="hover:bg-[#f9fafb]/80 dark:hover:bg-gray-700/40">
                        <td className="px-4 py-2.5 font-medium text-foreground">{k as string}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-foreground">{grp.length}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold">{grp.filter((b) => b.status === "Aktif").length}</td>
                        <td className="px-4 py-2.5 text-right text-rose-600 dark:text-rose-400 font-semibold">{grp.filter((b) => b.status !== "Aktif").length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </SbTable>
          </SbCard>
        </div>
      )}
    </div>
  );
}