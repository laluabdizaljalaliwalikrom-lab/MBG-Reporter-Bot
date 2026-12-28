"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@iconify/react";
import { POSTER_TEMPLATES } from "@/lib/poster-meta";
import type { ToastCallback } from "@/types/dashboard";

interface ReportPreviewModalProps {
  open: boolean;
  previewData: { reportId: string; posterUrl: string; caption: string } | null;
  selectedTemplate: string;
  isGeneratingTemplate: boolean;
  isConfirming: boolean;
  loadingAction: "download" | "copy" | null;
  onClose: () => void;
  onTemplateChange: (templateId: string) => void;
  onConfirm: (action: "confirm" | "cancel") => void;
  showToast?: ToastCallback;
}

export default function ReportPreviewModal({
  open,
  previewData,
  selectedTemplate,
  isGeneratingTemplate,
  isConfirming,
  loadingAction: initialLoadingAction,
  onClose,
  onTemplateChange,
  onConfirm,
  showToast,
}: ReportPreviewModalProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [localLoadingAction, setLocalLoadingAction] = useState<"download" | "copy" | null>(null);

  const activeLoadingAction = initialLoadingAction || localLoadingAction;

  useEffect(() => {
    if (open && mounted) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || !previewData || !mounted) return null;

  const handleDownload = async () => {
    if (!previewData.posterUrl) return;
    setLocalLoadingAction("download");
    try {
      const res = await fetch(previewData.posterUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `poster-laporan-${previewData.reportId}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast?.("Poster berhasil diunduh!", "success");
    } catch {
      showToast?.("Gagal mengunduh poster.", "error");
    } finally {
      setLocalLoadingAction(null);
    }
  };

  const handleCopy = async () => {
    setLocalLoadingAction("copy");
    try {
      await navigator.clipboard.writeText(previewData.caption);
      showToast?.("Teks laporan berhasil disalin ke clipboard!", "success");
    } catch {
      showToast?.("Gagal menyalin teks laporan.", "error");
    } finally {
      setLocalLoadingAction(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-[7px] border border-border bg-card text-card-foreground shadow-xl flex flex-col">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Pratinjau Poster &amp; Teks Laporan
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Tinjau poster dan caption terlebih dahulu. Pilih Simpan Laporan jika sudah sesuai, atau Revisi untuk mengubah data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
            aria-label="Tutup Pratinjau"
          >
            <Icon icon="solar:close-circle-linear" width={20} height={20} />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto">
          {/* Left Column: Poster Preview */}
          <div className="space-y-3 flex flex-col items-center">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                Draft Poster Laporan
              </span>
              {isGeneratingTemplate && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary animate-pulse">
                  <Icon icon="solar:refresh-linear" width={13} height={13} className="animate-spin" />
                  Membuat ulang...
                </span>
              )}
            </div>

            {/* Visual Template Selector Grid */}
            <div className="w-full rounded-[7px] border border-border bg-muted/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                  <Icon icon="solar:magic-stick-3-linear" width={14} height={14} className="text-primary" />
                  Pilih Gaya Desain Poster
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-lightprimary px-2 py-0.5 text-[10px] font-semibold text-primary">
                  Auto-Color Foto
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {POSTER_TEMPLATES.map((tpl) => {
                  const active = selectedTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={isGeneratingTemplate}
                      onClick={() => onTemplateChange(tpl.id)}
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
                              className="h-3 w-3 rounded-full border border-white/80 dark:border-slate-900"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {tpl.tag}
                        </span>
                      </div>
                      <p className={`text-[11px] font-semibold leading-tight truncate ${active ? "text-primary" : "text-foreground"}`}>
                        {tpl.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                        {tpl.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-full max-w-[380px] aspect-[4/5] rounded-[7px] border border-border bg-muted/40 overflow-hidden flex items-center justify-center relative">
              {previewData.posterUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewData.posterUrl}
                  alt="Laporan Poster"
                  loading="lazy"
                  className={`w-full h-full object-contain transition-opacity ${isGeneratingTemplate ? "opacity-50" : "opacity-100"}`}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <Icon icon="solar:refresh-linear" width={24} height={24} className="animate-spin text-primary" />
                  <span className="text-xs font-medium">Membuat Poster...</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Caption Preview */}
          <div className="space-y-2 flex flex-col">
            <span className="text-xs font-semibold text-foreground">
              Caption / Teks Laporan WhatsApp
            </span>
            <div className="flex-1 min-h-[260px] rounded-[7px] border border-border bg-muted/40 p-4 font-mono text-xs text-foreground overflow-y-auto whitespace-pre-wrap select-all leading-relaxed">
              {previewData.caption}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-border bg-muted/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isConfirming || !previewData.posterUrl || activeLoadingAction !== null}
              onClick={handleDownload}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white px-3.5 text-xs font-medium text-success transition-colors disabled:opacity-50"
            >
              <Icon
                icon={activeLoadingAction === "download" ? "solar:refresh-linear" : "solar:download-linear"}
                width={15}
                height={15}
                className={activeLoadingAction === "download" ? "animate-spin" : ""}
              />
              <span>{activeLoadingAction === "download" ? "Mengunduh..." : "Download Poster"}</span>
            </button>

            <button
              type="button"
              disabled={isConfirming || activeLoadingAction !== null}
              onClick={handleCopy}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-lightprimary hover:bg-primary hover:text-white px-3.5 text-xs font-medium text-primary transition-colors disabled:opacity-50"
            >
              <Icon
                icon={activeLoadingAction === "copy" ? "solar:refresh-linear" : "solar:copy-linear"}
                width={15}
                height={15}
                className={activeLoadingAction === "copy" ? "animate-spin" : ""}
              />
              <span>{activeLoadingAction === "copy" ? "Menyalin..." : "Copy Caption WA"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isConfirming}
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-4 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
            >
              <Icon icon="solar:pen-2-linear" width={15} height={15} />
              <span>Revisi</span>
            </button>
            <button
              type="button"
              disabled={isConfirming}
              onClick={() => onConfirm("confirm")}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-4 text-xs font-medium text-white transition-colors disabled:opacity-50"
            >
              <Icon
                icon={isConfirming ? "solar:refresh-linear" : "solar:check-circle-linear"}
                width={15}
                height={15}
                className={isConfirming ? "animate-spin" : ""}
              />
              <span>{isConfirming ? "Menyimpan..." : "Simpan Laporan"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
