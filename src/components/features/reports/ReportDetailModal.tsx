"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@iconify/react";
import Badge from "@/components/ui/Badge";
import { POSTER_TEMPLATES } from "@/lib/poster-meta";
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

  useEffect(() => {
    if (report && mounted) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [report, mounted]);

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

  const nutritionRows = [
    { label: "Energi", unit: "kkal", besar: report.giziBesar?.Energi, kecil: report.giziKecil?.Energi, highlight: true },
    { label: "Protein", unit: "g", besar: report.giziBesar?.Protein, kecil: report.giziKecil?.Protein },
    { label: "Lemak", unit: "g", besar: report.giziBesar?.Lemak, kecil: report.giziKecil?.Lemak },
    { label: "Karbohidrat", unit: "g", besar: report.giziBesar?.Karbohidrat, kecil: report.giziKecil?.Karbohidrat },
    { label: "Serat", unit: "g", besar: report.giziBesar?.Serat, kecil: report.giziKecil?.Serat },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-[7px] border border-border bg-card text-card-foreground shadow-xl flex flex-col">
        {/* ── HEADER ──────────────────────────────────────────────── */}
        <div className="shrink-0 px-5 py-3.5 border-b border-border bg-muted/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-lightprimary text-primary">
              <Icon icon="solar:clipboard-list-linear" width={20} height={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-primary">
                  Detail Laporan Harian
                </span>
                <Badge
                  variant="solid"
                  color={
                    report.status === "Draft"
                      ? "warning"
                      : report.status === "Approved"
                      ? "primary"
                      : "success"
                  }
                  className="text-[11px] px-2 py-0.5"
                >
                  {report.status === "Draft"
                    ? "Draft"
                    : report.status === "Approved"
                    ? "Disetujui"
                    : "Terkirim"}
                </Badge>
              </div>
              <h3 className="text-base font-semibold text-foreground truncate leading-tight mt-0.5">
                {formattedDate}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
            aria-label="Tutup Modal"
          >
            <Icon icon="solar:close-circle-linear" width={20} height={20} />
          </button>
        </div>

        {/* ── BODY ────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr]">
            {/* ══ LEFT COLUMN: MEDIA PREVIEW & TEMPLATE ════════════ */}
            <div className="border-b lg:border-b-0 lg:border-r border-border bg-muted/30 p-4 flex flex-col gap-3">
              {/* Media Switcher Tabs */}
              <div className="grid grid-cols-3 rounded-md bg-muted p-0.5 border border-border text-xs font-medium">
                {(
                  [
                    { id: "poster", label: "Poster", icon: "solar:gallery-linear" },
                    { id: "photo", label: "Foto Asli", icon: "solar:camera-linear" },
                    { id: "caption", label: "Caption", icon: "solar:file-text-linear" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedMediaTab(t.id)}
                    className={`py-1.5 px-2 rounded flex items-center justify-center gap-1 text-[11px] transition-colors ${
                      activeMediaTab === t.id
                        ? "bg-card text-primary font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon icon={t.icon} width={13} height={13} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {/* Active Media Container */}
              <div className="relative rounded-[7px] overflow-hidden border border-border bg-card flex flex-col items-center justify-center min-h-[300px]">
                {activeMediaTab === "poster" ? (
                  report.posterUrl ? (
                    <div className="relative w-full aspect-[4/5] bg-muted/50 flex items-center justify-center overflow-hidden">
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
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/70 hover:bg-black px-2.5 py-1 text-[11px] font-medium text-white transition-colors"
                      >
                        <Icon icon="solar:square-top-down-linear" width={13} height={13} />
                        <span>Buka Penuh</span>
                      </a>
                    </div>
                  ) : (
                    <div className="w-full aspect-[4/5] flex flex-col items-center justify-center gap-2 p-6 text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-lightprimary text-primary">
                        <Icon icon="solar:gallery-linear" width={22} height={22} />
                      </div>
                      <p className="text-xs font-semibold text-foreground">Poster Belum Dibuat</p>
                      <p className="text-[11px] text-muted-foreground">
                        Pilih template di bawah untuk membuat poster otomatis.
                      </p>
                    </div>
                  )
                ) : activeMediaTab === "photo" ? (
                  report.photoUrl ? (
                    <div className="relative w-full aspect-[4/3] bg-muted/50 flex items-center justify-center overflow-hidden">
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
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/70 hover:bg-black px-2.5 py-1 text-[11px] font-medium text-white transition-colors"
                      >
                        <Icon icon="solar:square-top-down-linear" width={13} height={13} />
                        <span>Buka Penuh</span>
                      </a>
                    </div>
                  ) : (
                    <div className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 p-6 text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Icon icon="solar:camera-linear" width={22} height={22} />
                      </div>
                      <p className="text-xs font-semibold text-foreground">Foto Tidak Tersedia</p>
                      <p className="text-[11px] text-muted-foreground">
                        Laporan ini dibuat tanpa lampiran foto dokumentasi.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="w-full h-[340px] p-3.5 overflow-y-auto font-mono text-[11px] text-foreground whitespace-pre-wrap select-all leading-relaxed">
                    {captionText}
                  </div>
                )}
              </div>

              {/* Template Selector Card */}
              <div className="rounded-[7px] border border-border bg-card p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                    <Icon icon="solar:palette-linear" width={14} height={14} className="text-primary" />
                    Ganti Template Poster
                  </span>
                  {isGeneratingPoster && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary animate-pulse">
                      <Icon icon="solar:refresh-linear" width={12} height={12} className="animate-spin" />
                      Memproses...
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {POSTER_TEMPLATES.map((tpl) => {
                    const active = selectedTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={isGeneratingPoster}
                        onClick={() => handleTemplateChange(tpl.id)}
                        className={`text-left rounded-md border p-2 transition-all disabled:opacity-50 ${
                          active
                            ? "border-primary bg-lightprimary/60 ring-1 ring-primary"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <div className="flex items-center -space-x-1">
                            {tpl.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="h-2.5 w-2.5 rounded-full border border-white/80 dark:border-slate-900"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            {tpl.tag}
                          </span>
                        </div>
                        <p className={`text-[11px] font-semibold leading-tight truncate ${active ? "text-primary" : "text-foreground"}`}>
                          {tpl.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ══ RIGHT COLUMN: DETAILED REPORT INFORMATION ═══════════ */}
            <div className="p-4 sm:p-5 space-y-4">
              {/* Meta Info Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-[7px] border border-border bg-muted/30 px-3 py-2.5 flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-lightprimary text-primary">
                    <Icon icon="solar:calendar-linear" width={16} height={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-muted-foreground">Tanggal Laporan</p>
                    <p className="text-xs font-semibold text-foreground truncate">{formattedDate}</p>
                  </div>
                </div>

                <div className="rounded-[7px] border border-border bg-muted/30 px-3 py-2.5 flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-lightsuccess text-success">
                    <Icon icon="solar:user-linear" width={16} height={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-muted-foreground">Petugas Pelapor</p>
                    <p className="text-xs font-semibold text-foreground truncate">
                      {report.picName || "Petugas SPPG"} ({report.picPhone || "Dashboard"})
                    </p>
                  </div>
                </div>

                {(report.distributionTime || report.temperatureServed) && (
                  <>
                    {report.distributionTime && (
                      <div className="rounded-[7px] border border-border bg-muted/30 px-3 py-2.5 flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-lightsecondary text-secondary">
                          <Icon icon="solar:clock-circle-linear" width={16} height={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">Waktu</p>
                          <p className="text-xs font-semibold text-foreground font-mono truncate">
                            {report.distributionTime}
                          </p>
                        </div>
                      </div>
                    )}
                    {report.temperatureServed && (
                      <div className="rounded-[7px] border border-border bg-muted/30 px-3 py-2.5 flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-lightwarning text-warning">
                          <Icon icon="solar:temperature-linear" width={16} height={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">Suhu Saji</p>
                          <p className="text-xs font-semibold text-foreground font-mono truncate">
                            {report.temperatureServed}
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Menu Makanan Card */}
              <div className="rounded-[7px] bg-lightprimary px-4 py-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Icon icon="solar:bowl-spoon-linear" width={15} height={15} className="text-primary" />
                  <span className="text-[11px] font-semibold text-primary">
                    Menu Makanan yang Disajikan
                  </span>
                </div>
                <p className="text-sm font-semibold text-foreground leading-relaxed">
                  {report.menu || "-"}
                </p>
              </div>

              {/* Compact Pastel KPI Strip: Distribusi Penerima */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    Distribusi Penerima Manfaat
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Total:{" "}
                    <strong className="text-foreground">
                      {report.totalBeneficiaries.toLocaleString("id-ID")}
                    </strong>{" "}
                    porsi
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-[7px] bg-lightprimary p-3 text-center">
                    <p className="text-[11px] font-medium text-primary">Total Porsi</p>
                    <p className="text-lg font-semibold text-primary mt-0.5 leading-tight">
                      {report.totalBeneficiaries.toLocaleString("id-ID")}
                    </p>
                  </div>
                  <div className="rounded-[7px] bg-lightsecondary p-3 text-center">
                    <p className="text-[11px] font-medium text-secondary">Porsi Besar</p>
                    <p className="text-lg font-semibold text-secondary mt-0.5 leading-tight">
                      {report.largePortions.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">SD 4-6, SMP, SMA</p>
                  </div>
                  <div className="rounded-[7px] bg-lightsuccess p-3 text-center">
                    <p className="text-[11px] font-medium text-success">Porsi Kecil</p>
                    <p className="text-lg font-semibold text-success mt-0.5 leading-tight">
                      {report.smallPortions.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">PAUD, TK, SD 1-3</p>
                  </div>
                  <div className="rounded-[7px] bg-lightwarning p-3 text-center">
                    <p className="text-[11px] font-medium text-warning">PMT B3</p>
                    <p className="text-lg font-semibold text-warning mt-0.5 leading-tight">
                      {totalB3.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Balita, Bumil, Busui</p>
                  </div>
                </div>

                {totalB3 > 0 && (
                  <div className="flex items-center gap-2 rounded-[7px] border border-border bg-muted/30 px-3 py-2 flex-wrap text-xs">
                    <span className="text-[11px] font-medium text-muted-foreground">Rincian B3:</span>
                    {(report.balita ?? 0) > 0 && (
                      <Badge color="warning">{report.balita} Balita</Badge>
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

              {/* Nutrition Table */}
              {hasNutrition && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground block">
                    Informasi Nilai Gizi Makanan
                  </span>
                  <div className="overflow-hidden rounded-[7px] border border-border">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-foreground">
                          <th className="py-2 px-3">Zat Gizi</th>
                          <th className="py-2 px-3 text-center">Porsi Besar</th>
                          <th className="py-2 px-3 text-center">Porsi Kecil</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {nutritionRows.map((row) => (
                          <tr key={row.label} className="hover:bg-lightprimary/30 transition-colors">
                            <td className="py-2 px-3 font-medium text-foreground flex items-center gap-1.5">
                              {row.highlight && (
                                <Icon icon="solar:flame-linear" width={13} height={13} className="text-warning" />
                              )}
                              {row.label}
                            </td>
                            <td className="py-2 px-3 text-center font-semibold text-primary">
                              {row.besar ?? "-"} {row.unit}
                            </td>
                            <td className="py-2 px-3 text-center font-semibold text-success">
                              {row.kecil ?? "-"} {row.unit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Notes */}
              {report.notes && (
                <div className="rounded-[7px] bg-lightwarning px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold text-warning block mb-0.5">
                    Catatan Lapangan
                  </span>
                  <p className="text-xs text-foreground italic leading-relaxed">
                    &ldquo;{report.notes}&rdquo;
                  </p>
                </div>
              )}

              {/* Status Workflow */}
              <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Ubah Status Laporan
                </span>

                <div className="flex items-center gap-2 flex-wrap">
                  {report.status === "Draft" && (
                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => handleStatusChange("Approved")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-3.5 text-xs font-medium text-white transition-colors disabled:opacity-50"
                    >
                      <Icon
                        icon={actionLoading === "status" ? "solar:refresh-linear" : "solar:check-circle-linear"}
                        width={14}
                        height={14}
                        className={actionLoading === "status" ? "animate-spin" : ""}
                      />
                      <span>Setujui Laporan</span>
                    </button>
                  )}

                  {report.status === "Approved" && (
                    <>
                      <button
                        type="button"
                        disabled={actionLoading !== null}
                        onClick={() => handleStatusChange("Draft")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
                      >
                        <Icon icon="solar:undo-left-linear" width={14} height={14} />
                        <span>Ke Draft</span>
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading !== null}
                        onClick={() => handleStatusChange("Sent")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-success hover:bg-successemphasis px-3.5 text-xs font-medium text-white transition-colors disabled:opacity-50"
                      >
                        <Icon
                          icon={actionLoading === "status" ? "solar:refresh-linear" : "solar:plain-linear"}
                          width={14}
                          height={14}
                          className={actionLoading === "status" ? "animate-spin" : ""}
                        />
                        <span>Tandai Terkirim</span>
                      </button>
                    </>
                  )}

                  {report.status === "Sent" && (
                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => handleStatusChange("Approved")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
                    >
                      <Icon icon="solar:undo-left-linear" width={14} height={14} />
                      <span>Kembalikan ke Disetujui</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── FOOTER ──────────────────────────────────────────────── */}
        <div className="shrink-0 px-5 py-3 border-t border-border bg-muted/40 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!report.posterUrl || actionLoading !== null}
              onClick={handleDownloadPoster}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white px-3 text-xs font-medium text-success transition-colors disabled:opacity-50"
            >
              <Icon
                icon={actionLoading === "download" ? "solar:refresh-linear" : "solar:download-linear"}
                width={14}
                height={14}
                className={actionLoading === "download" ? "animate-spin" : ""}
              />
              <span>Download Poster</span>
            </button>

            <button
              type="button"
              disabled={actionLoading !== null}
              onClick={handleCopyCaption}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-lightprimary hover:bg-primary hover:text-white px-3 text-xs font-medium text-primary transition-colors disabled:opacity-50"
            >
              <Icon
                icon={actionLoading === "copy" ? "solar:refresh-linear" : "solar:copy-linear"}
                width={14}
                height={14}
                className={actionLoading === "copy" ? "animate-spin" : ""}
              />
              <span>Copy Caption WA</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenSticker(report)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-lightsecondary hover:bg-secondary hover:text-white px-3 text-xs font-medium text-secondary transition-colors"
            >
              <Icon icon="solar:printer-linear" width={14} height={14} />
              <span>Stiker Ompreng</span>
            </button>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-primary transition-colors"
              title="Klik untuk menyalin ID Laporan"
            >
              <span>ID: {report.id?.slice(0, 8)}...</span>
              <Icon
                icon={copiedId ? "solar:check-circle-linear" : "solar:copy-linear"}
                width={12}
                height={12}
                className={copiedId ? "text-success" : ""}
              />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 items-center rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-medium text-foreground transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
