"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  X,
} from "lucide-react";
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
  const [mounted, setMounted] = useState(false);
  const [localLoadingAction, setLocalLoadingAction] = useState<"download" | "copy" | null>(null);

  const activeLoadingAction = initialLoadingAction || localLoadingAction;

  useEffect(() => {
    setMounted(true);
  }, []);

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
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-gray-900/60 backdrop-blur-xs transition-opacity duration-300"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={() => onConfirm("cancel")}
        aria-hidden="true"
      />

      <div className="relative z-10 bg-white dark:bg-[#1f2937] border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] max-w-5xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#e3e6f0] dark:border-gray-700 bg-[#f8f9fc] dark:bg-gray-800/90 flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="font-bold text-[#4e73df] text-sm uppercase tracking-wide">
              Pratinjau Poster & Teks Laporan
            </h3>
            <p className="text-xs text-[#858796] dark:text-gray-400">
              Tinjau poster dan caption. Setelah disetujui, download poster lalu copy caption untuk dikirim ke grup WhatsApp.
            </p>
          </div>
          <button
            onClick={() => onConfirm("cancel")}
            className="p-1.5 rounded-[0.25rem] text-[#858796] hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-200 transition-colors"
            aria-label="Tutup Pratinjau"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto">
          {/* Left Column: Poster Image Preview */}
          <div className="space-y-3 flex flex-col items-center">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-bold text-[#4e73df] uppercase tracking-wider">
                Draft Poster Laporan
              </span>
              {isGeneratingTemplate && (
                <span className="text-xs text-[#4e73df] font-bold animate-pulse flex items-center gap-1">
                  <RefreshCw size={10} className="animate-spin" /> Merubah...
                </span>
              )}
            </div>

            {/* Template Selector Dropdown */}
            <div className="w-full bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] p-3 space-y-1 shadow-sm">
              <span className="text-[11px] text-[#5a5c69] dark:text-gray-400 font-bold block uppercase tracking-wider">
                Pilih Template Poster (6 Variasi)
              </span>
              <select
                value={selectedTemplate}
                disabled={isGeneratingTemplate}
                onChange={(e) => onTemplateChange(e.target.value)}
                className="w-full bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 focus:border-[#4e73df] rounded-[0.35rem] px-2.5 py-1.5 text-xs font-bold text-[#4e73df] outline-none cursor-pointer disabled:opacity-50"
              >
                <option value="1">Template 1: Modern Classic (Teal & Royal Blue - Default)</option>
                <option value="2">Template 2: Classic Beige & Sticky Note</option>
                <option value="3">Template 3: Sky Blue Grid & Yellow Gizi Table</option>
                <option value="4">Template 4: Bold Royal Blue & Starburst Badge</option>
                <option value="5">Template 5: Eco Green Fresh & Nutrition Grid</option>
                <option value="6">Template 6: Executive Gold & 5 Column Stat Pills</option>
              </select>
            </div>

            <div className="w-full max-w-[400px] aspect-[800/1100] bg-[#f8f9fc] dark:bg-gray-900 rounded-[0.35rem] overflow-hidden border border-[#e3e6f0] dark:border-gray-700 flex items-center justify-center relative shadow-sm">
              {previewData.posterUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewData.posterUrl}
                  alt="Laporan Poster"
                  loading="lazy"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#858796]">
                  <RefreshCw size={24} className="animate-spin text-[#4e73df]" />
                  <span className="text-xs font-semibold">Membuat Poster...</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Caption Preview */}
          <div className="space-y-2 flex flex-col">
            <span className="text-xs font-bold text-[#4e73df] uppercase tracking-wider">
              Caption / Teks Laporan
            </span>
            <div className="flex-1 p-4 bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] font-mono text-xs text-[#5a5c69] dark:text-gray-300 overflow-y-auto whitespace-pre-wrap select-all leading-relaxed shadow-sm">
              {previewData.caption}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-[#f8f9fc] dark:bg-gray-800/90 border-t border-[#e3e6f0] dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isConfirming || !previewData.posterUrl || activeLoadingAction !== null}
              onClick={handleDownload}
              className="flex items-center gap-2 px-3.5 py-2 bg-[#1cc88a] hover:bg-[#17a673] disabled:opacity-50 text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
            >
              {activeLoadingAction === "download" ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Download size={13} />
              )}
              {activeLoadingAction === "download" ? "Mengunduh..." : "Download Poster"}
            </button>

            <button
              type="button"
              disabled={isConfirming || activeLoadingAction !== null}
              onClick={handleCopy}
              className="flex items-center gap-2 px-3.5 py-2 bg-[#4e73df] hover:bg-[#2e59d9] disabled:opacity-50 text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
            >
              {activeLoadingAction === "copy" ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Copy size={13} />
              )}
              {activeLoadingAction === "copy" ? "Menyalin..." : "Copy Caption WA"}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isConfirming}
              onClick={() => onConfirm("cancel")}
              className="px-4 py-2 bg-[#858796] hover:bg-[#717384] disabled:opacity-50 text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
            >
              Revisi / Batal
            </button>
            <button
              type="button"
              disabled={isConfirming}
              onClick={() => onConfirm("confirm")}
              className="flex items-center gap-2 px-4 py-2 bg-[#1cc88a] hover:bg-[#17a673] disabled:opacity-50 text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
            >
              {isConfirming ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                <CheckCircle2 size={14} />
              )}
              {isConfirming ? "Menyetujui..." : "Setujui Laporan"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
