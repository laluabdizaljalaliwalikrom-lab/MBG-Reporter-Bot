"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
import CutoutRefineModal from "@/components/features/reports/CutoutRefineModal";
import { usePeriod } from "@/context/PeriodContext";
import { fetchCachedJson } from "@/lib/client-cache";
import type { SppgData } from "@/types/sppg";
import type { Report } from "@/types/report";
import type { useReportForm } from "@/hooks/useReportForm";

interface PlannerMenuItem {
  id: string;
  nama_menu: string;
  tanggal?: string | null;
  period_id?: string | null;
  is_template?: boolean;
  menu_data?: {
    porsi_besar?: { nilai_gizi?: Record<string, number> };
    porsi_kecil?: { sama_dengan?: string | null; nilai_gizi?: Record<string, number> };
  };
  sppg_data?: Partial<SppgData> | null;
}

interface KpmUnitRow {
  id: string;
  nama_kelompok?: string;
  porsi_kecil?: number;
  porsi_besar?: number;
  guru?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
}

interface KpmOverride {
  is_active?: boolean;
  porsi_kecil?: number;
  porsi_besar?: number;
  guru?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
}

interface LaporanFormTabProps {
  sppgList: SppgData[];
  reports: Report[];
  form: ReturnType<typeof useReportForm>;
}

const GIZI_FIELDS = [
  { key: "Energi", label: "Energi", unit: "kkal" },
  { key: "Protein", label: "Protein", unit: "g" },
  { key: "Lemak", label: "Lemak", unit: "g" },
  { key: "Karbohidrat", label: "Karbohidrat", unit: "g" },
  { key: "Serat", label: "Serat", unit: "g" },
] as const;

function shiftIsoDate(iso: string, deltaDays: number): string {
  const base = iso ? new Date(`${iso.slice(0, 10)}T00:00:00`) : new Date();
  if (isNaN(base.getTime())) return new Date().toISOString().split("T")[0];
  base.setDate(base.getDate() + deltaDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function LaporanFormTab({
  sppgList,
  form,
}: LaporanFormTabProps) {
  const { activePeriod, activePeriodId } = usePeriod();
  const {
    formSppgName,
    setFormSppgName,
    formTanggal,
    setFormTanggal,
    formMenu,
    setFormMenu,
    formPorsiBesar,
    setFormPorsiBesar,
    formPorsiKecil,
    setFormPorsiKecil,
    formBalita,
    setFormBalita,
    formBumil,
    setFormBumil,
    formBusui,
    setFormBusui,
    formGiziBesar,
    setFormGiziBesar,
    formGiziKecil,
    setFormGiziKecil,
    formImageBase64,
    formOriginalImageBase64,
    formCutoutImageBase64,
    formRawCutoutImageBase64,
    autoCutoutEnabled,
    isCuttingOut,
    cutoutProgress,
    toggleAutoCutout,
    applyRefinedCutout,
    formIsSubmitting,
    editingReportId,
    editingExistingPhotoUrl,
    resetReportForm,
    handleImageChange,
    handleSelectSppg,
    handleManualSubmit,
  } = form;

  const activeSppg = sppgList[0] || null;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showRefineModal, setShowRefineModal] = useState(false);
  const lastAutoMenuDateRef = useRef<string>("");
  const hasAutoSyncedPortionsRef = useRef<boolean>(false);

  // Auto-bind single SPPG when empty
  useEffect(() => {
    if (!formSppgName && activeSppg?.nama_sppg) {
      const t = setTimeout(() => {
        handleSelectSppg(activeSppg.nama_sppg);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [formSppgName, activeSppg?.nama_sppg, handleSelectSppg]);

  // 1. Fetch Menu Planner (cached) for auto-fill Nama Menu matching date
  const [plannerMenus, setPlannerMenus] = useState<PlannerMenuItem[]>([]);
  const [selectedPlannerMenuId, setSelectedPlannerMenuId] = useState<string>("");

  useEffect(() => {
    let isMounted = true;
    fetchCachedJson<{ status?: string; data?: PlannerMenuItem[] }>("/api/menus")
      .then((json) => {
        if (isMounted && json.status === "success" && Array.isArray(json.data)) {
          setPlannerMenus(json.data.filter((m) => !m.is_template));
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const periodMenus = useMemo(() => {
    if (!activePeriod) return plannerMenus;
    const start = activePeriod.start_date.slice(0, 10);
    const end = activePeriod.end_date.slice(0, 10);
    return plannerMenus.filter((m) => {
      if (m.period_id && m.period_id === activePeriod.id) return true;
      const tgl = (m.tanggal || "").slice(0, 10);
      return Boolean(tgl && tgl >= start && tgl <= end);
    });
  }, [plannerMenus, activePeriod]);

  const matchingMenuForDate = useMemo(() => {
    if (!formTanggal) return null;
    return (
      periodMenus.find((m) => (m.tanggal || "").slice(0, 10) === formTanggal) ||
      plannerMenus.find((m) => (m.tanggal || "").slice(0, 10) === formTanggal) ||
      null
    );
  }, [periodMenus, plannerMenus, formTanggal]);

  // Auto-fill Nama Menu matching active date (skip in edit mode)
  useEffect(() => {
    if (editingReportId || !formTanggal || !matchingMenuForDate) return;
    const key = `${formTanggal}:${matchingMenuForDate.id}`;
    if (lastAutoMenuDateRef.current === key) return;
    lastAutoMenuDateRef.current = key;
    const t = setTimeout(() => {
      setFormMenu(matchingMenuForDate.nama_menu);
      setSelectedPlannerMenuId(matchingMenuForDate.id);
    }, 0);
    return () => clearTimeout(t);
  }, [editingReportId, formTanggal, matchingMenuForDate, setFormMenu]);

  // 2. Auto-sync Jumlah Distribusi from active Beneficiaries (ON)
  const [syncingPortions, setSyncingPortions] = useState(false);
  const [activeUnitsCount, setActiveUnitsCount] = useState<number | null>(null);

  const syncPortionsFromBeneficiaries = useCallback(async () => {
    setSyncingPortions(true);
    try {
      const [kRes, psRes] = await Promise.all([
        fetchCachedJson<{ status?: string; data?: KpmUnitRow[] }>("/api/kelompok-penerima-manfaat"),
        activePeriodId
          ? fetchCachedJson<{ status?: string; data?: Record<string, KpmOverride> }>(
              `/api/kelompok-penerima-manfaat/period-state?period_id=${encodeURIComponent(activePeriodId)}`
            )
          : Promise.resolve({ status: "success", data: {} as Record<string, KpmOverride> }),
      ]);
      const units = kRes?.status === "success" && Array.isArray(kRes.data) ? kRes.data : [];
      const overrides = psRes?.status === "success" && psRes.data ? psRes.data : {};

      if (units.length === 0) return;

      let besar = 0;
      let kecil = 0;
      let balita = 0;
      let bumil = 0;
      let busui = 0;
      let onCount = 0;

      for (const u of units) {
        const ov = overrides[u.id] || {};
        if (ov.is_active === false) continue;
        onCount += 1;
        besar += Number(ov.porsi_besar ?? u.porsi_besar ?? 0) + Number(ov.guru ?? u.guru ?? 0);
        kecil += Number(ov.porsi_kecil ?? u.porsi_kecil ?? 0);
        balita += Number(ov.balita ?? u.balita ?? 0);
        bumil += Number(ov.bumil ?? u.bumil ?? 0);
        busui += Number(ov.busui ?? u.busui ?? 0);
      }

      setActiveUnitsCount(onCount);
      setFormPorsiBesar(besar);
      setFormPorsiKecil(kecil);
      setFormBalita(balita);
      setFormBumil(bumil);
      setFormBusui(busui);
    } catch {
      // ignore
    } finally {
      setSyncingPortions(false);
    }
  }, [
    activePeriodId,
    setFormPorsiBesar,
    setFormPorsiKecil,
    setFormBalita,
    setFormBumil,
    setFormBusui,
  ]);

  useEffect(() => {
    if (editingReportId || hasAutoSyncedPortionsRef.current) return;
    hasAutoSyncedPortionsRef.current = true;
    const t = setTimeout(() => {
      void syncPortionsFromBeneficiaries();
    }, 0);
    return () => clearTimeout(t);
  }, [editingReportId, syncPortionsFromBeneficiaries]);

  const handleApplyNutritionFromMenu = (menuItem: PlannerMenuItem | null | undefined) => {
    if (!menuItem?.menu_data) return;
    const rawData = menuItem.menu_data;
    const gb = rawData.porsi_besar?.nilai_gizi;
    if (gb) {
      setFormGiziBesar({
        Energi: Number(gb.energi || 0),
        Protein: Number(gb.protein || 0),
        Lemak: Number(gb.lemak || 0),
        Karbohidrat: Number(gb.karbohidrat || 0),
        Serat: Number(gb.serat || 0),
      });
    }
    const isKecilSame = rawData.porsi_kecil?.sama_dengan != null;
    const gk = isKecilSame
      ? rawData.porsi_besar?.nilai_gizi
      : rawData.porsi_kecil?.nilai_gizi || rawData.porsi_besar?.nilai_gizi;
    if (gk) {
      setFormGiziKecil({
        Energi: Number(gk.energi || 0),
        Protein: Number(gk.protein || 0),
        Lemak: Number(gk.lemak || 0),
        Karbohidrat: Number(gk.karbohidrat || 0),
        Serat: Number(gk.serat || 0),
      });
    }
  };

  const handleSelectPlannerMenu = (id: string) => {
    setSelectedPlannerMenuId(id);
    const found = periodMenus.find((m) => m.id === id) || plannerMenus.find((m) => m.id === id);
    if (!found) return;
    setFormMenu(found.nama_menu);
    if (found.tanggal && !formTanggal) setFormTanggal(found.tanggal);
    if (found.sppg_data?.nama_sppg && !formSppgName) setFormSppgName(found.sppg_data.nama_sppg);
  };

  const totalBeneficiaries =
    (formPorsiBesar || 0) +
    (formPorsiKecil || 0) +
    (formBalita || 0) +
    (formBumil || 0) +
    (formBusui || 0);

  const totalB3 = (formBalita || 0) + (formBumil || 0) + (formBusui || 0);
  const hasPhoto = Boolean(formImageBase64 || editingExistingPhotoUrl);
  const isCutoutShown = Boolean(autoCutoutEnabled && formCutoutImageBase64);

  const menuChips = useMemo(
    () =>
      (formMenu || "")
        .split(/[\n,*•]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [formMenu]
  );

  const handleJumpToday = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    setFormTanggal(`${y}-${m}-${d}`);
  };

  return (
    <div className="space-y-5">
      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              {editingReportId ? "Edit Laporan Harian" : "Laporan Harian"}
            </h2>
            {editingReportId && (
              <Badge color="warning" variant="solid" size="sm">
                Mode Edit
              </Badge>
            )}
            {activePeriod && (
              <span className="inline-flex items-center rounded-full bg-lightprimary px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {activePeriod.name}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {activeSppg ? activeSppg.nama_sppg : "SPPG Aktif"} · Input menu harian, distribusi porsi, dan pratinjau poster.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 rounded-[7px] border border-border bg-card px-3.5 py-2 shrink-0 self-start sm:self-auto">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-lightprimary text-primary">
            <Icon icon="solar:bowl-spoon-linear" width={16} height={16} />
          </span>
          <div>
            <span className="text-[11px] text-muted-foreground block leading-none">Total Distribusi</span>
            <span className="text-sm font-bold text-primary tabular-nums">
              {totalBeneficiaries.toLocaleString("id-ID")} porsi
            </span>
          </div>
        </div>
      </div>

      <div className="animate-ui-enter grid grid-cols-12 gap-5 items-start">
        {/* ===================================================================
            KOLOM KIRI (7 COLS): FORM RINGKAS — TANGGAL, MENU, PORSI, MATRIKS GIZI
           =================================================================== */}
        <div className="col-span-12 lg:col-span-7 space-y-4">
          <CardBox className="p-5">
            <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
              {/* 1. Tanggal Distribusi & Tarik Menu Planner (Sejajar Rapi) + Nama Menu Full-Width */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      Tanggal Distribusi
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setFormTanggal(shiftIsoDate(formTanggal, -1))}
                        title="Hari sebelumnya"
                        className="h-9 w-8 shrink-0 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary flex items-center justify-center text-muted-foreground transition-colors"
                      >
                        <Icon icon="solar:alt-arrow-left-linear" width={15} height={15} />
                      </button>
                      <input
                        type="date"
                        value={formTanggal}
                        onChange={(e) => setFormTanggal(e.target.value)}
                        className="h-9 flex-1 min-w-0 rounded-[7px] border border-border bg-card px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setFormTanggal(shiftIsoDate(formTanggal, 1))}
                        title="Hari berikutnya"
                        className="h-9 w-8 shrink-0 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary flex items-center justify-center text-muted-foreground transition-colors"
                      >
                        <Icon icon="solar:alt-arrow-right-linear" width={15} height={15} />
                      </button>
                      <button
                        type="button"
                        onClick={handleJumpToday}
                        className="h-9 px-2.5 shrink-0 rounded-[7px] border border-border bg-muted/50 hover:bg-lightprimary hover:text-primary text-[11px] font-semibold text-foreground transition-colors"
                      >
                        Hari Ini
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        Tarik dari Menu Planner
                      </label>
                      {matchingMenuForDate && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                          <Icon icon="solar:check-circle-bold" width={13} height={13} />
                          Terisi otomatis
                        </span>
                      )}
                    </div>
                    <select
                      value={selectedPlannerMenuId}
                      onChange={(e) => handleSelectPlannerMenu(e.target.value)}
                      aria-label="Pilih menu dari Menu Planner"
                      className="h-9 w-full rounded-[7px] border border-border bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                    >
                      <option value="">
                        — Pilih menu periode ini ({periodMenus.length}) —
                      </option>
                      {periodMenus.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.tanggal ? `[${m.tanggal.slice(0, 10)}] ` : ""}
                          {m.nama_menu}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Menu Makanan Harian
                  </label>
                  <input
                    type="text"
                    value={formMenu}
                    onChange={(e) => setFormMenu(e.target.value)}
                    placeholder="Contoh: Nasi Putih, Ayam Goreng, Tempe Orek, Sayur Sop, Jeruk"
                    className="h-9 w-full rounded-[7px] border border-border bg-card px-3 text-xs font-medium text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* 2. Strip Ringkas Jumlah Porsi Distribusi */}
              <div className="space-y-2 pt-3 border-t border-border">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Distribusi Porsi
                    </span>
                    {activeUnitsCount !== null && (
                      <span className="text-[11px] text-muted-foreground">
                        ({activeUnitsCount} unit penerima aktif)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={syncingPortions}
                    onClick={syncPortionsFromBeneficiaries}
                    className="inline-flex h-7 items-center gap-1 rounded-[7px] px-2 text-[11px] font-semibold text-primary hover:bg-lightprimary transition-colors disabled:opacity-50"
                  >
                    <Icon
                      icon="solar:refresh-linear"
                      width={13}
                      height={13}
                      className={syncingPortions ? "animate-spin" : ""}
                    />
                    <span>{syncingPortions ? "Menyinkronkan..." : "Sinkron Porsi"}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      ["Porsi Besar", formPorsiBesar, setFormPorsiBesar],
                      ["Porsi Kecil", formPorsiKecil, setFormPorsiKecil],
                      ["Balita", formBalita, setFormBalita],
                      ["Bumil", formBumil, setFormBumil],
                      ["Busui", formBusui, setFormBusui],
                    ] as const
                  ).map(([label, val, setter]) => (
                    <label
                      key={label}
                      className="rounded-[7px] border border-border bg-card px-2.5 py-2 focus-within:border-primary transition-colors"
                    >
                      <span className="text-[11px] text-muted-foreground block">{label}</span>
                      <input
                        type="number"
                        min={0}
                        value={val || 0}
                        onFocus={(e) => e.currentTarget.select()}
                        onClick={(e) => e.currentTarget.select()}
                        onChange={(e) => setter(Number(e.target.value) || 0)}
                        className="mt-0.5 w-full bg-transparent text-sm font-bold text-foreground tabular-nums outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* 3. Tabel Matriks Nilai Gizi Dual-Porsi (Lega & Mudah Diketik) */}
              <div className="space-y-2.5 pt-3 border-t border-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-foreground block">
                      Nilai Gizi per Porsi
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Sesuaikan manual berdasarkan hasil perhitungan ahli gizi
                    </span>
                  </div>
                  {matchingMenuForDate?.menu_data && (
                    <button
                      type="button"
                      onClick={() => handleApplyNutritionFromMenu(matchingMenuForDate)}
                      className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary hover:border-primary/30 px-2.5 text-[11px] font-semibold text-foreground transition-colors"
                    >
                      <Icon icon="solar:magic-stick-3-linear" width={13} height={13} />
                      <span>Tarik Referensi Gizi</span>
                    </button>
                  )}
                </div>

                <div className="overflow-hidden rounded-[7px] border border-border">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/50 border-b border-border text-muted-foreground">
                        <th className="py-2 px-3 text-left font-semibold w-[36%]">Zat Gizi</th>
                        <th className="py-2 px-3 text-left font-semibold w-[32%]">
                          <span className="inline-flex items-center gap-1.5 text-foreground">
                            <span className="h-2 w-2 rounded-full bg-primary" />
                            Porsi Besar
                          </span>
                        </th>
                        <th className="py-2 px-3 text-left font-semibold w-[32%]">
                          <span className="inline-flex items-center gap-1.5 text-foreground">
                            <span className="h-2 w-2 rounded-full bg-secondary" />
                            Porsi Kecil
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {GIZI_FIELDS.map(({ key, label, unit }) => (
                        <tr key={key} className="hover:bg-muted/20 transition-colors">
                          <td className="py-2 px-3 font-medium text-foreground">{label}</td>
                          <td className="py-1.5 px-2.5">
                            <div className="relative flex items-center">
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={formGiziBesar[key] || 0}
                                onFocus={(e) => e.currentTarget.select()}
                                onClick={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  setFormGiziBesar({
                                    ...formGiziBesar,
                                    [key]: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 w-full rounded-md border border-border bg-transparent pl-2.5 pr-10 text-right text-xs font-semibold text-foreground tabular-nums outline-none focus:border-primary"
                              />
                              <span className="pointer-events-none absolute right-2.5 text-[11px] font-medium text-muted-foreground">
                                {unit}
                              </span>
                            </div>
                          </td>
                          <td className="py-1.5 px-2.5">
                            <div className="relative flex items-center">
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={formGiziKecil[key] || 0}
                                onFocus={(e) => e.currentTarget.select()}
                                onClick={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  setFormGiziKecil({
                                    ...formGiziKecil,
                                    [key]: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 w-full rounded-md border border-border bg-transparent pl-2.5 pr-10 text-right text-xs font-semibold text-foreground tabular-nums outline-none focus:border-primary"
                              />
                              <span className="pointer-events-none absolute right-2.5 text-[11px] font-medium text-muted-foreground">
                                {unit}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </form>
          </CardBox>
        </div>

        {/* ===================================================================
            KOLOM KANAN (5 COLS, STICKY): STUDIO FOTO OMPRENG + LIVE PREVIEW
           =================================================================== */}
        <div className="col-span-12 lg:col-span-5 lg:sticky lg:top-[84px]">
          <CardBox className="p-5 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />

            {/* Header Studio Foto */}
            <div className="flex items-center justify-between gap-2">
              <div>
                <h5 className="text-sm font-bold text-foreground">Studio Foto Ompreng</h5>
                <p className="text-[11px] text-muted-foreground">
                  Otomatis potong latar (BRIA RMBG-1.4) untuk poster
                </p>
              </div>
              <button
                type="button"
                disabled={isCuttingOut}
                onClick={() => void toggleAutoCutout()}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-50 ${
                  autoCutoutEnabled
                    ? "bg-lightprimary text-primary border-primary/30"
                    : "bg-muted text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                <Icon icon="solar:magic-stick-3-linear" width={13} height={13} />
                <span>AI Cutout: {autoCutoutEnabled ? "ON" : "OFF"}</span>
              </button>
            </div>

            {/* Area Preview / Dropzone 4:3 */}
            {hasPhoto ? (
              <div className="space-y-2.5">
                <div
                  className="relative aspect-[4/3] w-full rounded-[7px] border border-border overflow-hidden flex items-center justify-center p-3"
                  style={
                    isCutoutShown
                      ? {
                          backgroundImage:
                            "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
                          backgroundSize: "16px 16px",
                          backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                          backgroundColor: "#f8fafc",
                        }
                      : { backgroundColor: "var(--muted)" }
                  }
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={formImageBase64 || editingExistingPhotoUrl || ""}
                    alt="Preview foto ompreng"
                    className={`h-full w-full ${isCutoutShown ? "object-contain drop-shadow-md" : "object-cover"}`}
                  />

                  {/* Status Pill di pojok */}
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-card/90 backdrop-blur-sm border border-border px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCuttingOut ? "bg-warning animate-pulse" : "bg-success"
                      }`}
                    />
                    {isCuttingOut
                      ? "Memproses AI Cutout..."
                      : isCutoutShown
                        ? "PNG Transparan Siap"
                        : "Foto Utuh"}
                  </span>
                </div>

                {/* Progress Bar AI Cutout */}
                {isCuttingOut && cutoutProgress && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-medium text-primary">
                      <span>{cutoutProgress.label}</span>
                      <span className="tabular-nums font-semibold">{cutoutProgress.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-primary/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${cutoutProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Toolbar Aksi Foto */}
                <div className="flex items-center gap-2">
                  {autoCutoutEnabled &&
                    formRawCutoutImageBase64 &&
                    (formOriginalImageBase64 || editingExistingPhotoUrl) && (
                      <button
                        type="button"
                        disabled={isCuttingOut}
                        onClick={() => setShowRefineModal(true)}
                        className="flex-1 inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] bg-lightprimary hover:bg-primary hover:text-white text-xs font-semibold text-primary transition-colors disabled:opacity-50"
                      >
                        <Icon icon="solar:pen-new-round-linear" width={14} height={14} />
                        <span>Rapikan Kuas</span>
                      </button>
                    )}
                  <button
                    type="button"
                    disabled={isCuttingOut}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary text-xs font-semibold text-foreground transition-colors disabled:opacity-50"
                  >
                    <Icon icon="solar:camera-linear" width={14} height={14} />
                    <span>Ganti Foto</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="aspect-[4/3] w-full rounded-[7px] border border-dashed border-border hover:border-primary bg-muted/30 hover:bg-lightprimary/30 p-5 flex flex-col items-center justify-center gap-2 text-center transition-colors group"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-lightprimary text-primary group-hover:scale-105 transition-transform">
                  <Icon icon="solar:camera-add-linear" width={22} height={22} />
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">
                    Unggah Foto Ompreng Makanan
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[260px]">
                    JPG / PNG / WebP — latar belakang akan diseleksi otomatis oleh AI
                  </p>
                </div>
              </button>
            )}

            {/* Live Summary Ringkas */}
            <div className="rounded-[7px] border border-border bg-muted/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider">
                  Ringkasan Live
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formTanggal || "Belum pilih tanggal"}
                </span>
              </div>

              {menuChips.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {menuChips.map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="rounded-md bg-card border border-border px-2 py-0.5 text-[11px] font-medium text-foreground"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] italic text-muted-foreground">
                  Menu harian belum diisi...
                </p>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-[11px]">
                <div>
                  <span className="text-muted-foreground block">Porsi</span>
                  <span className="font-bold text-foreground tabular-nums">
                    B:{formPorsiBesar || 0} · K:{formPorsiKecil || 0}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">B3</span>
                  <span className="font-bold text-foreground tabular-nums">{totalB3} porsi</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Energi (B/K)</span>
                  <span className="font-bold text-foreground tabular-nums">
                    {formGiziBesar.Energi || 0}/{formGiziKecil.Energi || 0}
                  </span>
                </div>
              </div>
            </div>

            {/* Tombol Aksi Utama */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={formIsSubmitting || isCuttingOut}
                onClick={handleManualSubmit}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[7px] bg-primary hover:bg-primaryemphasis text-xs font-semibold text-white transition-colors disabled:opacity-60"
              >
                <Icon
                  icon={formIsSubmitting || isCuttingOut ? "solar:refresh-linear" : "solar:eye-linear"}
                  width={16}
                  height={16}
                  className={formIsSubmitting || isCuttingOut ? "animate-spin" : ""}
                />
                <span>
                  {isCuttingOut
                    ? "Menyeleksi Objek Ompreng..."
                    : formIsSubmitting
                      ? "Menyiapkan Pratinjau..."
                      : editingReportId
                        ? "Pratinjau Perubahan"
                        : "Pratinjau Poster & Laporan"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  lastAutoMenuDateRef.current = "";
                  hasAutoSyncedPortionsRef.current = false;
                  resetReportForm();
                }}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary text-xs font-medium text-muted-foreground transition-colors"
              >
                <Icon icon="solar:restart-linear" width={14} height={14} />
                <span>{editingReportId ? "Batal Edit" : "Reset Formulir"}</span>
              </button>
            </div>
          </CardBox>
        </div>
      </div>

      <CutoutRefineModal
        open={showRefineModal}
        originalSrc={formOriginalImageBase64 || editingExistingPhotoUrl || ""}
        rawCutoutSrc={formRawCutoutImageBase64}
        onClose={() => setShowRefineModal(false)}
        onSave={applyRefinedCutout}
      />
    </div>
  );
}
