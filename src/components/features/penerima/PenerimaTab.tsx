"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { usePeriod } from "@/context/PeriodContext";
import type { BeneficiaryData, KelompokData } from "@/types/penerima";
import type { SppgData } from "@/types/sppg";
import CardBox from "@/components/shared/CardBox";
import TailwindSpinner from "@/components/shared/TailwindSpinner";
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

const JENJANG_KEYS = ["PAUD/TK/RA", "SD/MI", "SMP/MTs", "SMA/MA/SMK", "Posyandu"] as const;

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
  const activePeriodId = activePeriod?.id || "";

  const [kelompokSearch, setKelompokSearch] = useState("");
  const [kelompokFilterJenis, setKelompokFilterJenis] = useState("");
  const [kelompokFilterActive, setKelompokFilterActive] = useState<"all" | "on" | "off">("all");
  const [syncingDapurOnline, setSyncingDapurOnline] = useState(false);
  const [periodOverrides, setPeriodOverrides] = useState<Record<string, Partial<KelompokData>>>({});
  const [copySourcePeriodId, setCopySourcePeriodId] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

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
      .catch(() => {});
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

  const individuCountByKelompok = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of beneficiaryList || []) {
      if (b.kelompok_id) {
        map.set(b.kelompok_id, (map.get(b.kelompok_id) || 0) + 1);
      }
    }
    return map;
  }, [beneficiaryList]);

  const filteredKelompok = useMemo(() => {
    const q = kelompokSearch.trim().toLowerCase();
    return periodKelompokList.filter((k) => {
      const matchSearch =
        !q ||
        k.nama_kelompok.toLowerCase().includes(q) ||
        (k.nama_kader || "").toLowerCase().includes(q) ||
        (k.kode || "").toLowerCase().includes(q);
      const matchJenis =
        !kelompokFilterJenis || k.jenis === kelompokFilterJenis || k.kategori === kelompokFilterJenis;
      const isOn = k.is_active !== false;
      const matchStatus =
        kelompokFilterActive === "all" ||
        (kelompokFilterActive === "on" && isOn) ||
        (kelompokFilterActive === "off" && !isOn);
      return matchSearch && matchJenis && matchStatus;
    });
  }, [periodKelompokList, kelompokSearch, kelompokFilterJenis, kelompokFilterActive]);

  const activeUnitCount = periodKelompokList.filter((k) => k.is_active !== false).length;
  const offUnitCount = periodKelompokList.length - activeUnitCount;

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

  const kategoriRecap = useMemo(() => {
    return JENJANG_KEYS.map((jenis) => {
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
    const headers = [
      "Kode", "Nama Unit", "Kategori", "P.Kecil", "P.Besar", "Guru", "Balita", "Bumil", "Busui", "Total", "PIC", "Telepon",
    ];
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
    setMoreMenuOpen(false);
  };

  const handleToggleKelompokActive = async (k: KelompokData) => {
    if (!k.id) return;
    if (!activePeriodId) {
      alert("Pilih periode aktif terlebih dahulu di topbar.");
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
    setMoreMenuOpen(false);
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
      setCopySourcePeriodId("");
      setMoreMenuOpen(false);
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
        setMoreMenuOpen(false);
      } else {
        alert(json.message || "Gagal menyinkronkan data Dapur Online.");
      }
    } catch {
      alert("Gagal menghubungi server untuk sinkronisasi.");
    } finally {
      setSyncingDapurOnline(false);
    }
  };

  const handleOpenAddUnit = () => {
    setKelompokForm({
      sppg_id: kelompokFilterSppg || sppgList[0]?.id || null,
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
  };

  const handleOpenAddIndividu = () => {
    setBeneficiaryForm({
      sppg_id: sppgList[0]?.id || null,
      kelompok_id: null,
      nama_lengkap: "",
      tanggal_lahir: "",
      gender: "",
      nik: "",
      identity_type: "nik",
      identity_code: "",
      kategori: "",
      sub_kategori: "",
      status: "Aktif",
      tanggal_mulai: "",
      tanggal_berhenti: "",
      catatan: "",
    });
    setEditingBeneficiaryId(null);
    setShowBeneficiaryModal(true);
  };

  const aktifCount = (beneficiaryList || []).filter((b) => b.status === "Aktif").length;
  const nonaktifCount = (beneficiaryList || []).length - aktifCount;
  const totalPorsiKecilBgn = kelompokSummary.kecil + kelompokSummary.balita;
  const totalPorsiBesarBgn =
    kelompokSummary.besar + kelompokSummary.guru + kelompokSummary.bumil + kelompokSummary.busui;

  return (
    <div className="space-y-5">
      {/* ===================================================================
          BARIS 1: UNIFIED EXECUTIVE HEADER — JUDUL + LAINNYA + 1 PRIMARY CTA
         =================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Penerima Manfaat
          </h2>
          {activePeriod && (
            <span className="inline-flex items-center rounded-full bg-lightprimary px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {activePeriod.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Dropdown Aksi Sekunder */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-3 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98]"
            >
              <Icon icon="solar:menu-dots-bold" width={15} height={15} />
              <span>Lainnya</span>
              <Icon icon="solar:alt-arrow-down-linear" width={13} height={13} />
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 rounded-[7px] border border-border bg-card shadow-lg z-40 p-1.5 space-y-1 animate-modal-enter">
                {beneficiaryView === "kelompok" ? (
                  <>
                    <p className="px-2.5 pt-1 text-[11px] font-semibold text-muted-foreground">
                      Status Distribusi Periode Ini
                    </p>
                    <div className="grid grid-cols-2 gap-1 px-1">
                      <button
                        type="button"
                        onClick={() => void handleBulkToggle(true)}
                        className="rounded-md bg-lightsuccess hover:bg-success hover:text-white py-1.5 text-xs font-semibold text-success transition-colors"
                      >
                        ON Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleBulkToggle(false)}
                        className="rounded-md bg-lightwarning hover:bg-warning hover:text-white py-1.5 text-xs font-semibold text-warning transition-colors"
                      >
                        OFF Semua
                      </button>
                    </div>

                    {periods.length > 1 && (
                      <div className="px-1.5 py-1.5 border-t border-border space-y-1.5">
                        <span className="text-[11px] font-medium text-muted-foreground block">
                          Salin status dari periode lain
                        </span>
                        <div className="flex gap-1">
                          <select
                            value={copySourcePeriodId}
                            onChange={(e) => setCopySourcePeriodId(e.target.value)}
                            className="h-8 flex-1 min-w-0 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary"
                          >
                            <option value="">Pilih periode...</option>
                            {periods
                              .filter((p) => p.id !== activePeriodId)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!copySourcePeriodId}
                            onClick={() => void handleCopyFromPeriod()}
                            className="h-8 px-2.5 rounded-md bg-primary text-white text-xs font-semibold disabled:opacity-40"
                          >
                            Salin
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="border-t border-border pt-1 space-y-0.5">
                      <button
                        type="button"
                        onClick={handleExportRecapCsv}
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                      >
                        <Icon icon="solar:download-minimalistic-linear" width={15} height={15} />
                        <span>Export Rekap CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setKpmImportSppgId(kelompokFilterSppg || "");
                          setShowKpmImportModal(true);
                          setMoreMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                      >
                        <Icon icon="solar:upload-minimalistic-linear" width={15} height={15} />
                        <span>Import Unit CSV</span>
                      </button>
                      <button
                        type="button"
                        disabled={syncingDapurOnline}
                        onClick={() => void handleSyncDapurOnline()}
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-warning hover:bg-lightwarning transition-colors disabled:opacity-50"
                      >
                        <Icon
                          icon="solar:refresh-linear"
                          width={15}
                          height={15}
                          className={syncingDapurOnline ? "animate-spin" : ""}
                        />
                        <span>{syncingDapurOnline ? "Menyinkronkan..." : "Sync Dapur Online"}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setImportSppgId(sppgList[0]?.id || "");
                        setImportKelompokId("");
                        setImportAutoCreate(false);
                        setShowImportModal(true);
                        setMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                    >
                      <Icon icon="solar:upload-minimalistic-linear" width={15} height={15} />
                      <span>Import Individu CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDownloadTemplate();
                        setMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                    >
                      <Icon icon="solar:download-minimalistic-linear" width={15} height={15} />
                      <span>Unduh Template CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        fetchBeneficiaryList();
                        setMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                    >
                      <Icon icon="solar:refresh-linear" width={15} height={15} />
                      <span>Muat Ulang Data</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 1 Primary CTA */}
          <button
            type="button"
            onClick={beneficiaryView === "kelompok" ? handleOpenAddUnit : handleOpenAddIndividu}
            className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-3.5 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98]"
          >
            <Icon icon="solar:add-circle-linear" width={16} height={16} />
            <span>{beneficiaryView === "kelompok" ? "Tambah Unit" : "Tambah Individu"}</span>
          </button>
        </div>
      </div>

      {/* CLEAN UNDERLINE TAB NAVIGATION */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setBeneficiaryView("kelompok")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            beneficiaryView === "kelompok"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:buildings-2-linear" width={16} height={16} />
          <span>Unit &amp; Kelompok</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
              beneficiaryView === "kelompok"
                ? "bg-lightprimary text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {periodKelompokList.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setBeneficiaryView("individu")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            beneficiaryView === "individu"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:users-group-rounded-linear" width={16} height={16} />
          <span>Data Individu</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
              beneficiaryView === "individu"
                ? "bg-lightprimary text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {beneficiaryList.length}
          </span>
        </button>
      </div>

      {/* ===================================================================
          TAB 1: UNIT & KELOMPOK
         =================================================================== */}
      {beneficiaryView === "kelompok" && (
        <div className="animate-ui-enter space-y-4">
          {/* 4 KPI Ringkas Sejajar 1 Baris (Seragam Dashboard) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="rounded-[7px] border border-border bg-card p-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">Ompreng Aktif</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightprimary text-primary">
                  <Icon icon="solar:bowl-spoon-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
                {kelompokSummary.totalAktif.toLocaleString("id-ID")}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                {offUnitCount > 0
                  ? `-${(kelompokSummary.totalKapasitas - kelompokSummary.totalAktif).toLocaleString("id-ID")} porsi libur`
                  : "100% unit aktif"}
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">Porsi Kecil (BGN)</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightsuccess text-success">
                  <Icon icon="solar:cup-hot-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
                {totalPorsiKecilBgn.toLocaleString("id-ID")}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                Siswa {kelompokSummary.kecil} &middot; Balita {kelompokSummary.balita}
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">Porsi Besar (BGN)</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightsecondary text-secondary">
                  <Icon icon="solar:users-group-rounded-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
                {totalPorsiBesarBgn.toLocaleString("id-ID")}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                Siswa {kelompokSummary.besar} &middot; Guru {kelompokSummary.guru} &middot; B3 {kelompokSummary.bumil + kelompokSummary.busui}
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">Unit Operasional</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightwarning text-warning">
                  <Icon icon="solar:buildings-2-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
                {activeUnitCount}{" "}
                <span className="text-xs font-medium text-muted-foreground">/ {periodKelompokList.length}</span>
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                {offUnitCount > 0 ? `${offUnitCount} unit sedang libur` : "Semua unit aktif"}
              </p>
            </div>
          </div>

          {/* Kartu Tabel Utama */}
          <CardBox className="p-4 sm:p-5 space-y-4">
            {/* Baris Filter Pil Jenjang (Menggantikan 6 kartu besar + dropdown duplikat) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setKelompokFilterJenis("")}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                  kelompokFilterJenis === ""
                    ? "bg-primary border-primary text-white"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                }`}
              >
                <span>Semua</span>
                <span className="text-[11px] opacity-80 tabular-nums">
                  {kelompokSummary.totalAktif.toLocaleString("id-ID")}
                </span>
              </button>
              {kategoriRecap.map((cat) => {
                const active = kelompokFilterJenis === cat.jenis;
                return (
                  <button
                    key={cat.jenis}
                    type="button"
                    onClick={() => setKelompokFilterJenis(active ? "" : cat.jenis)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? "bg-primary border-primary text-white"
                        : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                    }`}
                  >
                    <span>{cat.jenis}</span>
                    <span className="text-[11px] opacity-80 tabular-nums">
                      {cat.totalPorsi.toLocaleString("id-ID")}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Status Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Icon
                  icon="solar:magnifer-linear"
                  width={16}
                  height={16}
                  className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={kelompokSearch}
                  onChange={(e) => setKelompokSearch(e.target.value)}
                  placeholder="Cari sekolah, posyandu, kode, atau nama PIC..."
                  className="h-9 w-full rounded-[7px] border border-border bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {filteredKelompok.length} unit
                </span>
                <div className="inline-flex rounded-[7px] border border-border bg-muted/50 p-0.5">
                  {(
                    [
                      ["all", "Semua"],
                      ["on", "ON"],
                      ["off", "Libur"],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setKelompokFilterActive(val)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        kelompokFilterActive === val
                          ? "bg-card text-primary shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tabel 6 Kolom Bersih */}
            {loadingKelompok ? (
              <TailwindSpinner size="sm" />
            ) : filteredKelompok.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Tidak ada unit yang sesuai filter.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[7px] border border-border">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Unit &amp; PIC</th>
                      <th className="px-3 py-3 text-right">Porsi Kecil</th>
                      <th className="px-3 py-3 text-right">Porsi Besar</th>
                      <th className="px-3 py-3 text-right">Total</th>
                      <th className="px-3 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-card">
                    {filteredKelompok.map((k) => {
                      const isUnitOn = k.is_active !== false;
                      const pkSiswa = Number(k.porsi_kecil) || 0;
                      const pkBalita = Number(k.balita) || 0;
                      const pkTotal = pkSiswa + pkBalita;

                      const pbSiswa = Number(k.porsi_besar) || 0;
                      const pbGuru = Number(k.guru) || 0;
                      const pbB3 = (Number(k.bumil) || 0) + (Number(k.busui) || 0);
                      const pbTotal = pbSiswa + pbGuru + pbB3;

                      const totalUnit = pkTotal + pbTotal + (Number(k.lainnya) || 0);

                      const matchAlias = k.nama_kelompok.match(/^(.*?)\s*\(([^)]+)\)$/);
                      const mainName = matchAlias ? matchAlias[1] : k.nama_kelompok;
                      const aliasName = matchAlias ? matchAlias[2] : "";
                      const indCount = k.id ? individuCountByKelompok.get(k.id) || 0 : 0;

                      const badgeColor =
                        k.jenis === "Posyandu"
                          ? "warning"
                          : k.jenis === "PAUD/TK/RA"
                          ? "success"
                          : k.jenis === "SD/MI"
                          ? "primary"
                          : "info";

                      return (
                        <tr
                          key={k.id}
                          className={`hover:bg-muted/30 transition-colors ${
                            !isUnitOn ? "opacity-55 bg-muted/20" : ""
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-foreground">{mainName}</span>
                              <Badge color={badgeColor} size="sm">
                                {k.jenis || k.kategori || "-"}
                              </Badge>
                              {aliasName && (
                                <span className="rounded bg-lightprimary px-1.5 py-0.5 text-[11px] font-medium text-primary">
                                  {aliasName}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                              <span>PIC: {k.nama_kader || "-"}</span>
                              {k.telepon && <span>&middot; {k.telepon}</span>}
                              {indCount > 0 && (
                                <span className="text-success font-medium">&middot; {indCount} individu</span>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-3 text-right tabular-nums">
                            <span className="font-semibold text-foreground">
                              {pkTotal.toLocaleString("id-ID")}
                            </span>
                            {pkBalita > 0 && (
                              <span className="block text-[11px] text-muted-foreground">
                                Balita {pkBalita}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right tabular-nums">
                            <span className="font-semibold text-foreground">
                              {pbTotal.toLocaleString("id-ID")}
                            </span>
                            {(pbGuru > 0 || pbB3 > 0) && (
                              <span className="block text-[11px] text-muted-foreground">
                                {[pbGuru > 0 ? `Guru ${pbGuru}` : "", pbB3 > 0 ? `B3 ${pbB3}` : ""]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right font-bold text-primary tabular-nums">
                            {totalUnit.toLocaleString("id-ID")}
                          </td>

                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              disabled={togglingId === k.id}
                              onClick={() => void handleToggleKelompokActive(k)}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all duration-150 active:scale-95 ${
                                isUnitOn
                                  ? "bg-lightsuccess text-success border-success/30 hover:bg-success hover:text-white"
                                  : "bg-lightwarning text-warning border-warning/30 hover:bg-warning hover:text-white"
                              }`}
                              title={isUnitOn ? "Klik untuk Liburkan (OFF)" : "Klik untuk Aktifkan (ON)"}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isUnitOn ? "bg-current" : "bg-current opacity-60"
                                }`}
                              />
                              <span>{isUnitOn ? "ON" : "Libur"}</span>
                            </button>
                          </td>

                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditKelompok(k)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                                title="Edit Unit"
                              >
                                <Icon icon="solar:pen-2-linear" width={15} height={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => k.id && handleDeleteKelompok(k.id)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error transition-colors"
                                title="Hapus Unit"
                              >
                                <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardBox>
        </div>
      )}

      {/* ===================================================================
          TAB 2: DATA INDIVIDU
         =================================================================== */}
      {beneficiaryView === "individu" && (
        <div className="space-y-4">
          {/* 4 KPI Ringkas Sejajar 1 Baris */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="rounded-[7px] border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Total Individu</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-lightprimary text-primary">
                  <Icon icon="solar:users-group-rounded-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
                {beneficiaryList.length.toLocaleString("id-ID")}
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Aktif</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-lightsuccess text-success">
                  <Icon icon="solar:user-check-rounded-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-success tabular-nums">
                {aktifCount.toLocaleString("id-ID")}
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Nonaktif</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-lighterror text-error">
                  <Icon icon="solar:user-cross-rounded-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-error tabular-nums">
                {nonaktifCount.toLocaleString("id-ID")}
              </p>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Total Unit</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-lightsecondary text-secondary">
                  <Icon icon="solar:buildings-2-bold-duotone" width={16} height={16} />
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
                {kelompokList.length.toLocaleString("id-ID")}
              </p>
            </div>
          </div>

          <CardBox className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Icon
                  icon="solar:magnifer-linear"
                  width={16}
                  height={16}
                  className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                />
                <input
                  value={beneficiarySearch}
                  onChange={(e) => setBeneficiarySearch(e.target.value)}
                  placeholder="Cari nama penerima..."
                  className="h-9 w-full rounded-[7px] border border-border bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                />
              </div>

              <select
                value={beneficiaryFilterKategori}
                onChange={(e) => setBeneficiaryFilterKategori(e.target.value)}
                className="h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="">Semua Kategori</option>
                {Array.from(new Set(beneficiaryList.map((b) => b.kategori).filter(Boolean))).map((k) => (
                  <option key={k as string} value={k as string}>
                    {k as string}
                  </option>
                ))}
              </select>

              <select
                value={beneficiaryFilterStatus}
                onChange={(e) => setBeneficiaryFilterStatus(e.target.value)}
                className="h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="All">Semua Status</option>
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>

            {loadingBeneficiary ? (
              <TailwindSpinner size="sm" />
            ) : beneficiaryList.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Belum ada data penerima manfaat individu.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[7px] border border-border">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Nama &amp; Identitas</th>
                      <th className="px-3 py-3">Kategori</th>
                      <th className="px-3 py-3">Unit / Kelompok</th>
                      <th className="px-3 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-card">
                    {beneficiaryList.map((b) => {
                      const kelompokNama =
                        b.kelompok_nama ||
                        (b.kelompok && !Array.isArray(b.kelompok) ? b.kelompok.nama_kelompok : null) ||
                        (Array.isArray(b.kelompok) && b.kelompok[0]?.nama_kelompok) ||
                        kelompokList.find((k) => k.id === b.kelompok_id)?.nama_kelompok ||
                        "-";
                      const idText = b.nik
                        ? `NIK ${b.nik}`
                        : b.identity_code
                        ? `${b.identity_type || "ID"} ${b.identity_code}`
                        : "";

                      return (
                        <tr key={b.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3">
                            <span className="font-semibold text-foreground block">
                              {(b.nama_lengkap || "").toUpperCase()}
                            </span>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              {[b.gender, b.tanggal_lahir, idText].filter(Boolean).join(" · ") || "-"}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-foreground">
                            {b.kategori}
                            {b.sub_kategori ? (
                              <span className="block text-[11px] text-muted-foreground">
                                {b.sub_kategori}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 font-medium text-foreground">{kelompokNama}</td>
                          <td className="px-3 py-3 text-center">
                            <Badge color={b.status === "Aktif" ? "success" : "error"} size="sm">
                              {b.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditBeneficiary(b)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                                title="Edit"
                              >
                                <Icon icon="solar:pen-2-linear" width={15} height={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => b.id && handleDeleteBeneficiary(b.id)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error transition-colors"
                                title="Hapus"
                              >
                                <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardBox>
        </div>
      )}
    </div>
  );
}
