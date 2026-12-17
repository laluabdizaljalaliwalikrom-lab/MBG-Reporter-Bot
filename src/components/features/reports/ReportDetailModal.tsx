"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Flame,
  ImageIcon,
  Palette,
  Printer,
  RefreshCw,
  Send,
  Thermometer,
  Undo2,
  User,
  Users,
  Utensils,
  X,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/button/Button";
import type { Report } from "@/types/report";

interface ReportDetailModalProps {
  report: Report | null;
  onClose: () => void;
  onUpdateStatus: (id: string, nextStatus: "Draft" | "Approved" | "Sent") => Promise<void>;
  onOpenSticker: (report: Report) => void;
  showToast: (message: string, type?: "success" | "error") => void;
  generateCaption: (report: Report) => string;
  onReportUpdated?: (updated: Report) => void;
}

const emptySubscribe = () => () => {};

export default function ReportDetailModal({
  report,
  onClose,
  onUpdateStatus,
  onOpenSticker,
  showToast,
  generateCaption,
  onReportUpdated,
}: ReportDetailModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [selectedMediaTab, setSelectedMediaTab] = useState<"poster" | "photo" | "caption" | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState("1");
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);
  const [actionLoading, setActionLoading] = useState<"download" | "copy" | "status" | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const activeMediaTab =
    selectedMediaTab ?? (report?.posterUrl ? "poster" : report?.photoUrl ? "photo" : "poster");

  // Lock body scroll when modal is open
  useEffect(() => {
    if (report && mounted) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [report, mounted]);

  // Close on Escape key
  useEffect(() => {
    if (!report) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [report, onClose]);

  if (!report || !mounted) return null;

  const formattedDate = (() => {
    try {
      const d = report.date ? new Date(report.date + "T00:00:00") : new Date();
      return d.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return report.date || "-";
    }
  })();

  const captionText = generateCaption(report);

  const handleTemplateChange = async (templateId: string) => {
    if (!report?.id || isGeneratingPoster) return;
    setSelectedTemplate(templateId);
    setIsGeneratingPoster(true);

    try {
      const res = await fetch(`/api/generate-poster?id=${report.id}&template=${templateId}`);
      const json = await res.json();
      if (json.success && json.url) {
        const updated = { ...report, posterUrl: json.url };
        onReportUpdated?.(updated);
        showToast(`Poster berhasil diperbarui ke Template ${templateId}!`, "success");
      } else {
        showToast("Gagal memperbarui template poster.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menghubungi server.", "error");
    } finally {
      setIsGeneratingPoster(false);
    }
  };

  const handleDownloadPoster = async () => {
    if (!report.posterUrl) return;
    setActionLoading("download");
    try {
      const res = await fetch(report.posterUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `poster-mbg-${report.sppgName.replace(/\s+/g, "-")}-${report.date}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Poster berhasil diunduh!", "success");
    } catch {
      showToast("Gagal mengunduh poster.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyCaption = async () => {
    setActionLoading("copy");
    try {
      await navigator.clipboard.writeText(captionText);
      showToast("Caption WhatsApp berhasil disalin!", "success");
    } catch {
      showToast("Gagal menyalin caption.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(report.id);
      setCopiedId(true);
      showToast("ID Laporan disalin ke clipboard", "success");
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleStatusChange = async (nextStatus: "Draft" | "Approved" | "Sent") => {
    setActionLoading("status");
    try {
      await onUpdateStatus(report.id, nextStatus);
      showToast(`Status berhasil diubah menjadi ${nextStatus}!`, "success");
    } catch {
      showToast("Gagal mengubah status laporan.", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const hasNutrition = Boolean(
    report.giziBesar &&
      (report.giziBesar.Energi > 0 ||
        report.giziBesar.Protein > 0 ||
        report.giziBesar.Lemak > 0 ||
        report.giziBesar.Karbohidrat > 0 ||
        report.giziBesar.Serat > 0)
  );

  const totalB3 = (report.balita ?? 0) + (report.bumil ?? 0) + (report.busui ?? 0);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-gray-900/60 backdrop-blur-xs transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      {/* Main Modal Box */}
      <div className="relative w-full max-w-5xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl z-10 flex flex-col max-h-[92vh] overflow-hidden text-gray-800 dark:text-gray-100">
        {/* ── HEADER ──────────────────────────────────────────────── */}
        <div className="shrink-0 bg-gray-50/90 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-800 px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-bgn-gold flex items-center justify-center shrink-0">
              <ClipboardList size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <span className="text-[11px] font-bold text-brand-700 dark:text-bgn-gold uppercase tracking-wider">
                  Detail Laporan Harian
                </span>
                <span className="text-gray-300 dark:text-gray-600">&middot;</span>
                <Badge
                  color={
                    report.status === "Draft"
                      ? "warning"
                      : report.status === "Approved"
                      ? "primary"
                      : "success"
                  }
                >
                  {report.status === "Draft"
                    ? "Draft"
                    : report.status === "Approved"
                    ? "Disetujui"
                    : "Terkirim"}
                </Badge>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate leading-tight">
                {formattedDate}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 w-9 h-9 rounded-lg bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-300 border border-gray-200 dark:border-gray-700 transition-colors flex items-center justify-center"
            aria-label="Tutup Modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── BODY ────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[350px_1fr] gap-0">
            {/* ══ LEFT COLUMN: MEDIA PREVIEW & CAPTION ══════════════ */}
            <div className="bg-gray-50/60 dark:bg-gray-900/60 border-b lg:border-b-0 lg:border-r border-gray-200 dark:border-gray-800 p-4 sm:p-5 flex flex-col gap-4">
              {/* Media Switcher Tabs */}
              <div className="grid grid-cols-3 rounded-xl bg-gray-200/70 dark:bg-gray-800 p-1 border border-gray-200 dark:border-gray-700 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSelectedMediaTab("poster")}
                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition-all ${
                    activeMediaTab === "poster"
                      ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                  }`}
                >
                  <ImageIcon size={12} />
                  <span>Poster</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMediaTab("photo")}
                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition-all ${
                    activeMediaTab === "photo"
                      ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                  }`}
                >
                  <Camera size={12} />
                  <span>Foto Asli</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMediaTab("caption")}
                  className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition-all ${
                    activeMediaTab === "caption"
                      ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                  }`}
                >
                  <FileText size={12} />
                  <span>Caption</span>
                </button>
              </div>

              {/* Active Media Container */}
              <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 shadow-xs flex flex-col items-center justify-center min-h-[340px]">
                {activeMediaTab === "poster" ? (
                  report.posterUrl ? (
                    <div className="relative w-full aspect-[4/5] bg-gray-900 flex items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={report.posterUrl}
                        alt="Poster Laporan MBG"
                        className="w-full h-full object-contain"
                      />
                      <a
                        href={report.posterUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 bg-gray-900/80 hover:bg-black text-white rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shadow-md backdrop-blur-xs transition-colors"
                        title="Lihat Ukuran Penuh"
                      >
                        <ExternalLink size={12} />
                        <span>Buka Penuh</span>
                      </a>
                    </div>
                  ) : (
                    <div className="w-full aspect-[4/5] flex flex-col items-center justify-center gap-2.5 p-6 text-center bg-gray-50 dark:bg-gray-800/40">
                      <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-bgn-gold flex items-center justify-center">
                        <ImageIcon size={22} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                          Poster Belum Dibuat
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                          Pilih template di bawah untuk membuat poster otomatis.
                        </p>
                      </div>
                    </div>
                  )
                ) : activeMediaTab === "photo" ? (
                  report.photoUrl ? (
                    <div className="relative w-full aspect-[4/3] bg-gray-900 flex items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={report.photoUrl}
                        alt="Foto Makanan MBG"
                        className="w-full h-full object-contain"
                      />
                      <a
                        href={report.photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 bg-gray-900/80 hover:bg-black text-white rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shadow-md backdrop-blur-xs transition-colors"
                        title="Lihat Ukuran Penuh"
                      >
                        <ExternalLink size={12} />
                        <span>Buka Penuh</span>
                      </a>
                    </div>
                  ) : (
                    <div className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2.5 p-6 text-center bg-gray-50 dark:bg-gray-800/40">
                      <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-400 flex items-center justify-center">
                        <Camera size={22} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                          Foto Tidak Tersedia
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                          Laporan ini dibuat tanpa lampiran foto dokumentasi.
                        </p>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="w-full h-[360px] p-4 overflow-y-auto font-mono text-[11px] text-gray-700 dark:text-gray-300 whitespace-pre-wrap select-all leading-relaxed bg-white dark:bg-gray-900">
                    {captionText}
                  </div>
                )}
              </div>

              {/* Template Selector Card */}
              <div className="bg-white dark:bg-gray-800/70 border border-gray-200 dark:border-gray-800 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Palette size={12} className="text-brand-700 dark:text-bgn-gold" />
                    <span>Ganti Template Poster</span>
                  </span>
                  {isGeneratingPoster && (
                    <span className="text-[10px] text-brand-700 dark:text-bgn-gold flex items-center gap-1 animate-pulse font-bold">
                      <RefreshCw size={10} className="animate-spin" /> Memproses...
                    </span>
                  )}
                </div>

                <select
                  value={selectedTemplate}
                  disabled={isGeneratingPoster}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 focus:border-brand-400 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-800 dark:text-gray-100 outline-none cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <option value="1">Template 1: Modern Classic</option>
                  <option value="2">Template 2: Classic Beige</option>
                  <option value="3">Template 3: Sky Blue Grid</option>
                  <option value="4">Template 4: Bold Royal Blue</option>
                  <option value="5">Template 5: Eco Green</option>
                  <option value="6">Template 6: Executive Gold</option>
                </select>
              </div>
            </div>

            {/* ══ RIGHT COLUMN: DETAILED REPORT INFORMATION ═══════════ */}
            <div className="p-5 sm:p-6 space-y-5">
              {/* META INFO ROW */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-bgn-gold flex items-center justify-center shrink-0">
                    <Calendar size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Tanggal Laporan
                    </p>
                    <p className="text-xs font-bold text-gray-800 dark:text-white truncate">
                      {formattedDate}
                    </p>
                  </div>
                </div>

                <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-success-50 dark:bg-success-500/15 text-success-600 dark:text-bgn-green flex items-center justify-center shrink-0">
                    <User size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Petugas Pelapor
                    </p>
                    <p className="text-xs font-bold text-gray-800 dark:text-white truncate">
                      {report.picName || "Petugas SPPG"} ({report.picPhone || "Dashboard"})
                    </p>
                  </div>
                </div>

                {(report.distributionTime || report.temperatureServed) && (
                  <div className="sm:col-span-2 grid grid-cols-2 gap-3">
                    {report.distributionTime && (
                      <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-light-50 dark:bg-blue-light-500/15 text-blue-light-600 dark:text-bgn-sky flex items-center justify-center shrink-0">
                          <Clock size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-gray-500 uppercase">Waktu</p>
                          <p className="text-xs font-bold text-gray-800 dark:text-white font-mono truncate">
                            {report.distributionTime}
                          </p>
                        </div>
                      </div>
                    )}
                    {report.temperatureServed && (
                      <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-bgn-gold-50 dark:bg-bgn-gold/15 text-bgn-gold-600 dark:text-bgn-gold flex items-center justify-center shrink-0">
                          <Thermometer size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-gray-500 uppercase">Suhu Saji</p>
                          <p className="text-xs font-bold text-gray-800 dark:text-white font-mono truncate">
                            {report.temperatureServed}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* MENU MAKANAN CARD */}
              <div className="bg-brand-25/60 dark:bg-brand-500/10 border border-brand-100 dark:border-brand-500/20 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1.5">
                  <Utensils size={14} className="text-brand-700 dark:text-bgn-gold" />
                  <span className="text-[11px] font-bold text-brand-700 dark:text-bgn-gold uppercase tracking-wider">
                    Menu Makanan yang Disajikan
                  </span>
                </div>
                <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white leading-relaxed">
                  {report.menu || "-"}
                </p>
              </div>

              {/* STATS: DISTRIBUSI PENERIMA MANFAAT */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-brand-700 dark:text-bgn-gold" />
                    <span className="text-[11px] font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider">
                      Distribusi Penerima Manfaat
                    </span>
                  </div>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Total:{" "}
                    <strong className="text-gray-900 dark:text-white">
                      {report.totalBeneficiaries.toLocaleString("id-ID")}
                    </strong>{" "}
                    porsi
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
                      Total Porsi
                    </p>
                    <p className="text-xl font-extrabold text-gray-900 dark:text-white mt-1 leading-none">
                      {report.totalBeneficiaries.toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-blue-light-600 dark:text-bgn-sky uppercase tracking-wider">
                      Porsi Besar
                    </p>
                    <p className="text-xl font-extrabold text-gray-900 dark:text-white mt-1 leading-none">
                      {report.largePortions.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1 truncate">SD 4-6, SMP, SMA</p>
                  </div>

                  <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-success-600 dark:text-bgn-green uppercase tracking-wider">
                      Porsi Kecil
                    </p>
                    <p className="text-xl font-extrabold text-gray-900 dark:text-white mt-1 leading-none">
                      {report.smallPortions.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1 truncate">PAUD, TK, SD 1-3</p>
                  </div>

                  <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-bgn-gold-600 dark:text-bgn-gold uppercase tracking-wider">
                      PMT B3
                    </p>
                    <p className="text-xl font-extrabold text-gray-900 dark:text-white mt-1 leading-none">
                      {totalB3.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1 truncate">Balita, Bumil, Busui</p>
                  </div>
                </div>

                {/* PMT B3 Detail Chips */}
                {totalB3 > 0 && (
                  <div className="flex items-center gap-2 mt-2.5 p-2.5 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-200 dark:border-gray-800 flex-wrap text-xs">
                    <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Rincian B3:
                    </span>
                    {(report.balita ?? 0) > 0 && (
                      <Badge color="gold">{report.balita} Balita</Badge>
                    )}
                    {(report.bumil ?? 0) > 0 && (
                      <Badge color="error">{report.bumil} Ibu Hamil</Badge>
                    )}
                    {(report.busui ?? 0) > 0 && (
                      <Badge color="info">{report.busui} Ibu Menyusui</Badge>
                    )}
                  </div>
                )}
              </div>

              {/* NUTRITION TABLE */}
              {hasNutrition && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Activity size={14} className="text-brand-700 dark:text-bgn-gold" />
                    <span className="text-[11px] font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider">
                      Informasi Nilai Gizi Makanan
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-600 dark:text-gray-300">
                          <th className="py-2.5 px-3">Zat Gizi</th>
                          <th className="py-2.5 px-3 text-center">Porsi Besar</th>
                          <th className="py-2.5 px-3 text-center">Porsi Kecil</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        <tr className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                            <Flame size={12} className="text-bgn-gold" /> Energi
                          </td>
                          <td className="py-2 px-3 text-center font-bold text-brand-700 dark:text-brand-300">
                            {report.giziBesar?.Energi ?? "-"} kkal
                          </td>
                          <td className="py-2 px-3 text-center font-bold text-success-600 dark:text-bgn-green">
                            {report.giziKecil?.Energi ?? "-"} kkal
                          </td>
                        </tr>
                        <tr className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 font-semibold text-gray-700 dark:text-gray-300">Protein</td>
                          <td className="py-2 px-3 text-center font-bold text-brand-700 dark:text-brand-300">
                            {report.giziBesar?.Protein ?? "-"} g
                          </td>
                          <td className="py-2 px-3 text-center font-bold text-success-600 dark:text-bgn-green">
                            {report.giziKecil?.Protein ?? "-"} g
                          </td>
                        </tr>
                        <tr className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 font-semibold text-gray-700 dark:text-gray-300">Lemak</td>
                          <td className="py-2 px-3 text-center font-bold text-brand-700 dark:text-brand-300">
                            {report.giziBesar?.Lemak ?? "-"} g
                          </td>
                          <td className="py-2 px-3 text-center font-bold text-success-600 dark:text-bgn-green">
                            {report.giziKecil?.Lemak ?? "-"} g
                          </td>
                        </tr>
                        <tr className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 font-semibold text-gray-700 dark:text-gray-300">Karbohidrat</td>
                          <td className="py-2 px-3 text-center font-bold text-brand-700 dark:text-brand-300">
                            {report.giziBesar?.Karbohidrat ?? "-"} g
                          </td>
                          <td className="py-2 px-3 text-center font-bold text-success-600 dark:text-bgn-green">
                            {report.giziKecil?.Karbohidrat ?? "-"} g
                          </td>
                        </tr>
                        <tr className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-2 px-3 font-semibold text-gray-700 dark:text-gray-300">Serat</td>
                          <td className="py-2 px-3 text-center font-bold text-brand-700 dark:text-brand-300">
                            {report.giziBesar?.Serat ?? "-"} g
                          </td>
                          <td className="py-2 px-3 text-center font-bold text-success-600 dark:text-bgn-green">
                            {report.giziKecil?.Serat ?? "-"} g
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CATATAN TAMBAHAN */}
              {report.notes && (
                <div className="bg-bgn-gold-50/60 dark:bg-bgn-gold/10 border border-bgn-gold/30 rounded-xl p-3.5">
                  <span className="text-[10px] font-bold text-bgn-gold-600 dark:text-bgn-gold uppercase tracking-wider block mb-1">
                    Catatan Lapangan
                  </span>
                  <p className="text-xs text-gray-700 dark:text-gray-300 italic leading-relaxed">
                    &ldquo;{report.notes}&rdquo;
                  </p>
                </div>
              )}

              {/* STATUS & WORKFLOW SECTION */}
              <div className="pt-3 border-t border-gray-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Ubah Status Laporan
                </span>

                <div className="flex items-center gap-2 flex-wrap">
                  {report.status === "Draft" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={actionLoading !== null}
                      startIcon={
                        actionLoading === "status" ? (
                          <RefreshCw size={13} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={13} />
                        )
                      }
                      onClick={() => handleStatusChange("Approved")}
                    >
                      Setujui Laporan
                    </Button>
                  )}

                  {report.status === "Approved" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actionLoading !== null}
                        startIcon={<Undo2 size={13} />}
                        onClick={() => handleStatusChange("Draft")}
                      >
                        Ke Draft
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={actionLoading !== null}
                        startIcon={
                          actionLoading === "status" ? (
                            <RefreshCw size={13} className="animate-spin" />
                          ) : (
                            <Send size={13} />
                          )
                        }
                        onClick={() => handleStatusChange("Sent")}
                      >
                        Tandai Terkirim
                      </Button>
                    </>
                  )}

                  {report.status === "Sent" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionLoading !== null}
                      startIcon={<Undo2 size={13} />}
                      onClick={() => handleStatusChange("Approved")}
                    >
                      Kembalikan ke Disetujui
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── FOOTER ──────────────────────────────────────────────── */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 bg-gray-50/90 dark:bg-gray-800/80 border-t border-gray-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={!report.posterUrl || actionLoading !== null}
              startIcon={
                actionLoading === "download" ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <Download size={13} />
                )
              }
              onClick={handleDownloadPoster}
            >
              Download Poster
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actionLoading !== null}
              startIcon={
                actionLoading === "copy" ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <Copy size={13} />
                )
              }
              onClick={handleCopyCaption}
            >
              Copy Caption WA
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              startIcon={<Printer size={13} />}
              onClick={() => onOpenSticker(report)}
            >
              Stiker Ompreng
            </Button>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={handleCopyId}
              className="text-[11px] font-mono text-gray-500 dark:text-gray-400 hover:text-brand-700 dark:hover:text-bgn-gold transition-colors flex items-center gap-1"
              title="Klik untuk menyalin ID Laporan"
            >
              <span>ID: {report.id?.slice(0, 8)}...</span>
              <Copy size={11} className={copiedId ? "text-success-500" : ""} />
            </button>

            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
