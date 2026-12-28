"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Icon } from "@iconify/react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
import CutoutRefineModal from "@/components/features/reports/CutoutRefineModal";
import { usePeriod } from "@/context/PeriodContext";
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
  { key: "Karbohidrat", label: "Karbo", unit: "g" },
  { key: "Serat", label: "Serat", unit: "g" },
] as const;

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

  // Auto-bind 1 SPPG saat form kosong
  useEffect(() => {
    if (!formSppgName && activeSppg?.nama_sppg) {
      const t = setTimeout(() => {
        handleSelectSppg(activeSppg.nama_sppg);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [formSppgName, activeSppg?.nama_sppg, handleSelectSppg]);

  // 1. Fetch Menu Planner untuk auto-fill Nama Menu sesuai tanggal berjalan
  const [plannerMenus, setPlannerMenus] = useState<PlannerMenuItem[]>([]);
  const [selectedPlannerMenuId, setSelectedPlannerMenuId] = useState<string>("");

  useEffect(() => {
    let isMounted = true;
    fetch("/api/menus")
      .then((r) => r.json())
      .then((json) => {
        if (isMounted && json.status === "success" && Array.isArray(json.data)) {
          setPlannerMenus(json.data.filter((m: PlannerMenuItem) => !m.is_template));
        }
      })
      .catch(() => {
        // ignore
      });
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

  // Otomatis isi Nama Menu sesuai hari berjalan (tanpa menimpa saat Mode Edit)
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

  // 2. Fetch & sinkron otomatis Jumlah Distribusi dari Penerima Manfaat Aktif (ON)
  const [syncingPortions, setSyncingPortions] = useState(false);
  const [activeUnitsCount, setActiveUnitsCount] = useState<number | null>(null);

  const syncPortionsFromBeneficiaries = useCallback(async () => {
    setSyncingPortions(true);
    try {
      const [kRes, psRes] = await Promise.all([
        fetch("/api/kelompok-penerima-manfaat").then((r) => r.json()),
        activePeriodId
          ? fetch(`/api/kelompok-penerima-manfaat/period-state?period_id=${encodeURIComponent(activePeriodId)}`).then((r) => r.json())
          : Promise.resolve({ status: "success", data: {} }),
      ]);
      const units: KpmUnitRow[] = kRes?.status === "success" && Array.isArray(kRes.data) ? kRes.data : [];
      const overrides: Record<string, KpmOverride> =
        psRes?.status === "success" && psRes.data ? psRes.data : {};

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

  // Auto-sync porsi saat halaman pertama dibuka (hanya jika bukan Mode Edit)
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

  const hasPhoto = Boolean(formImageBase64 || editingExistingPhotoUrl);
  const hasGizi = Boolean(
    formGiziBesar.Energi > 0 ||
      formGiziBesar.Protein > 0 ||
      formGiziKecil.Energi > 0 ||
      formGiziKecil.Protein > 0
  );

  const checklist = [
    { label: "Tanggal distribusi", ok: Boolean(formTanggal), detail: formTanggal || "Belum dipilih" },
    { label: "Nama menu harian", ok: Boolean(formMenu.trim()), detail: formMenu.trim() ? "Terisi" : "Belum diisi" },
    {
      label: "Jumlah porsi distribusi",
      ok: totalBeneficiaries > 0,
      detail: `${totalBeneficiaries.toLocaleString("id-ID")} porsi`,
    },
    {
      label: "Nilai gizi (manual)",
      ok: hasGizi,
      detail: hasGizi ? `B: ${formGiziBesar.Energi} · K: ${formGiziKecil.Energi} kkal` : "Belum diisi",
    },
    {
      label: "Foto dokumentasi",
      ok: hasPhoto,
      detail: hasPhoto ? "Siap untuk poster" : "Opsional / belum ada",
    },
  ];
  const readyCount = checklist.filter((c) => c.ok).length;

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Laporan Harian" />

      <div className="grid grid-cols-12 gap-4 items-start">
        {/* ─── KOLOM KIRI: FORM INPUT LAPORAN (8 COLS) ────────────────────── */}
        <div className="col-span-12 lg:col-span-8">
          <CardBox className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-border">
              <div>
                <h5 className="text-base font-semibold text-foreground">
                  {editingReportId ? "Edit Laporan Harian" : "Buat Laporan Distribusi Harian"}
                </h5>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeSppg
                    ? `${activeSppg.nama_sppg}${activePeriod ? ` · Periode: ${activePeriod.name}` : ""}`
                    : "Nama menu & jumlah porsi terisi otomatis, nilai gizi disesuaikan manual."}
                </p>
              </div>
              {editingReportId ? (
                <Badge color="warning" variant="solid">Mode Edit</Badge>
              ) : (
                <Badge color="primary">
                  {totalBeneficiaries.toLocaleString("id-ID")} Porsi
                </Badge>
              )}
            </div>

            <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
              {/* 1. Tanggal & Nama Menu (Auto dari Menu Planner sesuai hari berjalan) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1.5">
                    Tanggal Distribusi
                  </label>
                  <input
                    type="date"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <label className="text-xs font-medium text-foreground">
                      Menu Makanan Harian
                    </label>
                    {matchingMenuForDate ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-lightsuccess px-2 py-0.5 text-[10px] font-medium text-success">
                        <Icon icon="solar:check-circle-linear" width={12} height={12} />
                        Otomatis dari Menu {formTanggal}
                      </span>
                    ) : (
                      <select
                        value={selectedPlannerMenuId}
                        onChange={(e) => handleSelectPlannerMenu(e.target.value)}
                        aria-label="Pilih menu dari Menu Planner"
                        className="h-6 max-w-[200px] rounded border border-border bg-card px-2 text-[11px] font-medium text-primary outline-none focus:border-primary"
                      >
                        <option value="">Tarik dari Menu Planner ({periodMenus.length})</option>
                        {periodMenus.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.tanggal ? `[${m.tanggal}] ` : ""}{m.nama_menu}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formMenu}
                    onChange={(e) => setFormMenu(e.target.value)}
                    placeholder="Contoh: Nasi Putih, Ayam Goreng, Tempe Orek, Sayur Sop, Jeruk"
                    className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* 2. Jumlah Porsi Distribusi (Auto dari Penerima Manfaat Aktif ON) */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-foreground">
                      Jumlah Porsi Distribusi
                    </label>
                    {activeUnitsCount !== null && (
                      <span className="rounded-full bg-lightprimary px-2 py-0.5 text-[10px] font-medium text-primary">
                        {activeUnitsCount} unit ON
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={syncingPortions}
                    onClick={syncPortionsFromBeneficiaries}
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-lightprimary hover:bg-primary hover:text-white px-2.5 text-[11px] font-medium text-primary transition-colors disabled:opacity-50"
                  >
                    <Icon
                      icon="solar:refresh-linear"
                      width={13}
                      height={13}
                      className={syncingPortions ? "animate-spin" : ""}
                    />
                    <span>{syncingPortions ? "Menyinkronkan..." : "Sinkron Porsi Aktif"}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {(
                    [
                      ["Porsi Besar", formPorsiBesar, setFormPorsiBesar],
                      ["Porsi Kecil", formPorsiKecil, setFormPorsiKecil],
                      ["Balita", formBalita, setFormBalita],
                      ["Bumil", formBumil, setFormBumil],
                      ["Busui", formBusui, setFormBusui],
                    ] as const
                  ).map(([label, val, setter]) => (
                    <div
                      key={label}
                      className="rounded-[7px] border border-border bg-muted/40 p-2.5"
                    >
                      <span className="text-[11px] font-medium text-muted-foreground block mb-1">
                        {label}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={val || 0}
                        onChange={(e) => setter(Number(e.target.value) || 0)}
                        className="h-8 w-full rounded-md border border-border bg-card px-2 text-right text-xs font-semibold text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Nilai Gizi Dual-Porsi (Disesuaikan Manual) */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-foreground">
                    Nilai Gizi per Porsi <span className="font-normal text-muted-foreground">(Input Manual)</span>
                  </label>
                  {matchingMenuForDate?.menu_data && (
                    <button
                      type="button"
                      onClick={() => handleApplyNutritionFromMenu(matchingMenuForDate)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-2.5 text-[11px] font-medium text-muted-foreground transition-colors"
                    >
                      <Icon icon="solar:magic-stick-3-linear" width={13} height={13} />
                      <span>Tarik Referensi Gizi Menu</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-[7px] border border-border bg-muted/30 p-3 space-y-2">
                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-primary" />
                      Porsi Besar (SD 4–6, SMP, SMA, B3)
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {GIZI_FIELDS.map(({ key, label, unit }) => (
                        <div key={key}>
                          <label className="text-[10px] text-muted-foreground block mb-0.5 truncate">
                            {label} <span className="opacity-70">({unit})</span>
                          </label>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={formGiziBesar[key] || 0}
                            onChange={(e) =>
                              setFormGiziBesar({ ...formGiziBesar, [key]: Number(e.target.value) || 0 })
                            }
                            className="h-8 w-full rounded-md border border-border bg-card px-1.5 text-right text-xs font-semibold text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[7px] border border-border bg-muted/30 p-3 space-y-2">
                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-secondary" />
                      Porsi Kecil (Balita, PAUD/TK, SD 1–3)
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {GIZI_FIELDS.map(({ key, label, unit }) => (
                        <div key={key}>
                          <label className="text-[10px] text-muted-foreground block mb-0.5 truncate">
                            {label} <span className="opacity-70">({unit})</span>
                          </label>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={formGiziKecil[key] || 0}
                            onChange={(e) =>
                              setFormGiziKecil({ ...formGiziKecil, [key]: Number(e.target.value) || 0 })
                            }
                            className="h-8 w-full rounded-md border border-border bg-card px-1.5 text-right text-xs font-semibold text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Dropzone Upload Foto Makanan + Seleksi Objek Ompreng Otomatis */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-foreground">
                    Foto Dokumentasi Ompreng
                  </label>
                  <button
                    type="button"
                    disabled={isCuttingOut}
                    onClick={() => void toggleAutoCutout()}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      autoCutoutEnabled
                        ? "bg-lightprimary text-primary border border-primary/30"
                        : "bg-muted text-muted-foreground border border-border hover:text-foreground"
                    }`}
                  >
                    <Icon icon="solar:magic-stick-3-linear" width={13} height={13} />
                    <span>
                      {autoCutoutEnabled
                        ? "Seleksi Ompreng (BRIA RMBG-1.4): Aktif"
                        : "Seleksi Ompreng (BRIA RMBG-1.4): Nonaktif"}
                    </span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />

                {isCuttingOut && cutoutProgress && (
                  <div className="rounded-[7px] border border-primary/30 bg-lightprimary/50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-primary">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon icon="solar:refresh-linear" width={14} height={14} className="animate-spin" />
                        {cutoutProgress.label}
                      </span>
                      <span className="font-semibold">{cutoutProgress.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-primary/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${cutoutProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {hasPhoto ? (
                  <div className="flex items-center justify-between gap-3 rounded-[7px] border border-success/30 bg-lightsuccess p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-16 w-16 rounded-md border border-border shrink-0 overflow-hidden flex items-center justify-center p-1"
                        style={
                          autoCutoutEnabled && formCutoutImageBase64
                            ? {
                                backgroundImage:
                                  "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
                                backgroundSize: "12px 12px",
                                backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
                                backgroundColor: "#ffffff",
                              }
                            : { backgroundColor: "#ffffff" }
                        }
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={formImageBase64 || editingExistingPhotoUrl || ""}
                          alt="Preview foto ompreng"
                          className={`h-full w-full ${
                            autoCutoutEnabled && formCutoutImageBase64
                              ? "object-contain"
                              : "object-cover rounded"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-success">
                          {isCuttingOut
                            ? "Sedang menyeleksi objek ompreng..."
                            : autoCutoutEnabled && formCutoutImageBase64
                              ? "Objek ompreng berhasil dipotong rapi (PNG Transparan)"
                              : formImageBase64
                                ? "Foto utuh siap digunakan"
                                : "Foto tersimpan siap digunakan"}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {autoCutoutEnabled && formCutoutImageBase64
                            ? "Background dihapus otomatis + bayangan studio untuk poster"
                            : "Aktifkan tombol AI di atas untuk memotong objek ompreng otomatis"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {autoCutoutEnabled && formRawCutoutImageBase64 && (formOriginalImageBase64 || editingExistingPhotoUrl) && (
                        <button
                          type="button"
                          disabled={isCuttingOut}
                          onClick={() => setShowRefineModal(true)}
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-3 text-xs font-medium text-white transition-colors disabled:opacity-50"
                        >
                          <Icon icon="solar:pen-new-round-linear" width={14} height={14} />
                          <span>Rapikan</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isCuttingOut}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-card border border-border hover:bg-lightprimary hover:text-primary px-3 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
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
                    className="w-full rounded-[7px] border border-dashed border-border hover:border-primary bg-muted/30 hover:bg-lightprimary/40 px-4 py-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-lightprimary text-primary">
                      <Icon icon="solar:camera-add-linear" width={20} height={20} />
                    </div>
                    <span className="text-xs font-semibold text-foreground">
                      Klik untuk unggah foto ompreng makanan
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Format JPG / PNG / WebP — objek ompreng otomatis diseleksi &amp; dihapus background-nya oleh AI
                    </span>
                  </button>
                )}
              </div>
            </form>
          </CardBox>
        </div>

        {/* ─── KOLOM KANAN: CHECKLIST KELENGKAPAN & AKSI PRATINJAU (4 COLS) ─── */}
        <div className="col-span-12 lg:col-span-4 space-y-4 lg:sticky lg:top-[86px]">
          <CardBox className="p-4 space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h5 className="text-sm font-semibold text-foreground">Checklist Laporan</h5>
                <p className="text-xs text-muted-foreground">
                  {readyCount} dari {checklist.length} bagian siap
                </p>
              </div>
              <Badge
                variant="solid"
                color={readyCount === checklist.length ? "success" : "primary"}
                className="text-[11px] px-2.5 py-0.5"
              >
                {Math.round((readyCount / checklist.length) * 100)}%
              </Badge>
            </div>

            <ul className="space-y-2.5">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-start justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 text-foreground font-medium">
                    <Icon
                      icon={item.ok ? "solar:check-circle-bold" : "solar:clock-circle-linear"}
                      width={16}
                      height={16}
                      className={item.ok ? "text-success shrink-0" : "text-muted-foreground shrink-0"}
                    />
                    {item.label}
                  </span>
                  <span className="text-[11px] text-muted-foreground text-right truncate max-w-[140px]">
                    {item.detail}
                  </span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-border space-y-2">
              <button
                type="button"
                disabled={formIsSubmitting || isCuttingOut}
                onClick={handleManualSubmit}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary hover:bg-primaryemphasis text-xs font-semibold text-white transition-colors disabled:opacity-60"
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
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-transparent hover:bg-lightprimary hover:text-primary text-xs font-medium text-muted-foreground transition-colors"
              >
                <Icon icon="solar:restart-linear" width={15} height={15} />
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
