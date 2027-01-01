"use client";

export interface CutoutProgress {
  label: string;
  percent: number;
}

export interface CutoutResult {
  dataUrl: string;
  /** Raw mask-applied PNG without studio shadow (used by interactive refine brush) */
  rawCutoutDataUrl: string;
  width: number;
  height: number;
  engine?: "rmbg" | "local";
  modelUsed?: string;
}

export function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * Cleans up common segmentation errors on stainless-steel ompreng trays:
 * 1. Removes small stray background islands (keeps main largest object & >= 12% islands).
 * 2. Restores interior holes caused by bright metallic reflections inside the tray
 *    by flood-filling true background from the 4 outer edges.
 */
function cleanSegmentationMask(
  cutoutCanvas: HTMLCanvasElement,
  originalImg: HTMLImageElement | null
): void {
  const w = cutoutCanvas.width;
  const h = cutoutCanvas.height;
  const ctx = cutoutCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || w < 4 || h < 4) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;

  const fg = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (d[i * 4 + 3] >= 45) fg[i] = 1;
  }

  // 1. Connected-components labeling on foreground to drop stray specks
  const labels = new Int32Array(total);
  const compSizes: number[] = [0];
  const queue = new Int32Array(total);
  let nextLabel = 0;
  let maxCompSize = 0;
  let maxCompLabel = 0;

  for (let idx = 0; idx < total; idx++) {
    if (fg[idx] === 0 || labels[idx] !== 0) continue;
    nextLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = idx;
    labels[idx] = nextLabel;

    while (head < tail) {
      const cur = queue[head++];
      const x = cur % w;
      const y = (cur - x) / w;

      if (x > 0 && fg[cur - 1] && !labels[cur - 1]) {
        labels[cur - 1] = nextLabel;
        queue[tail++] = cur - 1;
      }
      if (x < w - 1 && fg[cur + 1] && !labels[cur + 1]) {
        labels[cur + 1] = nextLabel;
        queue[tail++] = cur + 1;
      }
      if (y > 0 && fg[cur - w] && !labels[cur - w]) {
        labels[cur - w] = nextLabel;
        queue[tail++] = cur - w;
      }
      if (y < h - 1 && fg[cur + w] && !labels[cur + w]) {
        labels[cur + w] = nextLabel;
        queue[tail++] = cur + w;
      }
    }

    compSizes.push(tail);
    if (tail > maxCompSize) {
      maxCompSize = tail;
      maxCompLabel = nextLabel;
    }
  }

  if (maxCompLabel > 0) {
    const minKeepSize = Math.max(800, Math.floor(maxCompSize * 0.12));
    for (let i = 0; i < total; i++) {
      const lbl = labels[i];
      if (lbl > 0 && compSizes[lbl] < minKeepSize) {
        fg[i] = 0;
        d[i * 4 + 3] = 0;
      }
    }
  }

  // 2. Flood-fill exterior background from the 4 borders to detect interior metallic holes
  const exterior = new Uint8Array(total);
  let head = 0;
  let tail = 0;
  const enqueueBg = (idx: number) => {
    if (fg[idx] === 0 && exterior[idx] === 0) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueBg(x);
    enqueueBg((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    enqueueBg(y * w);
    enqueueBg(y * w + (w - 1));
  }

  while (head < tail) {
    const cur = queue[head++];
    const x = cur % w;
    const y = (cur - x) / w;

    if (x > 0) enqueueBg(cur - 1);
    if (x < w - 1) enqueueBg(cur + 1);
    if (y > 0) enqueueBg(cur - w);
    if (y < h - 1) enqueueBg(cur + w);
  }

  let origData: Uint8ClampedArray | null = null;
  if (originalImg) {
    const origCanvas = document.createElement("canvas");
    origCanvas.width = w;
    origCanvas.height = h;
    const origCtx = origCanvas.getContext("2d", { willReadFrequently: true });
    if (origCtx) {
      origCtx.drawImage(originalImg, 0, 0, w, h);
      origData = origCtx.getImageData(0, 0, w, h).data;
    }
  }

  for (let i = 0; i < total; i++) {
    if (exterior[i] === 0 && d[i * 4 + 3] < 240) {
      const off = i * 4;
      if (origData) {
        d[off] = origData[off];
        d[off + 1] = origData[off + 1];
        d[off + 2] = origData[off + 2];
      }
      d[off + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Trims empty transparent margins around a segmented canvas,
 * scales to max 960px, and bakes a realistic 2-layer Photoshop studio drop-shadow.
 */
export function finalizeCutoutFromCanvas(srcCanvas: HTMLCanvasElement): CutoutResult {
  const srcW = srcCanvas.width;
  const srcH = srcCanvas.height;
  const srcCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!srcCtx) {
    throw new Error("Canvas 2D context tidak tersedia.");
  }

  const { data } = srcCtx.getImageData(0, 0, srcW, srcH);

  let minX = srcW;
  let minY = srcH;
  let maxX = 0;
  let maxY = 0;
  let foundOpaque = false;

  for (let y = 0; y < srcH; y++) {
    const rowOffset = y * srcW * 4;
    for (let x = 0; x < srcW; x++) {
      const alpha = data[rowOffset + x * 4 + 3];
      if (alpha > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        foundOpaque = true;
      }
    }
  }

  if (!foundOpaque) {
    minX = 0;
    minY = 0;
    maxX = srcW - 1;
    maxY = srcH - 1;
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);

  const maxObjDim = 720;
  const scale = Math.min(1, maxObjDim / Math.max(cropW, cropH));
  const drawW = Math.max(1, Math.round(cropW * scale));
  const drawH = Math.max(1, Math.round(cropH * scale));

  const padX = 36;
  const padTop = 26;
  const padBottom = 48;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = drawW + padX * 2;
  outCanvas.height = drawH + padTop + padBottom;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) {
    throw new Error("Gagal membuat canvas output cutout.");
  }

  outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);

  // Layer 1: Soft ambient floor shadow
  outCtx.save();
  outCtx.shadowColor = "rgba(15, 23, 42, 0.34)";
  outCtx.shadowBlur = 32;
  outCtx.shadowOffsetX = 0;
  outCtx.shadowOffsetY = 18;
  outCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, padX, padTop, drawW, drawH);
  outCtx.restore();

  // Layer 2: Crisp contact shadow
  outCtx.save();
  outCtx.shadowColor = "rgba(15, 23, 42, 0.22)";
  outCtx.shadowBlur = 10;
  outCtx.shadowOffsetX = 0;
  outCtx.shadowOffsetY = 6;
  outCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, padX, padTop, drawW, drawH);
  outCtx.restore();

  return {
    dataUrl: outCanvas.toDataURL("image/png"),
    rawCutoutDataUrl: srcCanvas.toDataURL("image/png"),
    width: outCanvas.width,
    height: outCanvas.height,
  };
}

// ---------------------------------------------------------------------------
// MODULE-LEVEL CACHE FOR BRIA RMBG-1.4 (loaded once, instant on next photos!)
// ---------------------------------------------------------------------------
interface SegPipelineCache {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  RawImage: any;
}

let rmbgCache: SegPipelineCache | null = null;

async function getRmbgPipeline(
  onProgress?: (progress: CutoutProgress) => void
): Promise<SegPipelineCache> {
  if (rmbgCache) return rmbgCache;

  const { AutoModel, AutoProcessor, RawImage, env } = await import("@huggingface/transformers");
  env.allowLocalModels = false;
  env.useBrowserCache = true;

  onProgress?.({ label: "Mengunduh model BRIA RMBG-1.4 (sekali saja)...", percent: 15 });

  const modelId = "briaai/RMBG-1.4";
  const [model, processor] = await Promise.all([
    AutoModel.from_pretrained(modelId, {
      // @ts-expect-error custom model_type config required by briaai/RMBG-1.4
      config: { model_type: "custom" },
      progress_callback: (info: { status?: string; progress?: number }) => {
        if (!onProgress) return;
        if (info.status === "progress" && typeof info.progress === "number") {
          onProgress({
            label: "Mengunduh model BRIA RMBG-1.4 (sekali saja)...",
            percent: Math.min(68, Math.round(15 + info.progress * 0.53)),
          });
        }
      },
    }),
    AutoProcessor.from_pretrained(modelId, {
      config: {
        do_normalize: true,
        do_pad: false,
        do_rescale: true,
        do_resize: true,
        image_mean: [0.5, 0.5, 0.5],
        feature_extractor_type: "ImageFeatureExtractor",
        image_std: [1, 1, 1],
        resample: 2,
        rescale_factor: 0.00392156862745098,
        size: { width: 1024, height: 1024 },
      },
    }),
  ]);

  rmbgCache = { model, processor, RawImage };
  return rmbgCache;
}

async function runBriaRmbg(
  sourceUrl: string,
  targetImg: HTMLImageElement,
  onProgress?: (progress: CutoutProgress) => void
): Promise<HTMLCanvasElement> {
  const { model, processor, RawImage } = await getRmbgPipeline(onProgress);

  onProgress?.({ label: "Memotong tepi ompreng dengan BRIA RMBG-1.4...", percent: 72 });
  const rawImage = await RawImage.fromURL(sourceUrl);
  const { pixel_values } = await processor(rawImage);
  const { output } = await model({ input: pixel_values });

  onProgress?.({ label: "Menerapkan masker presisi tinggi...", percent: 86 });
  const maskImage = await RawImage.fromTensor(output[0].mul(255).to("uint8")).resize(
    rawImage.width,
    rawImage.height
  );

  const w = targetImg.naturalWidth || targetImg.width;
  const h = targetImg.naturalHeight || targetImg.height;
  const outCanvas = document.createElement("canvas");
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext("2d", { willReadFrequently: true });
  if (!outCtx) throw new Error("Canvas 2D context tidak tersedia.");

  outCtx.drawImage(targetImg, 0, 0, w, h);
  const outData = outCtx.getImageData(0, 0, w, h);
  const od = outData.data;

  // Apply predicted alpha matte cleanly onto image pixels
  const maskData = maskImage.data as Uint8Array;
  const channels = maskImage.channels || 1;
  const totalPixels = w * h;
  for (let i = 0; i < totalPixels; i++) {
    const mVal = maskData[i * channels] ?? 0;
    if (mVal <= 28) {
      od[i * 4 + 3] = 0;
    } else if (mVal >= 225) {
      od[i * 4 + 3] = 255;
    } else {
      od[i * 4 + 3] = Math.round(((mVal - 28) / 197) * 255);
    }
  }

  outCtx.putImageData(outData, 0, 0);
  return outCanvas;
}

/**
 * Pure BRIA RMBG-1.4 Cutout Pipeline (@huggingface/transformers):
 * Runs 100% free & unlimited in the browser + metallic hole-fill + stray artifact cleanup
 * + 2-layer Photoshop studio drop shadow.
 * Falls back gracefully to @imgly/background-removal (isnet) only if Hugging Face CDN fails.
 */
export async function cutOutOmprengObject(
  input: Blob | string,
  onProgress?: (progress: CutoutProgress) => void
): Promise<CutoutResult> {
  let sourceUrl = "";
  let revokeLater = false;
  if (typeof input === "string") {
    sourceUrl = input;
  } else {
    sourceUrl = URL.createObjectURL(input);
    revokeLater = true;
  }

  try {
    const origImg = await loadImageFromSrc(sourceUrl);

    // 1. Primary: Full BRIA RMBG-1.4
    try {
      const rmbgCanvas = await runBriaRmbg(sourceUrl, origImg, onProgress);

      onProgress?.({ label: "Membersihkan tepi & lubang pantulan logam...", percent: 92 });
      cleanSegmentationMask(rmbgCanvas, origImg);

      onProgress?.({ label: "Memasang bayangan studio...", percent: 96 });
      const finalized = finalizeCutoutFromCanvas(rmbgCanvas);
      onProgress?.({ label: "Objek ompreng diseleksi oleh BRIA RMBG-1.4!", percent: 100 });
      return {
        ...finalized,
        engine: "rmbg",
        modelUsed: "BRIA RMBG-1.4",
      };
    } catch (rmbgErr) {
      console.warn("BRIA RMBG-1.4 gagal, beralih ke fallback lokal isnet:", rmbgErr);
    }

    // 2. Fallback: @imgly/background-removal (isnet)
    onProgress?.({ label: "Fallback ke AI lokal (isnet)...", percent: 25 });
    const { removeBackground } = await import("@imgly/background-removal");
    const resultBlob = await removeBackground(input, {
      model: "isnet",
      output: { format: "image/png", quality: 0.96 },
    });

    const cutImg = await loadImageFromBlob(resultBlob);
    const workCanvas = document.createElement("canvas");
    workCanvas.width = cutImg.naturalWidth || cutImg.width;
    workCanvas.height = cutImg.naturalHeight || cutImg.height;
    const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
    if (!workCtx) throw new Error("Canvas 2D context tidak tersedia.");
    workCtx.drawImage(cutImg, 0, 0);

    cleanSegmentationMask(workCanvas, origImg);
    const finalized = finalizeCutoutFromCanvas(workCanvas);
    onProgress?.({ label: "Objek ompreng siap!", percent: 100 });
    return {
      ...finalized,
      engine: "local",
      modelUsed: "isnet",
    };
  } finally {
    if (revokeLater) {
      URL.revokeObjectURL(sourceUrl);
    }
  }
}
