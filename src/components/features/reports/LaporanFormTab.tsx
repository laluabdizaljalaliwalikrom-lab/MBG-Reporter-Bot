"use client";

import React, { useState, useEffect, useMemo } from "react";
import { RefreshCw, ChefHat, Sparkles, Upload, RotateCcw, Eye } from "lucide-react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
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

interface LaporanFormTabProps {
  sppgList: SppgData[];
  reports: Report[];
  form: ReturnType<typeof useReportForm>;
}

const GIZI_KEYS = ["Energi", "Protein", "Lemak", "Karbohidrat", "Serat"] as const;

export default function LaporanFormTab({
  sppgList,
  reports,
  form,
}: LaporanFormTabProps) {
  const { activePeriod } = usePeriod();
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
    formIsSubmitting,
    editingReportId,
    editingExistingPhotoUrl,
    resetReportForm,
    handleImageChange,
    handleSelectSppg,
    handleManualSubmit,
  } = form;

  const activeSppg = sppgList[0] || null;

  // Auto-bind 1 SPPG saat form kosong
  useEffect(() => {
    if (!formSppgName && activeSppg?.nama_sppg) {
      const t = setTimeout(() => {
        handleSelectSppg(activeSppg.nama_sppg);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [formSppgName, activeSppg?.nama_sppg, handleSelectSppg]);

  const totalBeneficiaries =
    (formPorsiBesar || 0) +
    (formPorsiKecil || 0) +
    (formBalita || 0) +
    (formBumil || 0) +
    (formBusui || 0);

  const sentCount = reports.filter((r) => r.status === "Sent").length;
  const progressPercent = reports.length > 0 ? Math.round((sentCount / reports.length) * 100) : 0;

  // Sourcing dari Menu Planner (terikat periode aktif)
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
    return periodMenus.find((m) => (m.tanggal || "").slice(0, 10) === formTanggal) || null;
  }, [periodMenus, formTanggal]);

  const handleApplyPlannerMenu = (menuToApply: PlannerMenuItem | null | undefined) => {
    if (!menuToApply || !menuToApply.menu_data) return;
    const rawData = menuToApply.menu_data;

    setFormMenu(menuToApply.nama_menu);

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

    if (menuToApply.tanggal && !formTanggal) {
      setFormTanggal(menuToApply.tanggal);
    }
    if (menuToApply.sppg_data?.nama_sppg && !formSppgName) {
      setFormSppgName(menuToApply.sppg_data.nama_sppg);
    }
    if (menuToApply.sppg_data) {
      const s = menuToApply.sppg_data;
      if (s.porsi_besar && !formPorsiBesar) setFormPorsiBesar(s.porsi_besar);
      if (s.porsi_kecil && !formPorsiKecil) setFormPorsiKecil(s.porsi_kecil);
      if (s.balita && !formBalita) setFormBalita(s.balita);
      if (s.bumil && !formBumil) setFormBumil(s.bumil);
      if (s.busui && !formBusui) setFormBusui(s.busui);
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Laporan Harian" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ─── KOLOM KIRI: FORM INPUT LAPORAN (8 COLS) ────────────────────── */}
        <div className="lg:col-span-8 space-y-6">
          <ComponentCard
            title={editingReportId ? "Edit Laporan Harian" : "Buat Laporan Distribusi Harian"}
            desc={
              activeSppg
                ? `${activeSppg.nama_sppg}${activePeriod ? ` • Periode: ${activePeriod.name}` : ""}`
                : "Input data distribusi makanan harian dan nilai gizi SPPG"
            }
            actions={
              editingReportId ? <Badge color="warning">Mode Edit</Badge> : undefined
            }
          >
            <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
              {/* Tarik Menu dari Menu Planner */}
              <div className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-50/50 dark:bg-brand-500/10 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
                    <ChefHat size={14} /> Tarik Menu & Nilai Gizi dari Menu Planner
                  </span>
                  {matchingMenuForDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlannerMenuId(matchingMenuForDate.id);
                        handleApplyPlannerMenu(matchingMenuForDate);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <Sparkles size={12} /> Pakai Menu {formTanggal}
                    </button>
                  )}
                </div>
                <select
                  value={selectedPlannerMenuId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedPlannerMenuId(id);
                    const found = periodMenus.find((m) => m.id === id);
                    handleApplyPlannerMenu(found);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-semibold"
                >
                  <option value="">-- Pilih Menu Periode Ini ({periodMenus.length} menu) --</option>
                  {periodMenus.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.tanggal ? `[${m.tanggal}] ` : ""}{m.nama_menu}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tanggal & Nama Menu */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">
                    Tanggal Distribusi
                  </label>
                  <input
                    type="date"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">
                    Menu Makanan Harian
                  </label>
                  <input
                    type="text"
                    value={formMenu}
                    onChange={(e) => setFormMenu(e.target.value)}
                    placeholder="Contoh: Nasi Putih, Ayam Goreng, Tempe Orek, Sayur Sop, Jeruk"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 font-semibold"
                  />
                </div>
              </div>

              {/* Porsi Penerima Manfaat (5 Input Ringkas) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-200">
                    Jumlah Porsi Distribusi
                  </label>
                  <Badge color="primary">Total: {totalBeneficiaries.toLocaleString("id-ID")} porsi</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  {(
                    [
                      ["Porsi Besar", formPorsiBesar, setFormPorsiBesar],
                      ["Porsi Kecil", formPorsiKecil, setFormPorsiKecil],
                      ["Balita", formBalita, setFormBalita],
                      ["Bumil", formBumil, setFormBumil],
                      ["Busui", formBusui, setFormBusui],
                    ] as const
                  ).map(([label, val, setter]) => (
                    <div key={label} className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-white/[0.02]">
                      <span className="text-[10px] font-bold text-gray-500 block mb-1">{label}</span>
                      <input
                        type="number"
                        min={0}
                        value={val || 0}
                        onChange={(e) => setter(Number(e.target.value) || 0)}
                        className="w-full px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-700 text-right font-bold"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Nilai Gizi Dual-Porsi */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-white/[0.02] space-y-2.5">
                  <span className="font-bold text-gray-800 dark:text-white/90 block">
                    Nilai Gizi Porsi Besar (SD 4–6, SMP, SMA, B3)
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {GIZI_KEYS.map((k) => (
                      <div key={k}>
                        <label className="text-[10px] text-gray-500 block mb-0.5 truncate">{k}</label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={formGiziBesar[k] || 0}
                          onChange={(e) =>
                            setFormGiziBesar({ ...formGiziBesar, [k]: Number(e.target.value) || 0 })
                          }
                          className="w-full px-1.5 py-1 rounded-lg border border-gray-300 dark:border-gray-700 text-right font-bold"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-white/[0.02] space-y-2.5">
                  <span className="font-bold text-gray-800 dark:text-white/90 block">
                    Nilai Gizi Porsi Kecil (Balita, PAUD/TK, SD 1–3)
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {GIZI_KEYS.map((k) => (
                      <div key={k}>
                        <label className="text-[10px] text-gray-500 block mb-0.5 truncate">{k}</label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={formGiziKecil[k] || 0}
                          onChange={(e) =>
                            setFormGiziKecil({ ...formGiziKecil, [k]: Number(e.target.value) || 0 })
                          }
                          className="w-full px-1.5 py-1 rounded-lg border border-gray-300 dark:border-gray-700 text-right font-bold"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Upload Foto Makanan */}
              <div className="space-y-2 text-xs">
                <label className="font-semibold text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                  <Upload size={13} /> Foto Dokumentasi Makanan (untuk Poster Laporan)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="flex-1 p-2 rounded-lg border border-gray-300 dark:border-gray-700 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-brand-500 file:text-white"
                  />
                  {(formImageBase64 || editingExistingPhotoUrl) && (
                    <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={formImageBase64 || editingExistingPhotoUrl || ""}
                        alt="Preview"
                        className="w-10 h-10 object-cover rounded"
                      />
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {formImageBase64 ? "Foto baru siap" : "Foto tersimpan"}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Tombol Aksi */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  startIcon={<RotateCcw size={13} />}
                  onClick={resetReportForm}
                >
                  {editingReportId ? "Batal" : "Reset"}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={formIsSubmitting}
                  startIcon={formIsSubmitting ? <RefreshCw size={13} className="animate-spin" /> : <Eye size={13} />}
                  onClick={handleManualSubmit}
                >
                  {formIsSubmitting
                    ? "Menyiapkan Pratinjau..."
                    : editingReportId
                      ? "Pratinjau Perubahan"
                      : "Pratinjau Laporan"}
                </Button>
              </div>
            </form>
          </ComponentCard>
        </div>

        {/* ─── KOLOM KANAN: RINGKASAN & LAPORAN TERBARU (4 COLS) ───────────── */}
        <div className="lg:col-span-4 space-y-6">
          <ComponentCard title="Progres Pengiriman" desc="Status laporan yang sudah dikirim (Sent)">
            <div className="space-y-3">
              <div className="flex justify-between text-xs font-bold text-gray-700 dark:text-gray-200">
                <span>Terkirim</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-gray-800 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {sentCount} dari {reports.length} laporan berstatus Sent.
              </p>
            </div>
          </ComponentCard>

          <ComponentCard title="Laporan Terbaru" desc="3 aktivitas pelaporan terakhir">
            <div className="space-y-2.5">
              {reports.length === 0 ? (
                <p className="text-xs text-gray-400">Belum ada laporan tercatat.</p>
              ) : (
                reports.slice(0, 3).map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-white/[0.02] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white/90 truncate">{rep.sppgName}</p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {rep.totalBeneficiaries} Penerima • {rep.location}
                      </p>
                    </div>
                    <Badge
                      color={
                        rep.status === "Sent" ? "success" : rep.status === "Approved" ? "primary" : "warning"
                      }
                    >
                      {rep.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </ComponentCard>
        </div>
      </div>
    </div>
  );
}
