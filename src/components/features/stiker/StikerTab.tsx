"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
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

  const [showAdvancedCalibration, setShowAdvancedCalibration] = useState(false);

  const activeSppg = sppgList[0] || null;

  // Auto-apply single SPPG data when SPPG label is still empty
  useEffect(() => {
    if (!standaloneStikerSppg && activeSppg?.nama_sppg) {
      setStandaloneStikerSppg(activeSppg.nama_sppg);
      if (activeSppg.kontak_pengaduan && !standaloneStikerWaPengaduan) {
        setStandaloneStikerWaPengaduan(activeSppg.kontak_pengaduan);
      }
      if (activeSppg.tiktok && !standaloneStikerTiktok) {
        setStandaloneStikerTiktok(activeSppg.tiktok);
      }
      if (activeSppg.instagram && !standaloneStikerInstagram) {
        setStandaloneStikerInstagram(activeSppg.instagram);
      }
      if (activeSppg.sub_wilayah && !standaloneStikerSubWilayah) {
        setStandaloneStikerSubWilayah(activeSppg.sub_wilayah);
      }
    }
  }, [
    activeSppg,
    standaloneStikerSppg,
    standaloneStikerWaPengaduan,
    standaloneStikerTiktok,
    standaloneStikerInstagram,
    standaloneStikerSubWilayah,
    setStandaloneStikerSppg,
    setStandaloneStikerWaPengaduan,
    setStandaloneStikerTiktok,
    setStandaloneStikerInstagram,
    setStandaloneStikerSubWilayah,
  ]);

  const inputCls =
    "h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors";

  return (
    <div className="space-y-4">
      <PageBreadCrumb pageTitle="Stiker Ompreng" />

      {/* Top Action Bar */}
      <CardBox className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-lightprimary text-primary">
            <Icon icon="solar:printer-linear" width={20} height={20} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground truncate">
              Generator Label Stiker Ompreng MBG
            </h3>
            <p className="text-xs text-muted-foreground truncate">
              {standaloneStikerTemplate === "grozziie"
                ? `Thermal Roll ${standaloneGrozziieWidth}×${standaloneGrozziieHeight} mm (Bluetooth / USB)`
                : `Lembar ${standaloneStikerPaperSize.toUpperCase()} · ${standaloneStikerCapacity} label per halaman`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadStickerPNG}
            disabled={isDownloadingStickerPNG}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white px-3.5 text-xs font-medium text-success transition-colors disabled:opacity-50"
            title="Download lembar stiker sebagai gambar PNG resolusi tinggi"
          >
            <Icon
              icon={isDownloadingStickerPNG ? "solar:refresh-linear" : "solar:gallery-download-linear"}
              width={15}
              height={15}
              className={isDownloadingStickerPNG ? "animate-spin" : ""}
            />
            <span>{isDownloadingStickerPNG ? "Menyimpan PNG..." : "PNG"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadStickerPDF}
            disabled={isDownloadingStickerPDF}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-lighterror hover:bg-error hover:text-white px-3.5 text-xs font-medium text-error transition-colors disabled:opacity-50"
            title="Download lembar stiker siap cetak sebagai dokumen PDF"
          >
            <Icon
              icon={isDownloadingStickerPDF ? "solar:refresh-linear" : "solar:file-download-linear"}
              width={15}
              height={15}
              className={isDownloadingStickerPDF ? "animate-spin" : ""}
            />
            <span>{isDownloadingStickerPDF ? "Menyimpan PDF..." : "PDF"}</span>
          </button>

          {standaloneStikerTemplate === "grozziie" && (
            <button
              type="button"
              onClick={handleDirectBluetoothPrint}
              disabled={isPrintingBle}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-secondary hover:bg-secondaryemphasis px-3.5 text-xs font-medium text-white transition-colors disabled:opacity-50"
              title="Cetak langsung ke printer Grozziie via Bluetooth tanpa dialog"
            >
              <Icon
                icon={isPrintingBle ? "solar:refresh-linear" : "solar:bluetooth-linear"}
                width={15}
                height={15}
                className={isPrintingBle ? "animate-spin" : ""}
              />
              <span>{isPrintingBle ? bleStatusText || "Mencetak..." : "Direct Bluetooth"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrintSticker}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-4 text-xs font-medium text-white transition-colors"
            title="Cetak via browser atau Chrome Kiosk Mode"
          >
            <Icon icon="solar:printer-linear" width={15} height={15} />
            <span>
              {standaloneStikerTemplate === "grozziie"
                ? `Cetak (${standaloneGrozziieWidth}×${standaloneGrozziieHeight}mm)`
                : `Cetak (${standaloneStikerPaperSize.toUpperCase()})`}
            </span>
          </button>
        </div>
      </CardBox>

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Column: Form Controls (5 Cols) */}
        <div className="xl:col-span-5 space-y-4">
          {/* 1. Template Selector Card */}
          <CardBox className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Icon icon="solar:palette-linear" width={15} height={15} className="text-primary" />
                <span>Jenis &amp; Template Stiker</span>
              </span>
              <Badge color="primary">
                {standaloneStikerTemplate === "grozziie"
                  ? "Thermal Roll"
                  : standaloneStikerTemplate === "se2026"
                  ? "SE BGN 2026"
                  : "Klasik Gizi"}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "grozziie",
                    title: "Grozziie Roll",
                    desc: "Thermal Bluetooth/USB 70×50mm",
                    icon: "solar:smartphone-linear",
                  },
                  {
                    id: "se2026",
                    title: "SE BGN 2026",
                    desc: "Lembar A4/F4/A3 Segel Kiri-Kanan",
                    icon: "solar:star-shine-linear",
                  },
                  {
                    id: "classic",
                    title: "Klasik Gizi",
                    desc: "Format tabel zat gizi lengkap",
                    icon: "solar:document-text-linear",
                  },
                ] as const
              ).map((tpl) => {
                const active = standaloneStikerTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setStandaloneStikerTemplate(tpl.id)}
                    className={`rounded-[7px] border p-2.5 text-left transition-colors ${
                      active
                        ? "border-primary bg-lightprimary text-primary"
                        : "border-border bg-muted/40 text-foreground hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Icon icon={tpl.icon} width={14} height={14} className="shrink-0" />
                      <span className="truncate">{tpl.title}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1 leading-tight">
                      {tpl.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardBox>

          {/* 2. Sumber Data & Pengaturan Kertas */}
          <CardBox className="p-4 space-y-3.5">
            {/* Tarik dari Laporan Harian */}
            <div className="rounded-[7px] bg-lightprimary p-3 space-y-1.5">
              <label className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <Icon icon="solar:document-add-linear" width={15} height={15} />
                <span>Muat Otomatis dari Laporan Harian</span>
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
                className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary cursor-pointer"
              >
                <option value="">-- Input Manual / Pilih Laporan ({reports.length}) --</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.date} — {r.menu || r.sppgName}
                  </option>
                ))}
              </select>
            </div>

            {/* Nama SPPG (Single SPPG auto-filled, tetap bisa diedit) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-foreground">Nama SPPG di Label</label>
                {activeSppg && standaloneStikerSppg !== activeSppg.nama_sppg && (
                  <button
                    type="button"
                    onClick={() => {
                      setStandaloneStikerSppg(activeSppg.nama_sppg);
                      if (activeSppg.kontak_pengaduan) setStandaloneStikerWaPengaduan(activeSppg.kontak_pengaduan);
                      if (activeSppg.tiktok) setStandaloneStikerTiktok(activeSppg.tiktok);
                      if (activeSppg.instagram) setStandaloneStikerInstagram(activeSppg.instagram);
                      if (activeSppg.sub_wilayah) setStandaloneStikerSubWilayah(activeSppg.sub_wilayah);
                      showToast("Data SPPG aktif diterapkan.", "success");
                    }}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Reset ke SPPG Aktif
                  </button>
                )}
              </div>
              <input
                type="text"
                value={standaloneStikerSppg}
                onChange={(e) => setStandaloneStikerSppg(e.target.value)}
                placeholder="Nama SPPG..."
                className={inputCls}
              />
            </div>

            {/* Nama Menu */}
            {standaloneStikerTemplate !== "grozziie" && (
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Nama Menu</label>
                <input
                  type="text"
                  value={standaloneStikerMenu}
                  onChange={(e) => setStandaloneStikerMenu(e.target.value)}
                  placeholder="Menu makanan..."
                  className={inputCls}
                />
              </div>
            )}

            {/* Pengaturan Kertas / Roll */}
            {standaloneStikerTemplate === "grozziie" ? (
              <div className="rounded-[7px] border border-border bg-muted/40 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Icon icon="solar:tuning-2-linear" width={14} height={14} className="text-success" />
                    Ukuran Kertas Roll Thermal
                  </span>
                  <span className="text-[10px] font-medium text-success">Standar: 70×50 mm</span>
                </div>

                {/* Preset Roll Size */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { w: 70, h: 50, label: "70 × 50 mm (SE BGN)" },
                      { w: 100, h: 78, label: "100 × 78 mm" },
                      { w: 130, h: 80, label: "130 × 80 mm" },
                    ] as const
                  ).map((p) => {
                    const isSel = standaloneGrozziieWidth === p.w && standaloneGrozziieHeight === p.h;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setStandaloneGrozziieWidth(p.w);
                          setStandaloneGrozziieHeight(p.h);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          isSel
                            ? "bg-success text-white"
                            : "bg-card border border-border text-foreground hover:bg-lightsuccess hover:text-success"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                      Lebar (mm)
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={250}
                      value={standaloneGrozziieWidth}
                      onChange={(e) => setStandaloneGrozziieWidth(parseInt(e.target.value) || 70)}
                      className="h-8 w-full rounded-md border border-border bg-card px-2 text-center text-xs font-semibold text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                      Tinggi (mm)
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={standaloneGrozziieHeight}
                      onChange={(e) => setStandaloneGrozziieHeight(parseInt(e.target.value) || 50)}
                      className="h-8 w-full rounded-md border border-border bg-card px-2 text-center text-xs font-semibold text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Orientasi Roll & Format Segel */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStandaloneGrozziieRollOrientation("horizontal")}
                    className={`rounded-md border p-2 text-left transition-colors ${
                      standaloneGrozziieRollOrientation === "horizontal"
                        ? "border-success bg-lightsuccess text-success"
                        : "border-border bg-card text-foreground hover:border-primary/40"
                    }`}
                  >
                    <div className="text-[11px] font-semibold">↔ Horizontal (70mm)</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                      Keluar mendatar sejajar desain
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStandaloneGrozziieRollOrientation("vertical")}
                    className={`rounded-md border p-2 text-left transition-colors ${
                      standaloneGrozziieRollOrientation === "vertical"
                        ? "border-success bg-lightsuccess text-success"
                        : "border-border bg-card text-foreground hover:border-primary/40"
                    }`}
                  >
                    <div className="text-[11px] font-semibold">↕ Vertikal (50mm)</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                      Keluar tegak (auto-rotate 90°)
                    </div>
                  </button>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Format Cetak Segel
                  </label>
                  <select
                    value={standaloneGrozziiePairMode}
                    onChange={(e) =>
                      setStandaloneGrozziiePairMode(e.target.value as "both" | "left_only" | "right_only")
                    }
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="both">Pasangan (Kiri &amp; Kanan)</option>
                    <option value="left_only">Hanya Segel Kiri</option>
                    <option value="right_only">Hanya Segel Kanan</option>
                  </select>
                </div>

                {/* Collapsible Kalibrasi Lanjutan */}
                <div className="pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedCalibration((v) => !v)}
                    className="flex w-full items-center justify-between text-xs font-medium text-primary hover:underline"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Icon icon="solar:settings-linear" width={14} height={14} />
                      Kalibrasi Offset, Rotasi &amp; Test Print
                    </span>
                    <Icon
                      icon="solar:alt-arrow-down-linear"
                      width={14}
                      height={14}
                      className={`transition-transform ${showAdvancedCalibration ? "rotate-180" : ""}`}
                    />
                  </button>

                  {showAdvancedCalibration && (
                    <div className="mt-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] font-medium text-muted-foreground block mb-1">
                            Geser X ({standaloneGrozziieXOffset > 0 ? `+${standaloneGrozziieXOffset}` : standaloneGrozziieXOffset}mm)
                          </label>
                          <input
                            type="number"
                            min={-30}
                            max={30}
                            step={0.5}
                            value={standaloneGrozziieXOffset}
                            onChange={(e) => setStandaloneGrozziieXOffset(parseFloat(e.target.value) || 0)}
                            className="h-8 w-full rounded-md border border-border bg-card px-2 text-center text-xs font-semibold text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-medium text-muted-foreground block mb-1">
                            Geser Y ({standaloneGrozziieYOffset > 0 ? `+${standaloneGrozziieYOffset}` : standaloneGrozziieYOffset}mm)
                          </label>
                          <input
                            type="number"
                            min={-30}
                            max={30}
                            step={0.5}
                            value={standaloneGrozziieYOffset}
                            onChange={(e) => setStandaloneGrozziieYOffset(parseFloat(e.target.value) || 0)}
                            className="h-8 w-full rounded-md border border-border bg-card px-2 text-center text-xs font-semibold text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setStandaloneGrozziieRotate90(!standaloneGrozziieRotate90)}
                          className={`h-8 rounded-md border text-[11px] font-medium transition-colors ${
                            standaloneGrozziieRotate90
                              ? "border-primary bg-primary text-white"
                              : "border-border bg-card text-foreground"
                          }`}
                        >
                          Rotasi 90°: {standaloneGrozziieRotate90 ? "Aktif" : "Off"}
                        </button>
                        <div className="grid grid-cols-2 gap-1">
                          <button
                            type="button"
                            onClick={() => setStandaloneGrozziieDirection(0)}
                            className={`h-8 rounded-md border text-[11px] font-medium ${
                              standaloneGrozziieDirection === 0
                                ? "border-primary bg-primary text-white"
                                : "border-border bg-card text-foreground"
                            }`}
                          >
                            0°
                          </button>
                          <button
                            type="button"
                            onClick={() => setStandaloneGrozziieDirection(1)}
                            className={`h-8 rounded-md border text-[11px] font-medium ${
                              standaloneGrozziieDirection === 1
                                ? "border-primary bg-primary text-white"
                                : "border-border bg-card text-foreground"
                            }`}
                          >
                            180°
                          </button>
                        </div>
                      </div>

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
                        className="w-full h-8 rounded-md bg-lightwarning hover:bg-warning hover:text-white text-xs font-medium text-warning transition-colors disabled:opacity-50"
                      >
                        Cetak Pola Test (Diagnostik Area Cetak)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">Ukuran Kertas</label>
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
                    className={`${inputCls} bg-card cursor-pointer`}
                  >
                    <option value="a4">Kertas A4 (210×297 mm)</option>
                    <option value="f4">Kertas F4 / Folio (215×330 mm)</option>
                    <option value="a3">Kertas A3 (297×420 mm)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Jumlah Label / Lembar
                  </label>
                  <select
                    value={standaloneStikerCapacity}
                    onChange={(e) => {
                      const cap = parseInt(e.target.value);
                      setStandaloneStikerCapacity(cap);
                      setStandaloneStikerCountBesar(Math.floor(cap / 2));
                    }}
                    className={`${inputCls} bg-card cursor-pointer`}
                  >
                    {standaloneStikerPaperSize === "a4" && (
                      <>
                        <option value="6">6 Label (2×3 - Jumbo)</option>
                        <option value="8">8 Label (2×4 - Sangat Besar)</option>
                        <option value="10">10 Label (2×5 - Besar)</option>
                        <option value="12">12 Label (2×6 - Standar 7×5cm)</option>
                        <option value="16">16 Label (2×8 - Kompak)</option>
                        <option value="24">24 Label (3×8 - Padat)</option>
                      </>
                    )}
                    {standaloneStikerPaperSize === "f4" && (
                      <>
                        <option value="6">6 Label (2×3 - Jumbo)</option>
                        <option value="8">8 Label (2×4 - Sangat Besar)</option>
                        <option value="10">10 Label (2×5 - Besar)</option>
                        <option value="14">14 Label (2×7 - Standar Folio)</option>
                        <option value="18">18 Label (2×9 - Sedang)</option>
                        <option value="28">28 Label (3×10 - Padat)</option>
                      </>
                    )}
                    {standaloneStikerPaperSize === "a3" && (
                      <>
                        <option value="8">8 Label (2×4 - Super Jumbo)</option>
                        <option value="12">12 Label (3×4 - Sangat Besar)</option>
                        <option value="16">16 Label (2×8 - Besar)</option>
                        <option value="24">24 Label (3×8 - Standar A3)</option>
                        <option value="32">32 Label (4×8 - Padat)</option>
                        <option value="48">48 Label (4×12 - Maksimal)</option>
                      </>
                    )}
                  </select>
                </div>

                {standaloneStikerTemplate === "se2026" && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-foreground block mb-1">
                      Format Cetak Segel SE
                    </label>
                    <select
                      value={standaloneStikerSEPairMode}
                      onChange={(e) =>
                        setStandaloneStikerSEPairMode(e.target.value as "pair" | "left_only" | "right_only")
                      }
                      className={`${inputCls} bg-card cursor-pointer`}
                    >
                      <option value="pair">Pasangan Segel (Kiri Jam Batas &amp; Kanan Edukasi)</option>
                      <option value="left_only">Semua Segel Kiri (Jam Batas Konsumsi)</option>
                      <option value="right_only">Semua Segel Kanan (Edukasi &amp; Pengaduan)</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Tanggal & Jam Batas */}
            <div
              className={`grid gap-2.5 pt-2.5 border-t border-border ${
                standaloneStikerTemplate === "grozziie"
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-1 sm:grid-cols-3"
              }`}
            >
              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={standaloneStikerTanggal}
                  onChange={(e) => setStandaloneStikerTanggal(e.target.value)}
                  className={inputCls}
                />
              </div>
              {standaloneStikerTemplate !== "grozziie" && (
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Selesai Produksi
                  </label>
                  <input
                    type="time"
                    value={standaloneStikerJamSelesai}
                    onChange={(e) => setStandaloneStikerJamSelesai(e.target.value)}
                    className={inputCls}
                  />
                </div>
              )}
              <div>
                <label className="text-[11px] font-semibold text-error block mb-1">
                  Batas Konsumsi
                </label>
                <input
                  type="time"
                  value={standaloneStikerJamBatas}
                  onChange={(e) => setStandaloneStikerJamBatas(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </CardBox>

          {/* 3A. Kontrol Khusus SE 2026 & Grozziie */}
          {(standaloneStikerTemplate === "se2026" || standaloneStikerTemplate === "grozziie") && (
            <CardBox className="p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Icon icon="solar:phone-calling-linear" width={15} height={15} className="text-success" />
                  Informasi Segel &amp; Pengaduan SPPG
                </h4>
                <span className="text-[10px] text-muted-foreground">Auto dari SPPG</span>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Keterangan Wilayah / Pelayanan (Kop Kiri)
                </label>
                <input
                  type="text"
                  value={standaloneStikerSubWilayah}
                  onChange={(e) => setStandaloneStikerSubWilayah(e.target.value)}
                  placeholder="Contoh: Kawasan Pelayanan Mandiri"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Nomor WhatsApp Pengaduan (Segel Kanan)
                </label>
                <input
                  type="text"
                  value={standaloneStikerWaPengaduan}
                  onChange={(e) => setStandaloneStikerWaPengaduan(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">Instagram</label>
                  <input
                    type="text"
                    value={standaloneStikerInstagram}
                    onChange={(e) => setStandaloneStikerInstagram(e.target.value)}
                    placeholder="sppg_official"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">TikTok</label>
                  <input
                    type="text"
                    value={standaloneStikerTiktok}
                    onChange={(e) => setStandaloneStikerTiktok(e.target.value)}
                    placeholder="sppg_official"
                    className={inputCls}
                  />
                </div>
              </div>
            </CardBox>
          )}

          {/* 3B. Kontrol Khusus Klasik (Tabel Gizi) */}
          {standaloneStikerTemplate === "classic" && (
            <CardBox className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                <h4 className="text-xs font-semibold text-foreground">Kandungan Gizi Label</h4>
                <select
                  value={standaloneStikerMode}
                  onChange={(e) =>
                    setStandaloneStikerMode(e.target.value as "all_besar" | "all_kecil" | "split")
                  }
                  className="h-8 rounded-md border border-border bg-card px-2 text-xs font-medium text-primary outline-none focus:border-primary"
                >
                  <option value="all_besar">Semua Porsi Besar</option>
                  <option value="all_kecil">Semua Porsi Kecil</option>
                  <option value="split">Campuran (Split)</option>
                </select>
              </div>

              {standaloneStikerMode === "split" && (
                <div className="flex items-center justify-between gap-3 rounded-md bg-lightprimary px-3 py-2 text-xs">
                  <span className="font-medium text-primary">
                    Jumlah Label Porsi Besar (dari {standaloneStikerCapacity}):
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={standaloneStikerCapacity}
                    value={standaloneStikerCountBesar}
                    onChange={(e) =>
                      setStandaloneStikerCountBesar(
                        Math.min(standaloneStikerCapacity, Math.max(0, parseInt(e.target.value) || 0))
                      )
                    }
                    className="h-7 w-16 rounded border border-border bg-card px-2 text-center font-semibold text-foreground outline-none"
                  />
                </div>
              )}

              {/* Porsi Besar Grid */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-primary block">Porsi Besar</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      ["energi", "Energi"],
                      ["protein", "Prot"],
                      ["lemak", "Lemak"],
                      ["karbohidrat", "Karbo"],
                      ["serat", "Serat"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <span className="text-[10px] text-muted-foreground block text-center mb-0.5">{label}</span>
                      <input
                        type="text"
                        value={standaloneStikerGiziBesar[field]}
                        onChange={(e) =>
                          setStandaloneStikerGiziBesar({ ...standaloneStikerGiziBesar, [field]: e.target.value })
                        }
                        onFocus={(e) => e.target.select()}
                        className="h-8 w-full rounded-md border border-border bg-muted/40 px-1 text-center text-[11px] font-semibold text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Porsi Kecil Grid */}
              <div className="space-y-1.5 pt-2 border-t border-border">
                <span className="text-[11px] font-semibold text-success block">Porsi Kecil</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      ["energi", "Energi"],
                      ["protein", "Prot"],
                      ["lemak", "Lemak"],
                      ["karbohidrat", "Karbo"],
                      ["serat", "Serat"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <span className="text-[10px] text-muted-foreground block text-center mb-0.5">{label}</span>
                      <input
                        type="text"
                        value={standaloneStikerGiziKecil[field]}
                        onChange={(e) =>
                          setStandaloneStikerGiziKecil({ ...standaloneStikerGiziKecil, [field]: e.target.value })
                        }
                        onFocus={(e) => e.target.select()}
                        className="h-8 w-full rounded-md border border-border bg-muted/40 px-1 text-center text-[11px] font-semibold text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </CardBox>
          )}
        </div>

        {/* Right Column: Live Sheet Preview (7 Cols) */}
        <CardBox className="xl:col-span-7 p-4 space-y-3 sticky top-[86px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Icon icon="solar:eye-linear" width={16} height={16} className="text-primary" />
              <span>
                {standaloneStikerTemplate === "grozziie"
                  ? `Pratinjau Label Grozziie (${standaloneGrozziieWidth}×${standaloneGrozziieHeight} mm)`
                  : `Pratinjau Lembar ${standaloneStikerPaperSize.toUpperCase()} (${standaloneStikerCapacity} Label)`}
              </span>
            </h4>
            <Badge color="success">
              {standaloneStikerTemplate === "grozziie"
                ? "Segel Roll Kiri & Kanan"
                : standaloneStikerTemplate === "se2026"
                ? "Template SE BGN 2026"
                : "Template Klasik"}
            </Badge>
          </div>
          <div className="p-3 rounded-[7px] border border-border bg-muted/40 overflow-x-auto flex justify-center">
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
        </CardBox>
      </div>
    </div>
  );
}
