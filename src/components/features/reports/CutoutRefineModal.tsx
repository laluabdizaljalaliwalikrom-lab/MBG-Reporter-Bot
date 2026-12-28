"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@iconify/react";
import { finalizeCutoutFromCanvas, loadImageFromSrc } from "@/lib/ompreng-cutout";

interface CutoutRefineModalProps {
  open: boolean;
  originalSrc: string;
  rawCutoutSrc: string;
  onClose: () => void;
  onSave: (result: { dataUrl: string; rawCutoutDataUrl: string }) => void;
}

const emptySubscribe = () => () => {};

export default function CutoutRefineModal({
  open,
  originalSrc,
  rawCutoutSrc,
  onClose,
  onSave,
}: CutoutRefineModalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [tool, setTool] = useState<"erase" | "restore">("erase");
  const [brushSize, setBrushSize] = useState<number>(36);
  const [canUndo, setCanUndo] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const initCanvases = useCallback(async () => {
    if (!open || !rawCutoutSrc || !originalSrc) return;
    setIsLoading(true);
    try {
      const [cutImg, origImg] = await Promise.all([
        loadImageFromSrc(rawCutoutSrc),
        loadImageFromSrc(originalSrc),
      ]);

      const w = cutImg.naturalWidth || cutImg.width;
      const h = cutImg.naturalHeight || cutImg.height;

      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(cutImg, 0, 0, w, h);

      // Prepare offscreen original image aligned to exact cutout dimensions
      const origCanvas = document.createElement("canvas");
      origCanvas.width = w;
      origCanvas.height = h;
      const origCtx = origCanvas.getContext("2d");
      if (origCtx) {
        origCtx.drawImage(origImg, 0, 0, w, h);
      }
      origCanvasRef.current = origCanvas;

      historyRef.current = [ctx.getImageData(0, 0, w, h)];
      setCanUndo(false);
    } catch (err) {
      console.error("Gagal memuat kanvas perapian cutout:", err);
    } finally {
      setIsLoading(false);
    }
  }, [open, rawCutoutSrc, originalSrc]);

  useEffect(() => {
    if (open && mounted) {
      const timer = setTimeout(() => {
        void initCanvases();
      }, 0);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [open, mounted, initCanvases]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      scale: (scaleX + scaleY) / 2,
    };
  };

  const strokeBetween = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    scale: number
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const radius = Math.max(4, brushSize * scale);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = radius;

    if (tool === "erase") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else if (origCanvasRef.current) {
      const pattern = ctx.createPattern(origCanvasRef.current, "no-repeat");
      if (pattern) {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = pattern;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPtRef.current = { x: pt.x, y: pt.y };
    strokeBetween(pt, { x: pt.x + 0.1, y: pt.y + 0.1 }, pt.scale);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPtRef.current) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    strokeBetween(lastPtRef.current, pt, pt.scale);
    lastPtRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (canvas && ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (historyRef.current.length > 16) {
        historyRef.current.shift();
      }
      setCanUndo(historyRef.current.length > 1);
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 1);
  };

  const handleApply = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsSaving(true);
    try {
      const finalized = finalizeCutoutFromCanvas(canvas);
      onSave({
        dataUrl: finalized.dataUrl,
        rawCutoutDataUrl: finalized.rawCutoutDataUrl,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-[7px] border border-border bg-card text-card-foreground shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border bg-muted/40 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Icon icon="solar:magic-stick-3-linear" width={18} height={18} className="text-primary" />
              Rapikan Seleksi Objek Ompreng
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Gunakan kuas Hapus untuk membuang sisa latar, atau Kembalikan untuk memunculkan pinggiran ompreng yang terpotong.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
            aria-label="Tutup"
          >
            <Icon icon="solar:close-circle-linear" width={20} height={20} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-3 border-b border-border bg-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool("erase")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                tool === "erase"
                  ? "bg-error text-white"
                  : "border border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              <Icon icon="solar:eraser-linear" width={15} height={15} />
              <span>Hapus Latar</span>
            </button>
            <button
              type="button"
              onClick={() => setTool("restore")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                tool === "restore"
                  ? "bg-success text-white"
                  : "border border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              <Icon icon="solar:pen-new-round-linear" width={15} height={15} />
              <span>Kembalikan Objek</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <span>Kuas:</span>
              <input
                type="range"
                min={10}
                max={80}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-24 accent-primary cursor-pointer"
              />
              <span className="w-8 text-right font-semibold text-foreground">{brushSize}px</span>
            </label>

            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
            >
              <Icon icon="solar:undo-left-linear" width={14} height={14} />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={() => void initCanvases()}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Icon icon="solar:restart-linear" width={14} height={14} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Canvas Workspace */}
        <div className="flex-1 overflow-auto p-4 bg-muted/30 flex items-center justify-center min-h-[360px]">
          <div
            className="relative rounded-md border border-border overflow-hidden shadow-sm max-w-full"
            style={{
              backgroundImage:
                "linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)",
              backgroundSize: "18px 18px",
              backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
              backgroundColor: "#f8fafc",
            }}
          >
            {isLoading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 text-white text-xs font-medium gap-2">
                <Icon icon="solar:refresh-linear" width={18} height={18} className="animate-spin" />
                <span>Memuat gambar...</span>
              </div>
            )}
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="block max-h-[56vh] max-w-full w-auto h-auto touch-none cursor-crosshair"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border bg-muted/40 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-md border border-border bg-card hover:bg-muted px-4 text-xs font-medium text-foreground"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isLoading || isSaving}
            onClick={handleApply}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Icon icon="solar:check-circle-linear" width={15} height={15} />
            <span>{isSaving ? "Menyimpan..." : "Simpan Potongan"}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
