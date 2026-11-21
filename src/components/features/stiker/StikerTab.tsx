"use client";

import React from "react";
import {
  Printer,
  Download,
  ImageIcon,
  RefreshCw,
  Bluetooth,
  Palette,
  Smartphone,
  Sparkles,
  FileText,
  SlidersHorizontal,
} from "lucide-react";
import StickerPreview from "@/components/StickerPreview";
import { printTestPatternViaBle } from "@/lib/thermal-ble";
import type { useStickerManager } from "@/hooks/useStickerManager";
import type { SppgData } from "@/types/sppg";
import type { Report } from "@/types/report";
import type { ToastCallback } from "@/types/dashboard";

interface StikerTabProps {
  sticker: ReturnType<typeof useStickerManager>;
  sppgList: SppgData[];
  reports: Report[];
  showToast: ToastCallback;
}

export default function StikerTab({
  sticker,
  sppgList,
  reports,
  showToast,
}: StikerTabProps) {
  const {
    template: standaloneStikerTemplate,
    setTemplate: setStandaloneStikerTemplate,
    sePairMode: standaloneStikerSEPairMode,
    setSePairMode: setStandaloneStikerSEPairMode,
    grozziieWidth: standaloneGrozziieWidth,
    setGrozziieWidth: setStandaloneGrozziieWidth,
    grozziieHeight: standaloneGrozziieHeight,
    setGrozziieHeight: setStandaloneGrozziieHeight,
    grozziieRollOrientation: standaloneGrozziieRollOrientation,
    setGrozziieRollOrientation: setStandaloneGrozziieRollOrientation,
    grozziiePairMode: standaloneGrozziiePairMode,
    setGrozziiePairMode: setStandaloneGrozziiePairMode,
    grozziieXOffset: standaloneGrozziieXOffset,
    setGrozziieXOffset: setStandaloneGrozziieXOffset,
    grozziieYOffset: standaloneGrozziieYOffset,
    setGrozziieYOffset: setStandaloneGrozziieYOffset,
    grozziieDirection: standaloneGrozziieDirection,
    setGrozziieDirection: setStandaloneGrozziieDirection,
    grozziieRotate90: standaloneGrozziieRotate90,
    setGrozziieRotate90: setStandaloneGrozziieRotate90,
    subWilayah: standaloneStikerSubWilayah,
    setSubWilayah: setStandaloneStikerSubWilayah,
    waPengaduan: standaloneStikerWaPengaduan,
    setWaPengaduan: setStandaloneStikerWaPengaduan,
    tiktok: standaloneStikerTiktok,
    setTiktok: setStandaloneStikerTiktok,
    instagram: standaloneStikerInstagram,
    setInstagram: setStandaloneStikerInstagram,
    selectedReportId: standaloneStikerSelectedReportId,
    setSelectedReportId: setStandaloneStikerSelectedReportId,
    paperSize: standaloneStikerPaperSize,
    setPaperSize: setStandaloneStikerPaperSize,
    capacity: standaloneStikerCapacity,
    setCapacity: setStandaloneStikerCapacity,
    sppg: standaloneStikerSppg,
    setSppg: setStandaloneStikerSppg,
    menu: standaloneStikerMenu,
    setMenu: setStandaloneStikerMenu,
    mode: standaloneStikerMode,
    setMode: setStandaloneStikerMode,
    countBesar: standaloneStikerCountBesar,
    setCountBesar: setStandaloneStikerCountBesar,
    tanggal: standaloneStikerTanggal,
    setTanggal: setStandaloneStikerTanggal,
    jamSelesai: standaloneStikerJamSelesai,
    setJamSelesai: setStandaloneStikerJamSelesai,
    jamBatas: standaloneStikerJamBatas,
    setJamBatas: setStandaloneStikerJamBatas,
    giziBesar: standaloneStikerGiziBesar,
    setGiziBesar: setStandaloneStikerGiziBesar,
    giziKecil: standaloneStikerGiziKecil,
    setGiziKecil: setStandaloneStikerGiziKecil,
    isDownloadingPDF: isDownloadingStickerPDF,
    isDownloadingPNG: isDownloadingStickerPNG,
    isPrintingBle,
    bleStatusText,
    handlePrint: handlePrintSticker,
    handleDownloadPNG: handleDownloadStickerPNG,
    handleDownloadPDF: handleDownloadStickerPDF,
    handleDirectBluetoothPrint,
    loadReportIntoSticker,
  } = sticker;

  return (
    <div className="space-y-6">
      {/* Header Action Bar */}
      <div className="bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 p-4 sm:p-5 rounded-[0.35rem] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#4e73df] flex items-center gap-2">
            <Printer size={18} />
            <span>Generator Label Stiker Ompreng MBG</span>
          </h3>
          <p className="text-xs text-[#858796] dark:text-gray-400 mt-0.5">
            Pilih format ({standaloneStikerPaperSize.toUpperCase()}), sesuaikan jumlah label & gizi, lalu download/cetak.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadStickerPNG}
            disabled={isDownloadingStickerPNG}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#1cc88a] hover:bg-[#17a673] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            title="Download lembar stiker sebagai gambar PNG resolusi tinggi"
          >
            {isDownloadingStickerPNG ? (
              <RefreshCw size={14} className="animate-spin text-white" />
            ) : (
              <ImageIcon size={14} />
            )}
            <span>{isDownloadingStickerPNG ? "Menyimpan PNG..." : "Download PNG"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadStickerPDF}
            disabled={isDownloadingStickerPDF}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#e74a3b] hover:bg-[#be2617] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            title="Download lembar stiker siap cetak sebagai dokumen PDF"
          >
            {isDownloadingStickerPDF ? (
              <RefreshCw size={14} className="animate-spin text-white" />
            ) : (
              <Download size={14} />
            )}
            <span>{isDownloadingStickerPDF ? "Menyimpan PDF..." : "Download PDF"}</span>
          </button>

          {standaloneStikerTemplate === "grozziie" && (
            <button
              type="button"
              onClick={handleDirectBluetoothPrint}
              disabled={isPrintingBle}
              className="flex items-center justify-center gap-2 px-3.5 py-2 bg-[#36b9cc] hover:bg-[#2c9faf] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              title="Cetak langsung ke printer Grozziie via Bluetooth tanpa dialog"
            >
              {isPrintingBle ? (
                <RefreshCw size={15} className="animate-spin text-white" />
              ) : (
                <Bluetooth size={15} className="text-white" />
              )}
              <span>{isPrintingBle ? (bleStatusText || "Mencetak...") : "Direct Print Bluetooth"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrintSticker}
            className="flex items-center justify-center gap-2 px-3.5 py-2 bg-[#4e73df] hover:bg-[#2e59d9] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
            title="Cetak via browser atau Chrome Kiosk Mode (100% tanpa dialog jika Kiosk aktif)"
          >
            <Printer size={15} />
            <span>
              {standaloneStikerTemplate === "grozziie"
                ? `Cetak (${standaloneGrozziieWidth}×${standaloneGrozziieHeight}mm)`
                : `Cetak (${standaloneStikerPaperSize.toUpperCase()})`}
            </span>
          </button>
        </div>
      </div>

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Controls (5 Cols) */}
        <div className="xl:col-span-5 space-y-4">
          {/* Template Selector Card */}
          <div className="p-4 bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-3">
            <label className="text-xs font-bold text-[#4e73df] uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Palette size={14} className="text-[#4e73df]" />
                <span>Pilih Jenis & Template Stiker</span>
              </span>
              <span className="text-[10px] bg-[#4e73df]/10 text-[#4e73df] px-2 py-0.5 rounded-[0.25rem] border border-[#4e73df]/20 font-bold">
                {standaloneStikerTemplate === "grozziie"
                  ? "Printer Grozziie (Roll)"
                  : standaloneStikerTemplate === "se2026"
                  ? "Lembaran SE BGN"
                  : "Lembaran Klasik"}
              </span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setStandaloneStikerTemplate("grozziie")}
                className={`p-2.5 rounded-[0.35rem] border text-left transition-all ${
                  standaloneStikerTemplate === "grozziie"
                    ? "bg-[#1cc88a]/10 border-[#1cc88a] text-[#1cc88a] font-bold shadow-sm ring-1 ring-[#1cc88a]"
                    : "bg-[#f8f9fc] dark:bg-gray-900 border-[#e3e6f0] dark:border-gray-700 text-[#5a5c69] dark:text-gray-400 hover:border-gray-400"
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Smartphone
                    size={13}
                    className={standaloneStikerTemplate === "grozziie" ? "text-[#1cc88a]" : "text-gray-400"}
                  />
                  <span>Grozziie (Thermal Roll)</span>
                </div>
                <p className="text-[10px] text-[#858796] dark:text-gray-400 mt-1 leading-tight font-normal">
                  Bluetooth & USB (Standar SE BGN 70×50mm / Custom)
                </p>
              </button>

              <button
                type="button"
                onClick={() => setStandaloneStikerTemplate("se2026")}
                className={`p-2.5 rounded-[0.35rem] border text-left transition-all ${
                  standaloneStikerTemplate === "se2026"
                    ? "bg-[#4e73df]/10 border-[#4e73df] text-[#4e73df] font-bold shadow-sm ring-1 ring-[#4e73df]"
                    : "bg-[#f8f9fc] dark:bg-gray-900 border-[#e3e6f0] dark:border-gray-700 text-[#5a5c69] dark:text-gray-400 hover:border-gray-400"
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Sparkles
                    size={13}
                    className={standaloneStikerTemplate === "se2026" ? "text-[#f6c23e]" : "text-gray-400"}
                  />
                  <span>SE BGN 2026</span>
                </div>
                <p className="text-[10px] text-[#858796] dark:text-gray-400 mt-1 leading-tight font-normal">
                  Kertas A4/F4/A3 isi banyak (Segel Kiri & Kanan)
                </p>
              </button>

              <button
                type="button"
                onClick={() => setStandaloneStikerTemplate("classic")}
                className={`p-2.5 rounded-[0.35rem] border text-left transition-all ${
                  standaloneStikerTemplate === "classic"
                    ? "bg-[#4e73df]/10 border-[#4e73df] text-[#4e73df] font-bold shadow-sm ring-1 ring-[#4e73df]"
                    : "bg-[#f8f9fc] dark:bg-gray-900 border-[#e3e6f0] dark:border-gray-700 text-[#5a5c69] dark:text-gray-400 hover:border-gray-400"
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <FileText
                    size={13}
                    className={standaloneStikerTemplate === "classic" ? "text-[#4e73df]" : "text-gray-400"}
                  />
                  <span>Klasik (Tabel Gizi)</span>
                </div>
                <p className="text-[10px] text-[#858796] dark:text-gray-400 mt-1 leading-tight font-normal">
                  Format lama: Rincian energi & zat gizi lengkap
                </p>
              </button>
            </div>
          </div>

          {/* Source Selector & General Info */}
          <div className="p-4 sm:p-5 bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#4e73df] uppercase tracking-wider flex items-center gap-1.5">
                <FileText size={13} className="text-[#4e73df]" />
                <span>Pilih Data dari Laporan (Opsional)</span>
              </label>
              <select
                value={standaloneStikerSelectedReportId}
                onChange={(e) => {
                  const repId = e.target.value;
                  setStandaloneStikerSelectedReportId(repId);
                  if (!repId) return;
                  const rep = reports.find((r) => r.id === repId);
                  if (rep) {
                    loadReportIntoSticker(rep);
                    showToast("Data laporan berhasil dimuat ke Form Stiker!", "success");
                  }
                }}
                className="w-full bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 focus:border-[#bac8f3] rounded-[0.35rem] px-3 py-2 text-xs text-[#5a5c69] dark:text-gray-200 outline-none cursor-pointer"
              >
                <option value="">-- Mode Input Manual / Pilih Laporan --</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.date} — {r.sppgName} ({r.menu})
                  </option>
                ))}
              </select>
            </div>

            {/* Header SPPG selector with quick-fill from sppgList */}
            <div className="space-y-1.5 pt-2 border-t border-[#e3e6f0] dark:border-gray-700">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                  Pilih / Input SPPG
                </label>
                {sppgList.length > 0 && (
                  <span className="text-[10px] text-[#4e73df] font-bold">{sppgList.length} SPPG terdaftar</span>
                )}
              </div>
              {sppgList.length > 0 && (
                <select
                  value={sppgList.some((s) => s.nama_sppg === standaloneStikerSppg) ? standaloneStikerSppg : ""}
                  onChange={(e) => {
                    const chosen = sppgList.find((s) => s.nama_sppg === e.target.value);
                    if (chosen) {
                      setStandaloneStikerSppg(chosen.nama_sppg);
                      if (chosen.kontak_pengaduan) setStandaloneStikerWaPengaduan(chosen.kontak_pengaduan);
                      if (chosen.tiktok) setStandaloneStikerTiktok(chosen.tiktok);
                      if (chosen.instagram) setStandaloneStikerInstagram(chosen.instagram);
                      if (chosen.sub_wilayah) setStandaloneStikerSubWilayah(chosen.sub_wilayah);
                      showToast(`Data referensi ${chosen.nama_sppg} diterapkan!`, "success");
                    }
                  }}
                  className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 focus:border-[#bac8f3] rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none mb-1.5 cursor-pointer"
                >
                  <option value="">-- Terapkan dari Master SPPG --</option>
                  {sppgList.map((s) => (
                    <option key={s.id || s.nama_sppg} value={s.nama_sppg}>
                      {s.nama_sppg} {s.kontak_pengaduan ? `(${s.kontak_pengaduan})` : ""}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                value={standaloneStikerSppg}
                onChange={(e) => setStandaloneStikerSppg(e.target.value)}
                placeholder="Nama SPPG..."
                className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#bac8f3]"
              />
            </div>

            {/* Nama Menu */}
            {standaloneStikerTemplate !== "grozziie" && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                  Nama Menu
                </label>
                <input
                  type="text"
                  value={standaloneStikerMenu}
                  onChange={(e) => setStandaloneStikerMenu(e.target.value)}
                  placeholder="Menu makanan..."
                  className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#bac8f3]"
                />
              </div>
            )}

            {/* KHUSUS: Setting Kertas Printer Grozziie (Roll) */}
            {standaloneStikerTemplate === "grozziie" ? (
              <div className="p-3.5 bg-[#f8f9fc] dark:bg-gray-800/80 border border-emerald-500/30 rounded-[0.35rem] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <SlidersHorizontal size={13} />
                    <span>Ukuran Kertas Label Roll Thermal</span>
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                    Standar SE BGN: 70×50 mm
                  </span>
                </div>

                {/* Quick Preset Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setStandaloneGrozziieWidth(70);
                      setStandaloneGrozziieHeight(50);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-[0.25rem] border transition-all ${
                      standaloneGrozziieWidth === 70 && standaloneGrozziieHeight === 50
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                        : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    ⭐ 70 × 50 mm (SE BGN)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStandaloneGrozziieWidth(100);
                      setStandaloneGrozziieHeight(78);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-[0.25rem] border transition-all ${
                      standaloneGrozziieWidth === 100 && standaloneGrozziieHeight === 78
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                        : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    100 × 78 mm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStandaloneGrozziieWidth(130);
                      setStandaloneGrozziieHeight(80);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-[0.25rem] border transition-all ${
                      standaloneGrozziieWidth === 130 && standaloneGrozziieHeight === 80
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                        : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    130 × 80 mm
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                      Lebar (mm)
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={250}
                      value={standaloneGrozziieWidth}
                      onChange={(e) => setStandaloneGrozziieWidth(parseInt(e.target.value) || 70)}
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-emerald-600 dark:text-emerald-400 outline-none focus:border-emerald-500 text-center"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                      Tinggi (mm)
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={standaloneGrozziieHeight}
                      onChange={(e) => setStandaloneGrozziieHeight(parseInt(e.target.value) || 50)}
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-emerald-600 dark:text-emerald-400 outline-none focus:border-emerald-500 text-center"
                    />
                  </div>
                </div>

                {/* Orientasi Roll Kertas Fisik */}
                <div className="space-y-1.5 pt-1 border-t border-[#e3e6f0] dark:border-gray-700">
                  <label className="text-[10px] font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider flex items-center justify-between">
                    <span>Orientasi Gulungan Kertas di Printer</span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold">
                      {standaloneGrozziieRollOrientation === "horizontal"
                        ? "Horizontal (Lebar Roll 70mm)"
                        : "Vertikal (Lebar Roll 50mm)"}
                    </span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStandaloneGrozziieRollOrientation("horizontal")}
                      className={`p-2 rounded-[0.35rem] border text-left transition-all ${
                        standaloneGrozziieRollOrientation === "horizontal"
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-500/50"
                          : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                    >
                      <div className="text-[11px] font-bold">↔ Horizontal (Lebar 70mm)</div>
                      <div className="text-[9px] text-[#858796] dark:text-gray-400 mt-0.5 leading-tight">
                        Kertas keluar mendatar sejajar desain (Feed panjang 50mm)
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStandaloneGrozziieRollOrientation("vertical")}
                      className={`p-2 rounded-[0.35rem] border text-left transition-all ${
                        standaloneGrozziieRollOrientation === "vertical"
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-500/50"
                          : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                    >
                      <div className="text-[11px] font-bold">↕ Vertikal (Lebar 50mm)</div>
                      <div className="text-[9px] text-[#858796] dark:text-gray-400 mt-0.5 leading-tight">
                        Kertas keluar tegak sempit (Feed panjang 70mm, auto-rotate 90°)
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                    Format Cetak Segel
                  </label>
                  <select
                    value={standaloneGrozziiePairMode}
                    onChange={(e) =>
                      setStandaloneGrozziiePairMode(e.target.value as "both" | "left_only" | "right_only")
                    }
                    className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-gray-700 dark:text-gray-200 outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="both">Pasangan (Kiri & Kanan)</option>
                    <option value="left_only">Hanya Segel Kiri</option>
                    <option value="right_only">Hanya Segel Kanan</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                        Geser Horizontal (X)
                      </label>
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                        {standaloneGrozziieXOffset > 0
                          ? `+${standaloneGrozziieXOffset}mm`
                          : `${standaloneGrozziieXOffset}mm`}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={-30}
                      max={30}
                      step={0.5}
                      value={standaloneGrozziieXOffset}
                      onChange={(e) => setStandaloneGrozziieXOffset(parseFloat(e.target.value) || 0)}
                      placeholder="0 mm"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-emerald-600 dark:text-emerald-400 outline-none focus:border-emerald-500 text-center"
                      title="Nilai positif (+) geser ke kanan. Nilai negatif (-) geser ke kiri."
                    />
                    <p className="text-[9px] text-[#858796] text-center">+ kanan | − kiri</p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                        Geser Vertikal (Y)
                      </label>
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                        {standaloneGrozziieYOffset > 0
                          ? `+${standaloneGrozziieYOffset}mm`
                          : `${standaloneGrozziieYOffset}mm`}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={-30}
                      max={30}
                      step={0.5}
                      value={standaloneGrozziieYOffset}
                      onChange={(e) => setStandaloneGrozziieYOffset(parseFloat(e.target.value) || 0)}
                      placeholder="0 mm"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-emerald-600 dark:text-emerald-400 outline-none focus:border-emerald-500 text-center"
                      title="Nilai negatif (-) geser ke atas. Nilai positif (+) geser ke bawah."
                    />
                    <p className="text-[9px] text-[#858796] text-center">− ke atas | + bawah</p>
                  </div>
                </div>

                {/* Test Print Button */}
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={isPrintingBle}
                    onClick={async () => {
                      try {
                        const isRollHorizontal = standaloneGrozziieRollOrientation === "horizontal";
                        const physW = isRollHorizontal
                          ? standaloneGrozziieWidth || 70
                          : standaloneGrozziieHeight || 50;
                        const physH = isRollHorizontal
                          ? standaloneGrozziieHeight || 50
                          : standaloneGrozziieWidth || 70;
                        await printTestPatternViaBle(physW, physH, standaloneGrozziieDirection);
                        showToast("Test pattern terkirim! Lihat nomor mm yang tercetak.", "success");
                      } catch (err: unknown) {
                        const msg = err instanceof Error ? err.message : "Gagal test print.";
                        showToast(msg, "error");
                      }
                    }}
                    className="w-full p-2 text-xs rounded-[0.35rem] border font-bold bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-all disabled:opacity-50"
                  >
                    🔬 Cetak Pola Test (Diagnostik Area Cetak)
                  </button>
                  <p className="text-[9px] text-[#858796] mt-1">
                    Lihat nomor mm yang tercetak → tentukan offset & area cetak aktual printer
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                      Rotasi Desain (90°)
                    </label>
                    <button
                      type="button"
                      onClick={() => setStandaloneGrozziieRotate90(!standaloneGrozziieRotate90)}
                      className={`w-full p-2 text-xs rounded-[0.35rem] border font-bold transition-all ${
                        standaloneGrozziieRotate90
                          ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                          : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300"
                      }`}
                    >
                      {standaloneGrozziieRotate90 ? "Aktif (Putar 90°)" : "Nonaktif (0°)"}
                    </button>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                      Arah Printhead
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStandaloneGrozziieDirection(0)}
                        className={`p-2 text-[11px] rounded-[0.25rem] border font-semibold transition-all ${
                          standaloneGrozziieDirection === 0
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                            : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300"
                        }`}
                      >
                        0°
                      </button>
                      <button
                        type="button"
                        onClick={() => setStandaloneGrozziieDirection(1)}
                        className={`p-2 text-[11px] rounded-[0.25rem] border font-semibold transition-all ${
                          standaloneGrozziieDirection === 1
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                            : "bg-white dark:bg-gray-800 border-[#d1d3e2] dark:border-gray-700 text-[#5a5c69] dark:text-gray-300"
                        }`}
                      >
                        180°
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Ukuran Kertas
                  </label>
                  <select
                    value={standaloneStikerPaperSize}
                    onChange={(e) => {
                      const size = e.target.value as "a4" | "f4" | "a3";
                      setStandaloneStikerPaperSize(size);
                      let defCap = 12;
                      if (size === "f4") defCap = 14;
                      if (size === "a3") defCap = 24;
                      setStandaloneStikerCapacity(defCap);
                      setStandaloneStikerCountBesar(Math.floor(defCap / 2));
                    }}
                    className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-gray-700 dark:text-gray-200 outline-none focus:border-[#4e73df] cursor-pointer"
                  >
                    <option value="a4">Kertas A4 (210×297 mm)</option>
                    <option value="f4">Kertas F4 / Folio (215×330 mm)</option>
                    <option value="a3">Kertas A3 (297×420 mm)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Jumlah Label / Lembar
                  </label>
                  <select
                    value={standaloneStikerCapacity}
                    onChange={(e) => {
                      const cap = parseInt(e.target.value);
                      setStandaloneStikerCapacity(cap);
                      setStandaloneStikerCountBesar(Math.floor(cap / 2));
                    }}
                    className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-gray-700 dark:text-gray-200 outline-none focus:border-[#4e73df] cursor-pointer"
                  >
                    {standaloneStikerPaperSize === "a4" && (
                      <>
                        <option value="6">6 Label (2x3 - Jumbo)</option>
                        <option value="8">8 Label (2x4 - Sangat Besar)</option>
                        <option value="10">10 Label (2x5 - Besar)</option>
                        <option value="12">12 Label (2x6 - Standar 7x5cm)</option>
                        <option value="16">16 Label (2x8 - Kompak)</option>
                        <option value="24">24 Label (3x8 - Padat)</option>
                      </>
                    )}
                    {standaloneStikerPaperSize === "f4" && (
                      <>
                        <option value="6">6 Label (2x3 - Jumbo)</option>
                        <option value="8">8 Label (2x4 - Sangat Besar)</option>
                        <option value="10">10 Label (2x5 - Besar)</option>
                        <option value="14">14 Label (2x7 - Standar Folio)</option>
                        <option value="18">18 Label (2x9 - Sedang)</option>
                        <option value="28">28 Label (3x10 - Padat)</option>
                      </>
                    )}
                    {standaloneStikerPaperSize === "a3" && (
                      <>
                        <option value="8">8 Label (2x4 - Super Jumbo)</option>
                        <option value="12">12 Label (3x4 - Sangat Besar)</option>
                        <option value="16">16 Label (2x8 - Besar)</option>
                        <option value="24">24 Label (3x8 - Standar A3)</option>
                        <option value="32">32 Label (4x8 - Padat)</option>
                        <option value="48">48 Label (4x12 - Maksimal)</option>
                      </>
                    )}
                  </select>
                </div>

                {standaloneStikerTemplate === "se2026" && (
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Format Cetak Segel SE
                    </label>
                    <select
                      value={standaloneStikerSEPairMode}
                      onChange={(e) =>
                        setStandaloneStikerSEPairMode(e.target.value as "pair" | "left_only" | "right_only")
                      }
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-gray-700 dark:text-gray-200 outline-none focus:border-[#4e73df] cursor-pointer"
                    >
                      <option value="pair">Pasangan Segel (Kiri Jam Batas & Kanan Edukasi Berdampingan)</option>
                      <option value="left_only">Semua Segel Kiri (Jam Batas Konsumsi)</option>
                      <option value="right_only">Semua Segel Kanan (Edukasi & Pengaduan)</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Tanggal & Jam Batas */}
            <div
              className={`grid gap-2 pt-2 border-t border-[#e3e6f0] dark:border-gray-700 ${
                standaloneStikerTemplate === "grozziie"
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-1 sm:grid-cols-3"
              }`}
            >
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={standaloneStikerTanggal}
                  onChange={(e) => setStandaloneStikerTanggal(e.target.value)}
                  className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-[#4e73df]"
                />
              </div>
              {standaloneStikerTemplate !== "grozziie" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                    Selesai Produksi
                  </label>
                  <input
                    type="time"
                    value={standaloneStikerJamSelesai}
                    onChange={(e) => setStandaloneStikerJamSelesai(e.target.value)}
                    className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-[#4e73df]"
                  />
                </div>
              )}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#e74a3b] uppercase tracking-wider">
                  Batas Konsumsi
                </label>
                <input
                  type="time"
                  value={standaloneStikerJamBatas}
                  onChange={(e) => setStandaloneStikerJamBatas(e.target.value)}
                  className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-[#4e73df]"
                />
              </div>
            </div>
          </div>

          {/* KONTROL KHUSUS: Template SE 2026 & Grozziie (Kotak Pengaduan & Wilayah) */}
          {(standaloneStikerTemplate === "se2026" || standaloneStikerTemplate === "grozziie") && (
            <div className="p-4 sm:p-5 bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-[#e3e6f0] dark:border-gray-700 pb-2">
                <h4 className="text-xs font-bold text-[#1cc88a] uppercase tracking-wide flex items-center gap-1.5">
                  <span>Informasi Segel & Pengaduan SPPG</span>
                </h4>
                <span className="text-[10px] text-[#858796] dark:text-gray-400">Auto dari referensi SPPG</span>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                  Keterangan Wilayah / Pelayanan (Kop Kiri)
                </label>
                <input
                  type="text"
                  value={standaloneStikerSubWilayah}
                  onChange={(e) => setStandaloneStikerSubWilayah(e.target.value)}
                  placeholder="Contoh: Kawasan Pelayanan Mandiri"
                  className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#bac8f3]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                  Nomor Telepon / WhatsApp Pengaduan (Segel Kanan)
                </label>
                <input
                  type="text"
                  value={standaloneStikerWaPengaduan}
                  onChange={(e) => setStandaloneStikerWaPengaduan(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#bac8f3]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Akun Instagram
                  </label>
                  <input
                    type="text"
                    value={standaloneStikerInstagram}
                    onChange={(e) => setStandaloneStikerInstagram(e.target.value)}
                    placeholder="sppg_official"
                    className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#bac8f3]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Akun TikTok
                  </label>
                  <input
                    type="text"
                    value={standaloneStikerTiktok}
                    onChange={(e) => setStandaloneStikerTiktok(e.target.value)}
                    placeholder="sppg_official"
                    className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#bac8f3]"
                  />
                </div>
              </div>

              {/* Tips Cetak di Android & iOS */}
              {standaloneStikerTemplate === "grozziie" && (
                <div className="p-3 bg-[#f8f9fc] dark:bg-gray-900 border-l-[0.25rem] border-l-[#1cc88a] border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-300 leading-relaxed mt-2 space-y-1.5 shadow-sm">
                  <div className="font-bold text-[#1cc88a] flex items-center gap-1.5">
                    <span>💡 Tips Koneksi Printer Thermal Grozziie:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-[#858796] dark:text-gray-400">
                    <li>Gunakan tombol <strong>Direct Print Bluetooth</strong> di browser Chrome Android/PC untuk cetak instan tanpa dialog.</li>
                    <li>Pastikan Bluetooth perangkat aktif dan printer dalam keadaan menyala (pairing jika diminta).</li>
                    <li>Bila posisi teks sedikit bergeser, gunakan slider offset X/Y di atas untuk menyelaraskan.</li>
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* KONTROL KHUSUS: Template Klasik (Tabel Kandungan Gizi) */}
          {standaloneStikerTemplate === "classic" && (
            <div className="p-4 sm:p-5 bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-[#e3e6f0] dark:border-gray-700 pb-2">
                <h4 className="text-xs font-bold text-[#4e73df] uppercase tracking-wide">Kandungan Gizi Label</h4>
                <select
                  value={standaloneStikerMode}
                  onChange={(e) =>
                    setStandaloneStikerMode(e.target.value as "all_besar" | "all_kecil" | "split")
                  }
                  className="p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs font-bold text-[#4e73df]"
                >
                  <option value="all_besar">Semua Porsi Besar</option>
                  <option value="all_kecil">Semua Porsi Kecil</option>
                  <option value="split">Campuran (Split)</option>
                </select>
              </div>

              {/* Porsi Besar Grid */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[#4e73df] uppercase block">Porsi Besar:</span>
                <div className="grid grid-cols-5 gap-1.5">
                  <input
                    type="text"
                    value={standaloneStikerGiziBesar.energi}
                    onChange={(e) =>
                      setStandaloneStikerGiziBesar({ ...standaloneStikerGiziBesar, energi: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Energi"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziBesar.protein}
                    onChange={(e) =>
                      setStandaloneStikerGiziBesar({ ...standaloneStikerGiziBesar, protein: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Prot"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziBesar.lemak}
                    onChange={(e) =>
                      setStandaloneStikerGiziBesar({ ...standaloneStikerGiziBesar, lemak: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Lemak"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziBesar.karbohidrat}
                    onChange={(e) =>
                      setStandaloneStikerGiziBesar({ ...standaloneStikerGiziBesar, karbohidrat: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Karbo"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziBesar.serat}
                    onChange={(e) =>
                      setStandaloneStikerGiziBesar({ ...standaloneStikerGiziBesar, serat: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Serat"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                </div>
              </div>

              {/* Porsi Kecil Grid */}
              <div className="space-y-1.5 pt-1.5 border-t border-[#e3e6f0] dark:border-gray-700">
                <span className="text-xs font-bold text-[#1cc88a] uppercase block">Porsi Kecil:</span>
                <div className="grid grid-cols-5 gap-1.5">
                  <input
                    type="text"
                    value={standaloneStikerGiziKecil.energi}
                    onChange={(e) =>
                      setStandaloneStikerGiziKecil({ ...standaloneStikerGiziKecil, energi: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Energi"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziKecil.protein}
                    onChange={(e) =>
                      setStandaloneStikerGiziKecil({ ...standaloneStikerGiziKecil, protein: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Prot"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziKecil.lemak}
                    onChange={(e) =>
                      setStandaloneStikerGiziKecil({ ...standaloneStikerGiziKecil, lemak: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Lemak"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziKecil.karbohidrat}
                    onChange={(e) =>
                      setStandaloneStikerGiziKecil({ ...standaloneStikerGiziKecil, karbohidrat: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Karbo"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                  <input
                    type="text"
                    value={standaloneStikerGiziKecil.serat}
                    onChange={(e) =>
                      setStandaloneStikerGiziKecil({ ...standaloneStikerGiziKecil, serat: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    placeholder="Serat"
                    className="w-full p-1 bg-[#f8f9fc] dark:bg-gray-900 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] text-center font-bold text-[#5a5c69] dark:text-gray-200"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Sheet Preview (7 Cols) */}
        <div className="xl:col-span-7 bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 p-5 rounded-[0.35rem] shadow-sm space-y-3 sticky top-24">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#4e73df] uppercase tracking-wide flex items-center gap-2">
              <Printer size={15} />
              <span>
                {standaloneStikerTemplate === "grozziie"
                  ? `Pratinjau Label Grozziie (${standaloneGrozziieWidth}×${standaloneGrozziieHeight} mm)`
                  : `Pratinjau Lembar ${standaloneStikerPaperSize.toUpperCase()} (${standaloneStikerCapacity} Label)`}
              </span>
            </h4>
            <span className="text-[11px] text-[#1cc88a] font-bold">
              {standaloneStikerTemplate === "grozziie"
                ? "Format Segel Roll (Kiri & Kanan)"
                : standaloneStikerTemplate === "se2026"
                ? "Template SE BGN 2026"
                : "Template Klasik"}
            </span>
          </div>
          <div className="p-3 bg-[#f8f9fc] dark:bg-gray-900 rounded-[0.35rem] border border-[#e3e6f0] dark:border-gray-700 flex justify-center shadow-inner">
            <StickerPreview
              templateType={standaloneStikerTemplate}
              paperSize={standaloneStikerPaperSize}
              grozziieWidthMm={standaloneGrozziieWidth}
              grozziieHeightMm={standaloneGrozziieHeight}
              grozziiePairMode={standaloneGrozziiePairMode}
              capacity={standaloneStikerCapacity}
              mode={standaloneStikerMode}
              countBesar={standaloneStikerCountBesar}
              sppgName={standaloneStikerSppg}
              subWilayah={standaloneStikerSubWilayah}
              menu={standaloneStikerMenu}
              tanggal={standaloneStikerTanggal}
              jamSelesai={standaloneStikerJamSelesai}
              jamBatas={standaloneStikerJamBatas}
              giziBesar={standaloneStikerGiziBesar}
              giziKecil={standaloneStikerGiziKecil}
              pairMode={standaloneStikerSEPairMode}
              waPengaduan={standaloneStikerWaPengaduan}
              tiktokPengaduan={standaloneStikerTiktok}
              igPengaduan={standaloneStikerInstagram}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
