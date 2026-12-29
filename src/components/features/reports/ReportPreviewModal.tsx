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
  const [copiedFeedback, setCopiedFeedback] = useState(false);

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

  const activeTpl = POSTER_TEMPLATES.find((t) => t.id === selectedTemplate) || POSTER_TEMPLATES[0];

  const handleDownload = async () => {
    if (!previewData.posterUrl) return;
    setLocalLoadingAction("download");
    try {
      const res = await fetch(previewData.posterUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `poster-sigizi-${previewData.reportId}.png`;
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
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 1800);
      showToast?.("Caption laporan disalin ke clipboard!", "success");
    } catch {
      showToast?.("Gagal menyalin caption laporan.", "error");
    } finally {
      setLocalLoadingAction(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-[12px] border border-border bg-card text-foreground shadow-lg flex flex-col animate-modal-enter">
        {/* Top Header */}
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-lightprimary text-primary">
              <Icon icon="solar:gallery-wide-bold-duotone" width={18} height={18} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
                Pratinjau Poster &amp; Laporan Harian
              </h3>
              <p className="text-[11px] text-muted-foreground truncate">
                Pilih gaya poster, cek caption WhatsApp, lalu simpan jika sudah sesuai
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
            aria-label="Tutup Pratinjau"
          >
            <Icon icon="solar:close-circle-linear" width={20} height={20} />
          </button>
        </div>

        {/* Main 2-Column Studio Body */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT (5 cols): Full-Focus Poster Showcase */}
          <div className="lg:col-span-5 bg-muted/40 border-b lg:border-b-0 lg:border-r border-border p-5 flex flex-col items-center justify-between gap-3">
            <div className="w-full flex items-center justify-between text-[11px]">
              <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                {activeTpl?.name || "Poster"}
              </span>
              <span className="text-muted-foreground font-mono">1080 × 1350 px</span>
            </div>

            <div className="w-full max-w-[340px] aspect-[4/5] rounded-[7px] border border-border bg-card overflow-hidden flex items-center justify-center relative shadow-sm">
              {previewData.posterUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewData.posterUrl}
                  alt="Pratinjau Poster Laporan"
                  className={`w-full h-full object-contain transition-opacity duration-200 ${
                    isGeneratingTemplate ? "opacity-40" : "opacity-100"
                  }`}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary" />
                  <span className="text-xs font-medium">Membuat Poster...</span>
                </div>
              )}

              {isGeneratingTemplate && previewData.posterUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/50 backdrop-blur-[1px]">
                  <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary" />
                  <span className="rounded-full bg-card/90 border border-border px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    Merender gaya baru...
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isConfirming || !previewData.posterUrl || activeLoadingAction !== null}
              onClick={handleDownload}
              className="w-full max-w-[340px] inline-flex h-9 items-center justify-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightsuccess hover:text-success hover:border-success/30 px-3.5 text-xs font-semibold text-foreground transition-colors disabled:opacity-50"
            >
              <Icon
                icon={activeLoadingAction === "download" ? "solar:refresh-linear" : "solar:download-minimalistic-linear"}
                width={15}
                height={15}
                className={activeLoadingAction === "download" ? "animate-spin" : ""}
              />
              <span>
                {activeLoadingAction === "download" ? "Mengunduh PNG..." : "Unduh Poster PNG"}
              </span>
            </button>
          </div>

          {/* RIGHT (7 cols): Template Picker + WhatsApp Caption */}
          <div className="lg:col-span-7 p-5 flex flex-col gap-4 min-w-0">
            {/* Section 1: 6 Poster Styles */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Icon icon="solar:pallete-2-linear" width={15} height={15} className="text-primary" />
                  Gaya Desain Poster
                </span>
                <span className="text-[11px] text-muted-foreground">
                  6 template siap media sosial
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {POSTER_TEMPLATES.map((tpl) => {
                  const active = selectedTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={isGeneratingTemplate}
                      onClick={() => onTemplateChange(tpl.id)}
                      className={`text-left rounded-[7px] border px-2.5 py-2 transition-colors disabled:opacity-50 ${
                        active
                          ? "border-primary bg-lightprimary/70"
                          : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <div className="flex items-center -space-x-1">
                          {tpl.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="h-3 w-3 rounded-full border border-card"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            active ? "text-primary" : "text-muted-foreground"
                          }`}
                        >
                          {tpl.tag}
                        </span>
                      </div>
                      <p
                        className={`text-xs font-semibold leading-tight truncate ${
                          active ? "text-primary" : "text-foreground"
                        }`}
                      >
                        {tpl.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {tpl.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: WhatsApp Caption */}
            <div className="flex-1 flex flex-col min-h-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Icon icon="solar:chat-round-line-linear" width={15} height={15} className="text-success" />
                  Caption Laporan WhatsApp
                </span>
                <button
                  type="button"
                  disabled={isConfirming || activeLoadingAction !== null}
                  onClick={handleCopy}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                    copiedFeedback
                      ? "bg-lightsuccess text-success"
                      : "bg-lightprimary text-primary hover:bg-primary hover:text-white"
                  }`}
                >
                  <Icon
                    icon={copiedFeedback ? "solar:check-circle-bold" : "solar:copy-linear"}
                    width={13}
                    height={13}
                  />
                  <span>{copiedFeedback ? "Tersalin!" : "Salin Teks"}</span>
                </button>
              </div>

              <div className="flex-1 min-h-[210px] max-h-[300px] rounded-[7px] border border-border bg-muted/35 p-3.5 font-mono text-xs text-foreground overflow-y-auto whitespace-pre-wrap select-all leading-relaxed">
                {previewData.caption}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 border-t border-border bg-card flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1.5">
            <Icon icon="solar:info-circle-linear" width={14} height={14} className="text-primary shrink-0" />
            <span>Draft belum tersimpan ke database hingga Anda klik <strong>Simpan Laporan</strong>.</span>
          </p>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={isConfirming}
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-4 text-xs font-semibold text-foreground transition-colors disabled:opacity-50"
            >
              <Icon icon="solar:pen-2-linear" width={14} height={14} />
              <span>Revisi</span>
            </button>
            <button
              type="button"
              disabled={isConfirming || isGeneratingTemplate}
              onClick={() => onConfirm("confirm")}
              className="inline-flex h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50"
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
