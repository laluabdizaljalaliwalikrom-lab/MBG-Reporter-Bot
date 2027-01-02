"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { usePeriod } from "@/context/PeriodContext";
import { invalidateCache } from "@/lib/client-cache";
import type { BeneficiaryData, KelompokData } from "@/types/penerima";
import type { SppgData } from "@/types/sppg";
import CardBox from "@/components/shared/CardBox";
import TailwindSpinner from "@/components/shared/TailwindSpinner";
import Badge from "@/components/ui/Badge";
import SbModal from "@/components/ui/SbModal";

interface DailyEffectiveRow {
  porsi_kecil: number;
  porsi_besar: number;
  guru: number;
  balita: number;
  bumil: number;
  busui: number;
  lainnya: number;
  is_active: boolean;
  note: string;
  is_overridden: boolean;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : getTodayIso();
  const dt = new Date(`${base}T00:00:00`);
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateLongId(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const dt = new Date(`${iso}T00:00:00`);
  return dt.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDayPillId(iso: string): { day: string; num: string } {
  const dt = new Date(`${iso}T00:00:00`);
  return {
    day: dt.toLocaleDateString("id-ID", { weekday: "short" }),
    num: dt.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
  };
}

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

  const { activePeriod } = usePeriod();
  const todayIso = useMemo(() => getTodayIso(), []);
  const periodStart = activePeriod?.start_date?.slice(0, 10) || "";
  const periodEnd = activePeriod?.end_date?.slice(0, 10) || "";

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [kelompokSearch, setKelompokSearch] = useState("");
  const [kelompokFilterJenis, setKelompokFilterJenis] = useState("");
  const [kelompokFilterActive, setKelompokFilterActive] = useState<"all" | "on" | "off">("all");
  const [syncingDapurOnline, setSyncingDapurOnline] = useState(false);
  const [dailyEffectiveMap, setDailyEffectiveMap] = useState<Record<string, DailyEffectiveRow>>({});
  const [adjustedDates, setAdjustedDates] = useState<string[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [copySourceDate, setCopySourceDate] = useState<string>(() => shiftIsoDate(todayIso, -1));
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Daily Adjust Modal state
  const [adjustUnit, setAdjustUnit] = useState<(KelompokData & { note?: string; is_overridden?: boolean }) | null>(null);
  const [adjustScope, setAdjustScope] = useState<"this_date" | "from_this_date">("this_date");
  const [adjustForm, setAdjustForm] = useState({
    porsi_kecil: 0,
    porsi_besar: 0,
    guru: 0,
    balita: 0,
    bumil: 0,
    busui: 0,
    lainnya: 0,
    note: "",
  });
  const [savingAdjust, setSavingAdjust] = useState(false);
  const [calcLoading, setCalcLoading] = useState(false);
  const [calcInfo, setCalcInfo] = useState<string | null>(null);

  // Compute the 6 operational days (Mon–Sat) of the week containing selectedDate
  const activeWeekDays = useMemo(() => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : todayIso;
    const dt = new Date(`${base}T00:00:00`);
    const day = dt.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    const monday = new Date(dt);
    monday.setDate(dt.getDate() + diffToMon);

    const out: string[] = [];
    for (let i = 0; i < 6; i++) {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, "0");
      const d = String(cur.getDate()).padStart(2, "0");
      out.push(`${y}-${m}-${d}`);
    }
    return out;
  }, [selectedDate, todayIso]);

  // Snap selectedDate into activePeriod when period switches (if today is outside the period)
  useEffect(() => {
    if (!periodStart || !periodEnd) return;
    const t = setTimeout(() => {
      setSelectedDate((cur) => {
        if (cur >= periodStart && cur <= periodEnd) return cur;
        if (todayIso >= periodStart && todayIso <= periodEnd) return todayIso;
        return periodStart;
      });
    }, 0);
    return () => clearTimeout(t);
  }, [periodStart, periodEnd, todayIso]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const fetchDailyState = useCallback(async (targetDate: string) => {
    if (!targetDate) return;
    setLoadingDaily(true);
    try {
      const res = await fetch(
        `/api/kelompok-penerima-manfaat/daily-state?date=${encodeURIComponent(targetDate)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json.status === "success" && json.data) {
        setDailyEffectiveMap(json.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingDaily(false);
    }
  }, []);

  const fetchPeriodAdjustedDates = useCallback(async () => {
    if (!periodStart || !periodEnd) return;
    try {
      const res = await fetch(
        `/api/kelompok-penerima-manfaat/daily-state?start_date=${encodeURIComponent(periodStart)}&end_date=${encodeURIComponent(periodEnd)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json.status === "success" && Array.isArray(json.data?.adjustedDates)) {
        setAdjustedDates(json.data.adjustedDates);
      }
    } catch {
      // ignore
    }
  }, [periodStart, periodEnd]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchDailyState(selectedDate);
    }, 0);
    return () => clearTimeout(t);
  }, [selectedDate, fetchDailyState]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchPeriodAdjustedDates();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchPeriodAdjustedDates]);

  const adjustedDateSet = useMemo(() => new Set(adjustedDates), [adjustedDates]);

  const periodKelompokList = useMemo(
    () =>
      (kelompokList || []).map((k) => {
        const eff = k.id ? dailyEffectiveMap[k.id] : undefined;
        return {
          ...k,
          ...(eff
            ? {
                porsi_kecil: eff.porsi_kecil,
                porsi_besar: eff.porsi_besar,
                guru: eff.guru,
                balita: eff.balita,
                bumil: eff.bumil,
                busui: eff.busui,
                lainnya: eff.lainnya,
                is_active: eff.is_active,
                note: eff.note,
                is_overridden: eff.is_overridden,
              }
            : {
                is_active: k.is_active !== false,
                note: "",
                is_overridden: false,
              }),
        };
      }),
    [kelompokList, dailyEffectiveMap]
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
    a.download = `rekap-penerima-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMoreMenuOpen(false);
  };

  const handleToggleKelompokActive = async (k: KelompokData) => {
    if (!k.id) return;
    const nextActive = k.is_active === false;
    setTogglingId(k.id);
    try {
      const res = await fetch("/api/kelompok-penerima-manfaat/daily-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle",
          date: selectedDate,
          kelompok_id: k.id,
          is_active: nextActive,
        }),
      });
      if (res.ok) {
        invalidateCache("/api/kelompok-penerima-manfaat/daily-state");
        await Promise.all([fetchDailyState(selectedDate), fetchPeriodAdjustedDates()]);
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleBulkToggle = async (nextActive: boolean) => {
    const ids = filteredKelompok.map((k) => k.id).filter(Boolean) as string[];
    if (ids.length === 0) return;
    const res = await fetch("/api/kelompok-penerima-manfaat/daily-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "bulk_toggle",
        date: selectedDate,
        is_active: nextActive,
        note: nextActive ? "" : "Libur massal",
        kelompok_ids: ids,
      }),
    });
    if (res.ok) {
      invalidateCache("/api/kelompok-penerima-manfaat/daily-state");
      await Promise.all([fetchDailyState(selectedDate), fetchPeriodAdjustedDates()]);
    }
    setMoreMenuOpen(false);
  };

  const handleCopyFromDate = async () => {
    if (!copySourceDate || copySourceDate === selectedDate) return;
    const res = await fetch("/api/kelompok-penerima-manfaat/daily-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "copy_from_date",
        source_date: copySourceDate,
        target_date: selectedDate,
      }),
    });
    if (res.ok) {
      invalidateCache("/api/kelompok-penerima-manfaat/daily-state");
      await Promise.all([fetchDailyState(selectedDate), fetchPeriodAdjustedDates()]);
    }
    setMoreMenuOpen(false);
  };

  const handleResetDate = async () => {
    if (!confirm(`Reset semua status libur & penyesuaian porsi khusus tanggal ${selectedDate}?`)) return;
    const res = await fetch("/api/kelompok-penerima-manfaat/daily-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reset_date",
        date: selectedDate,
      }),
    });
    if (res.ok) {
      invalidateCache("/api/kelompok-penerima-manfaat/daily-state");
      await Promise.all([fetchDailyState(selectedDate), fetchPeriodAdjustedDates()]);
    }
    setMoreMenuOpen(false);
  };

  const openAdjustModal = (k: KelompokData & { note?: string; is_overridden?: boolean }) => {
    setAdjustUnit(k);
    setAdjustScope("this_date");
    setCalcInfo(null);
    setAdjustForm({
      porsi_kecil: Number(k.porsi_kecil) || 0,
      porsi_besar: Number(k.porsi_besar) || 0,
      guru: Number(k.guru) || 0,
      balita: Number(k.balita) || 0,
      bumil: Number(k.bumil) || 0,
      busui: Number(k.busui) || 0,
      lainnya: Number(k.lainnya) || 0,
      note: k.note || "",
    });
  };

  const handleCalcFromIndividuals = async () => {
    if (!adjustUnit?.id) return;
    setCalcLoading(true);
    setCalcInfo(null);
    try {
      const res = await fetch("/api/kelompok-penerima-manfaat/daily-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "calc_from_individuals",
          kelompok_id: adjustUnit.id,
          date: selectedDate,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        if (Number(json.total_individuals || 0) === 0) {
          setCalcInfo("Belum ada data individu aktif pada unit ini untuk tanggal terpilih.");
        } else {
          setAdjustForm((prev) => ({
            ...prev,
            porsi_kecil: Number(json.data.porsi_kecil || 0),
            porsi_besar: Number(json.data.porsi_besar || 0),
            guru: Number(json.data.guru || 0),
            balita: Number(json.data.balita || 0),
            bumil: Number(json.data.bumil || 0),
            busui: Number(json.data.busui || 0),
            lainnya: Number(json.data.lainnya || 0),
          }));
          setCalcInfo(`Berhasil menghitung dari ${json.total_individuals} data individu aktif.`);
        }
      }
    } finally {
      setCalcLoading(false);
    }
  };

  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustUnit?.id) return;
    setSavingAdjust(true);
    try {
      const res = await fetch("/api/kelompok-penerima-manfaat/daily-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_counts",
          date: selectedDate,
          kelompok_id: adjustUnit.id,
          scope: adjustScope,
          ...adjustForm,
        }),
      });
      if (res.ok) {
        invalidateCache("/api/kelompok-penerima-manfaat/daily-state");
        setAdjustUnit(null);
        await Promise.all([fetchDailyState(selectedDate), fetchPeriodAdjustedDates()]);
        if (adjustScope === "from_this_date" && onRefreshKelompok) {
          onRefreshKelompok();
        }
      }
    } finally {
      setSavingAdjust(false);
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
    <div className="space-y-5 min-w-0">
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
                      Status Distribusi ({selectedDate})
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
                        Liburkan Semua
                      </button>
                    </div>

                    <div className="px-1.5 py-1.5 border-t border-border space-y-1.5">
                      <span className="text-[11px] font-medium text-muted-foreground block">
                        Salin kondisi dari tanggal lain
                      </span>
                      <div className="flex gap-1">
                        <input
                          type="date"
                          value={copySourceDate}
                          onChange={(e) => setCopySourceDate(e.target.value)}
                          className="h-8 flex-1 min-w-0 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          disabled={!copySourceDate || copySourceDate === selectedDate}
                          onClick={() => void handleCopyFromDate()}
                          className="h-8 px-2.5 rounded-md bg-primary text-white text-xs font-semibold disabled:opacity-40"
                        >
                          Salin
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-border pt-1 space-y-0.5">
                      {adjustedDateSet.has(selectedDate) && (
                        <button
                          type="button"
                          onClick={() => void handleResetDate()}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-error hover:bg-lighterror transition-colors"
                        >
                          <Icon icon="solar:restart-linear" width={15} height={15} />
                          <span>Reset Tanggal Ini ke Standar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleExportRecapCsv}
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                      >
                        <Icon icon="solar:download-minimalistic-linear" width={15} height={15} />
                        <span>Export CSV Harian</span>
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
          {/* DAILY DATE NAVIGATOR BAR */}
          <div className="rounded-[7px] border border-border bg-card p-3.5 space-y-3 min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
                    title="Hari sebelumnya"
                    className="h-9 w-8 inline-flex items-center justify-center rounded-[7px] border border-border bg-background hover:bg-lightprimary hover:text-primary text-muted-foreground transition-colors"
                  >
                    <Icon icon="solar:alt-arrow-left-linear" width={15} height={15} />
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                    aria-label="Pilih tanggal penerima manfaat"
                    className="h-9 rounded-[7px] border border-border bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
                    title="Hari berikutnya"
                    className="h-9 w-8 inline-flex items-center justify-center rounded-[7px] border border-border bg-background hover:bg-lightprimary hover:text-primary text-muted-foreground transition-colors"
                  >
                    <Icon icon="solar:alt-arrow-right-linear" width={15} height={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayIso)}
                    className="h-9 px-2.5 rounded-[7px] border border-border bg-muted/50 hover:bg-lightprimary hover:text-primary text-[11px] font-semibold text-foreground transition-colors"
                  >
                    Hari Ini
                  </button>
                </div>

                <span className="text-xs font-bold text-foreground" suppressHydrationWarning>
                  {formatDateLongId(selectedDate)}
                </span>

                {adjustedDateSet.has(selectedDate) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-lightwarning px-2.5 py-0.5 text-[11px] font-semibold text-warning">
                    <Icon icon="solar:tuning-2-linear" width={12} height={12} />
                    Ada Penyesuaian Harian
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {loadingDaily && (
                  <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                    <Icon icon="solar:refresh-linear" width={13} height={13} className="animate-spin" />
                    Memuat...
                  </span>
                )}
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftIsoDate(d, -7))}
                    className="h-7 px-2 rounded-md border border-border bg-background hover:bg-lightprimary hover:text-primary text-[11px] font-medium text-muted-foreground transition-colors"
                    title="Minggu sebelumnya"
                  >
                    &laquo; Minggu Lalu
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftIsoDate(d, 7))}
                    className="h-7 px-2 rounded-md border border-border bg-background hover:bg-lightprimary hover:text-primary text-[11px] font-medium text-muted-foreground transition-colors"
                    title="Minggu berikutnya"
                  >
                    Minggu Depan &raquo;
                  </button>
                </div>
              </div>
            </div>

            {/* Clean 6-Column Active Week Grid (Mon–Sat, Zero Horizontal Overflow) */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {activeWeekDays.map((dIso) => {
                const active = dIso === selectedDate;
                const hasOverride = adjustedDateSet.has(dIso);
                const isOutsidePeriod =
                  Boolean(periodStart && periodEnd) &&
                  (dIso < periodStart || dIso > periodEnd);
                const { day, num } = formatDayPillId(dIso);
                return (
                  <button
                    key={dIso}
                    type="button"
                    onClick={() => setSelectedDate(dIso)}
                    className={`relative flex items-center justify-center gap-1.5 rounded-[7px] border px-2 py-2 text-[11px] font-semibold transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? "bg-primary border-primary text-white shadow-xs"
                        : isOutsidePeriod
                        ? "bg-muted/30 border-border/60 text-muted-foreground/60 hover:text-foreground hover:border-primary/40"
                        : "bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                    }`}
                  >
                    <span suppressHydrationWarning>{day}</span>
                    <span className="tabular-nums opacity-90" suppressHydrationWarning>{num}</span>
                    {hasOverride && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${active ? "bg-white" : "bg-warning"}`}
                        title="Tanggal ini memiliki penyesuaian harian"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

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
            {/* Baris Filter Pil Jenjang (Wrap rapi tanpa overflow horizontal) */}
            <div className="flex flex-wrap items-center gap-1.5">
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
                              {k.is_overridden && isUnitOn && (
                                <span className="rounded bg-lightwarning px-1.5 py-0.5 text-[11px] font-semibold text-warning">
                                  Disesuaikan
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                              <span>PIC: {k.nama_kader || "-"}</span>
                              {k.telepon && <span>&middot; {k.telepon}</span>}
                              {indCount > 0 && (
                                <span className="text-success font-medium">&middot; {indCount} individu</span>
                              )}
                              {k.note && (
                                <span className="text-warning font-medium">&middot; {k.note}</span>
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
                                onClick={() => openAdjustModal(k)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightwarning hover:text-warning transition-colors"
                                title="Sesuaikan Porsi Harian"
                              >
                                <Icon icon="solar:tuning-2-linear" width={15} height={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditKelompok(k)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                                title="Edit Profil Master Unit"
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

      {/* MODAL PENYESUAIAN PORSI HARIAN (SEMENTARA VS PERMANEN KE DEPAN + HYBRID INDIVIDU) */}
      <SbModal
        open={Boolean(adjustUnit)}
        onClose={() => setAdjustUnit(null)}
        title={`Sesuaikan Porsi — ${adjustUnit?.nama_kelompok || ""}`}
        subtitle={`Tanggal aktif: ${formatDateLongId(selectedDate)}`}
        widthClassName="max-w-xl"
      >
        {(() => {
          const prevTotal =
            (Number(adjustUnit?.porsi_kecil) || 0) +
            (Number(adjustUnit?.porsi_besar) || 0) +
            (Number(adjustUnit?.guru) || 0) +
            (Number(adjustUnit?.balita) || 0) +
            (Number(adjustUnit?.bumil) || 0) +
            (Number(adjustUnit?.busui) || 0) +
            (Number(adjustUnit?.lainnya) || 0);
          const nextKecil = (Number(adjustForm.porsi_kecil) || 0) + (Number(adjustForm.balita) || 0);
          const nextBesar =
            (Number(adjustForm.porsi_besar) || 0) +
            (Number(adjustForm.guru) || 0) +
            (Number(adjustForm.bumil) || 0) +
            (Number(adjustForm.busui) || 0);
          const nextTotal = nextKecil + nextBesar + (Number(adjustForm.lainnya) || 0);
          const delta = nextTotal - prevTotal;

          return (
            <form onSubmit={handleSaveAdjust} className="space-y-4">
              {/* Ringkasan Live Total & Selisih + Hybrid Helper */}
              <div className="rounded-[7px] border border-border bg-muted/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <div>
                    <span className="block text-[11px] text-muted-foreground">Total Porsi</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-base font-bold text-foreground tabular-nums">
                        {nextTotal.toLocaleString("id-ID")}
                      </span>
                      {delta !== 0 && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                            delta > 0
                              ? "bg-lightsuccess text-success"
                              : "bg-lighterror text-error"
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="h-7 w-px bg-border hidden sm:block" />
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <div>
                      <span className="block text-[11px] text-muted-foreground">Kecil (BGN)</span>
                      <span className="font-semibold text-foreground">{nextKecil}</span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground">Besar (BGN)</span>
                      <span className="font-semibold text-foreground">{nextBesar}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={calcLoading}
                  onClick={() => void handleCalcFromIndividuals()}
                  className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[7px] border border-primary/30 bg-lightprimary hover:bg-primary hover:text-white px-3 text-[11px] font-semibold text-primary transition-colors disabled:opacity-50"
                >
                  <Icon
                    icon={calcLoading ? "solar:refresh-linear" : "solar:users-group-rounded-linear"}
                    width={14}
                    height={14}
                    className={calcLoading ? "animate-spin" : ""}
                  />
                  <span>{calcLoading ? "Menghitung..." : "Hitung dari Individu"}</span>
                </button>
              </div>

              {calcInfo && (
                <p className="text-[11px] font-medium text-primary bg-lightprimary/60 rounded-[7px] px-3 py-2">
                  {calcInfo}
                </p>
              )}

              {/* Grid Input dengan Quick Stepper Bersih (Tanpa Spin Arrow Browser) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    ["porsi_kecil", "Porsi Kecil", "Siswa · Rp8rb"],
                    ["balita", "Balita", "B3 · Rp8rb"],
                    ["porsi_besar", "Porsi Besar", "Siswa · Rp10rb"],
                    ["guru", "Guru / Tendik", "Rp10rb"],
                    ["bumil", "Ibu Hamil", "B3 · Rp10rb"],
                    ["busui", "Ibu Menyusui", "B3 · Rp10rb"],
                  ] as const
                ).map(([field, label, hint]) => (
                  <div
                    key={field}
                    className="rounded-[7px] border border-border bg-background p-2.5 space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <label className="text-xs font-semibold text-foreground truncate">
                        {label}
                      </label>
                      <span className="text-[11px] text-muted-foreground shrink-0">{hint}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustForm((p) => ({
                            ...p,
                            [field]: Math.max(0, Number(p[field]) - 1),
                          }))
                        }
                        aria-label={`Kurangi ${label}`}
                        className="h-9 w-8 shrink-0 rounded-[7px] border border-border bg-card hover:bg-lighterror hover:text-error hover:border-error/30 text-sm font-bold transition-colors active:scale-95"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={adjustForm[field]}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          setAdjustForm((p) => ({
                            ...p,
                            [field]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="h-9 w-full min-w-0 rounded-[7px] border border-border bg-card px-2 text-center text-sm font-bold tabular-nums text-foreground outline-none focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustForm((p) => ({ ...p, [field]: Number(p[field]) + 1 }))
                        }
                        aria-label={`Tambah ${label}`}
                        className="h-9 w-8 shrink-0 rounded-[7px] border border-border bg-card hover:bg-lightsuccess hover:text-success hover:border-success/30 text-sm font-bold transition-colors active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Catatan Perubahan */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Catatan Perubahan (Opsional)
                </label>
                <input
                  type="text"
                  value={adjustForm.note}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, note: e.target.value }))}
                  placeholder="Contoh: +1 Balita lahir, +1 Bumil baru, atau Kelas 6 studi tur"
                  className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                />
              </div>

              {/* Pilihan Lingkup: Hanya Tanggal Ini vs Mulai Tanggal Ini Ke Depan */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-foreground">
                  Berlakukan Perubahan Untuk:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAdjustScope("this_date")}
                    className={`flex items-start gap-2.5 text-left rounded-[7px] border p-3 transition-all ${
                      adjustScope === "this_date"
                        ? "border-primary bg-lightprimary/50 ring-1 ring-primary"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        adjustScope === "this_date"
                          ? "border-primary bg-primary text-white"
                          : "border-muted-foreground/40 bg-card"
                      }`}
                    >
                      {adjustScope === "this_date" && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground">Hanya tanggal ini</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Sementara untuk {selectedDate}; besok kembali normal.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdjustScope("from_this_date")}
                    className={`flex items-start gap-2.5 text-left rounded-[7px] border p-3 transition-all ${
                      adjustScope === "from_this_date"
                        ? "border-primary bg-lightprimary/50 ring-1 ring-primary"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        adjustScope === "from_this_date"
                          ? "border-primary bg-primary text-white"
                          : "border-muted-foreground/40 bg-card"
                      }`}
                    >
                      {adjustScope === "from_this_date" && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground">
                        Mulai tanggal ini ke depan
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Permanen (balita lahir/bumil baru); hari sebelumnya tetap aman.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setAdjustUnit(null)}
                  className="h-10 sm:h-9 px-4 rounded-[7px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAdjust}
                  className="h-10 sm:h-9 px-4 rounded-[7px] bg-primary hover:bg-primaryemphasis text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
                >
                  {savingAdjust ? "Menyimpan..." : "Simpan Penyesuaian"}
                </button>
              </div>
            </form>
          );
        })()}
      </SbModal>
    </div>
  );
}
