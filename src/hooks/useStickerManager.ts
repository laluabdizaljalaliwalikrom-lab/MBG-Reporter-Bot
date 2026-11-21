"use client";

import { useCallback, useState } from "react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import type { SppgData } from "@/types/sppg";
import type { Report } from "@/types/report";
import type { ToastCallback } from "@/types/dashboard";
import type {
  StickerDistributionMode,
  StickerNutritionData,
  StickerPaperSize,
  StickerSEPairMode,
  StickerTemplateType,
} from "@/types/sticker";
import { directPrintElementViaBle, isWebBluetoothSupported } from "@/lib/thermal-ble";

interface UseStickerManagerOptions {
  sppgList: SppgData[];
  showToast?: ToastCallback;
}

export function useStickerManager({ sppgList, showToast }: UseStickerManagerOptions) {
  const [template, setTemplate] = useState<StickerTemplateType>("grozziie");
  const [sePairMode, setSePairMode] = useState<StickerSEPairMode>("pair");
  const [grozziieWidth, setGrozziieWidth] = useState<number>(70);
  const [grozziieHeight, setGrozziieHeight] = useState<number>(50);
  const [grozziieRollOrientation, setGrozziieRollOrientation] = useState<"horizontal" | "vertical">("horizontal");
  const [grozziiePairMode, setGrozziiePairMode] = useState<"both" | "left_only" | "right_only">("both");
  const [grozziieXOffset, setGrozziieXOffset] = useState<number>(0);
  const [grozziieYOffset, setGrozziieYOffset] = useState<number>(0);
  const [grozziieDirection, setGrozziieDirection] = useState<0 | 1>(0);
  const [grozziieRotate90, setGrozziieRotate90] = useState<boolean>(false);
  const [subWilayah, setSubWilayah] = useState<string>("Kawasan Pelayanan Mandiri");
  const [waPengaduan, setWaPengaduan] = useState<string>("081234567890");
  const [tiktok, setTiktok] = useState<string>("sppg_bandung");
  const [instagram, setInstagram] = useState<string>("sppg_bandung");
  const [selectedReportId, setSelectedReportId] = useState<string>("");
  const [paperSize, setPaperSize] = useState<StickerPaperSize>("a4");
  const [capacity, setCapacity] = useState<number>(12);
  const [sppg, setSppg] = useState<string>("SPPG KOTA BANDUNG");
  const [menu, setMenu] = useState<string>("Nasi Putih, Ayam Goreng, Tumis Buncis, Buah");
  const [mode, setMode] = useState<StickerDistributionMode>("split");
  const [countBesar, setCountBesar] = useState<number>(6);
  const [tanggal, setTanggal] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [jamSelesai, setJamSelesai] = useState<string>("05:30");
  const [jamBatas, setJamBatas] = useState<string>("10:30");
  const [giziBesar, setGiziBesar] = useState<StickerNutritionData>({
    energi: "650",
    protein: "22",
    lemak: "18",
    karbohidrat: "85",
    serat: "6",
  });
  const [giziKecil, setGiziKecil] = useState<StickerNutritionData>({
    energi: "450",
    protein: "15",
    lemak: "12",
    karbohidrat: "60",
    serat: "4",
  });
  const [isDownloadingPDF, setIsDownloadingPDF] = useState<boolean>(false);
  const [isDownloadingPNG, setIsDownloadingPNG] = useState<boolean>(false);
  const [isPrintingBle, setIsPrintingBle] = useState<boolean>(false);
  const [bleStatusText, setBleStatusText] = useState<string>("");

  const getStickerTargetNode = () => {
    if (template === "grozziie") {
      return (document.querySelector("#app-root .grozziie-print-container") ||
        document.querySelector("#app-root .grozziie-label-page")) as HTMLElement | null;
    }
    return document.querySelector("#app-root .sticker-sheet") as HTMLElement | null;
  };

  const getPaperDimensionsMm = () => {
    if (template === "grozziie") {
      return {
        widthMm: grozziieWidth || 70,
        heightMm: grozziieHeight || 50,
        format: [grozziieWidth || 70, grozziieHeight || 50] as [number, number],
      };
    }
    if (paperSize === "a3") return { widthMm: 297, heightMm: 420, format: "a3" as const };
    if (paperSize === "f4") return { widthMm: 215, heightMm: 330, format: [215, 330] as [number, number] };
    return { widthMm: 210, heightMm: 297, format: "a4" as const };
  };

  const handlePrint = () => {
    let dynamicStyleEl = document.getElementById("dynamic-grozziie-page-style");
    if (!dynamicStyleEl) {
      dynamicStyleEl = document.createElement("style");
      dynamicStyleEl.id = "dynamic-grozziie-page-style";
      document.head.appendChild(dynamicStyleEl);
    }

    if (template === "grozziie") {
      const isRollHorizontal = grozziieRollOrientation === "horizontal";
      const w = isRollHorizontal ? (grozziieWidth || 70) : (grozziieHeight || 50);
      const h = isRollHorizontal ? (grozziieHeight || 50) : (grozziieWidth || 70);
      const orient = isRollHorizontal ? "landscape" : "portrait";

      dynamicStyleEl.innerHTML = `
        @media print {
          @page {
            size: ${w}mm ${h}mm ${orient} !important;
            margin: 0mm !important;
          }
          *, *::before, *::after {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: ${w}mm !important;
            height: ${h}mm !important;
            overflow: visible !important;
            background: #ffffff !important;
          }
          #sticker-print-root {
            position: relative !important;
            top: 0 !important;
            left: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: ${w}mm !important;
            overflow: visible !important;
          }
          .grozziie-print-container {
            margin: 0 !important;
            padding: 0 !important;
            gap: 0 !important;
          }
          .grozziie-label-page {
            width: ${grozziieWidth || 70}mm !important;
            height: ${grozziieHeight || 50}mm !important;
            max-height: ${grozziieHeight || 50}mm !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            margin: 0 !important;
            box-sizing: border-box !important;
            position: relative !important;
            top: ${grozziieYOffset}mm !important;
            left: ${grozziieXOffset}mm !important;
            transform-origin: top left !important;
          }
        }
      `;
    } else {
      const paperDimensions = getPaperDimensionsMm();
      const pW = paperDimensions.widthMm;
      const pH = paperDimensions.heightMm;
      dynamicStyleEl.innerHTML = `
        @media print {
          @page {
            size: ${pW}mm ${pH}mm portrait !important;
            margin: 0 !important;
          }
        }
      `;
    }
    window.print();
  };

  const handleDownloadPNG = async () => {
    setIsDownloadingPNG(true);
    try {
      const node = getStickerTargetNode();
      if (!node) throw new Error("Sticker sheet element not found");

      const width = node.scrollWidth || node.offsetWidth;
      const height = node.scrollHeight || node.offsetHeight;

      const dataUrl = await toPng(node, {
        quality: 1,
        pixelRatio: 3,
        width: width,
        height: height,
        backgroundColor: "#ffffff",
        cacheBust: true,
        style: {
          margin: "0",
          transform: "none",
          overflow: "visible",
        },
      });

      const a = document.createElement("a");
      a.href = dataUrl;
      const prefix =
        template === "grozziie"
          ? `Stiker_Grozziie_${grozziieWidth}x${grozziieHeight}mm`
          : `Stiker_Ompreng_${paperSize.toUpperCase()}`;
      a.download = `${prefix}_${tanggal || "MBG"}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast?.("File PNG stiker resolusi tinggi berhasil diunduh!", "success");
    } catch (err) {
      console.error("Gagal download PNG stiker:", err);
      showToast?.("Gagal mengunduh gambar PNG stiker.", "error");
    } finally {
      setIsDownloadingPNG(false);
    }
  };

  const handleDownloadPDF = async () => {
    setIsDownloadingPDF(true);
    try {
      const { widthMm, heightMm, format } = getPaperDimensionsMm();

      if (template === "grozziie") {
        const pages = document.querySelectorAll("#app-root .grozziie-label-page");
        if (pages.length === 0) throw new Error("Label Grozziie tidak ditemukan");

        const pdfDoc = new jsPDF({
          orientation: widthMm > heightMm ? "landscape" : "portrait",
          unit: "mm",
          format: format,
        });

        for (let i = 0; i < pages.length; i++) {
          if (i > 0) pdfDoc.addPage(format, widthMm > heightMm ? "landscape" : "portrait");
          const pageEl = pages[i] as HTMLElement;
          const w = pageEl.scrollWidth || pageEl.offsetWidth;
          const h = pageEl.scrollHeight || pageEl.offsetHeight;

          const dataUrl = await toPng(pageEl, {
            quality: 1,
            pixelRatio: 3,
            width: w,
            height: h,
            backgroundColor: "#ffffff",
            cacheBust: true,
            style: { margin: "0", transform: "none", overflow: "visible" },
          });

          pdfDoc.addImage(dataUrl, "PNG", 0, 0, widthMm, heightMm, undefined, "FAST");
        }

        pdfDoc.save(
          `Stiker_Grozziie_${grozziieWidth}x${grozziieHeight}mm_${tanggal || "MBG"}.pdf`
        );
        showToast?.("File PDF stiker label roll siap cetak berhasil diunduh!", "success");
        return;
      }

      const node = getStickerTargetNode();
      if (!node) throw new Error("Sticker sheet element not found");

      const width = node.scrollWidth || node.offsetWidth;
      const height = node.scrollHeight || node.offsetHeight;

      const dataUrl = await toPng(node, {
        quality: 1,
        pixelRatio: 3,
        width: width,
        height: height,
        backgroundColor: "#ffffff",
        cacheBust: true,
        style: {
          margin: "0",
          transform: "none",
          overflow: "visible",
        },
      });

      const pdfDoc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: format,
      });

      pdfDoc.addImage(dataUrl, "PNG", 0, 0, widthMm, heightMm, undefined, "FAST");
      pdfDoc.save(`Stiker_Ompreng_${paperSize.toUpperCase()}_${tanggal || "MBG"}.pdf`);

      showToast?.("File PDF stiker utuh (1 Lembar Penuh) berhasil diunduh!", "success");
    } catch (err) {
      console.error("Gagal download PDF stiker:", err);
      showToast?.("Gagal mengunduh PDF stiker.", "error");
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const handleDirectBluetoothPrint = async () => {
    if (!isWebBluetoothSupported()) {
      showToast?.(
        "Browser Anda tidak mendukung Web Bluetooth. Buka di Chrome/Edge PC atau Chrome Android.",
        "error"
      );
      return;
    }

    setIsPrintingBle(true);
    setBleStatusText("Mencari printer Bluetooth...");

    try {
      const pages = document.querySelectorAll("#app-root .grozziie-label-page");
      if (pages.length === 0) {
        throw new Error("Label Grozziie tidak ditemukan di layar.");
      }

      const visualW = grozziieWidth || 70;
      const visualH = grozziieHeight || 50;
      const isRollHorizontal = grozziieRollOrientation === "horizontal";
      const physW = isRollHorizontal ? visualW : visualH;
      const physH = isRollHorizontal ? visualH : visualW;

      for (let i = 0; i < pages.length; i++) {
        const pageEl = pages[i] as HTMLElement;
        setBleStatusText(`Mencetak label ${i + 1} dari ${pages.length}...`);
        await directPrintElementViaBle(pageEl, physW, physH, (msg) => setBleStatusText(msg), {
          xOffsetDots: Math.round(grozziieXOffset * 8),
          yOffsetDots: Math.round(grozziieYOffset * 8),
          direction: grozziieDirection,
          rotate90: grozziieRotate90,
        });
      }

      showToast?.("Label berhasil dicetak langsung ke printer Grozziie!", "success");
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Gagal mencetak via Bluetooth.";
      console.error("Direct BLE print error:", err);
      if (!errMsg.includes("User cancelled") && !errMsg.includes("cancelled")) {
        showToast?.(errMsg, "error");
      }
    } finally {
      setIsPrintingBle(false);
      setBleStatusText("");
    }
  };

  const loadReportIntoSticker = useCallback(
    (rep: Report) => {
      const sName = rep.sppgName || "SPPG KOTA BANDUNG";
      setSppg(sName);
      setMenu(rep.menu || "");
      setTanggal(rep.date || new Date().toISOString().split("T")[0]);

      const matchedSppg = sppgList.find((s) => s.nama_sppg.toLowerCase() === sName.toLowerCase());
      if (matchedSppg) {
        if (matchedSppg.kontak_pengaduan) setWaPengaduan(matchedSppg.kontak_pengaduan);
        if (matchedSppg.tiktok) setTiktok(matchedSppg.tiktok);
        if (matchedSppg.instagram) setInstagram(matchedSppg.instagram);
        if (matchedSppg.sub_wilayah) setSubWilayah(matchedSppg.sub_wilayah);
      }

      const ext = (rep as unknown as { extracted_data?: Record<string, unknown> }).extracted_data || {};
      const besar = (ext["Porsi Besar"] as Record<string, unknown>) || {};
      const kecil = (ext["Porsi Kecil"] as Record<string, unknown>) || {};
      if (besar.Energi || rep.giziBesar?.Energi) {
        setGiziBesar({
          energi: String(besar.Energi || rep.giziBesar?.Energi || "650"),
          protein: String(besar.Protein || rep.giziBesar?.Protein || "22"),
          lemak: String(besar.Lemak || rep.giziBesar?.Lemak || "18"),
          karbohidrat: String(besar.Karbohidrat || rep.giziBesar?.Karbohidrat || "85"),
          serat: String(besar.Serat || rep.giziBesar?.Serat || "6"),
        });
      }
      if (kecil.Energi || rep.giziKecil?.Energi) {
        setGiziKecil({
          energi: String(kecil.Energi || rep.giziKecil?.Energi || "450"),
          protein: String(kecil.Protein || rep.giziKecil?.Protein || "15"),
          lemak: String(kecil.Lemak || rep.giziKecil?.Lemak || "12"),
          karbohidrat: String(kecil.Karbohidrat || rep.giziKecil?.Karbohidrat || "60"),
          serat: String(kecil.Serat || rep.giziKecil?.Serat || "4"),
        });
      }
      setSelectedReportId(rep.id);
    },
    [sppgList]
  );

  return {
    template,
    setTemplate,
    sePairMode,
    setSePairMode,
    grozziieWidth,
    setGrozziieWidth,
    grozziieHeight,
    setGrozziieHeight,
    grozziieRollOrientation,
    setGrozziieRollOrientation,
    grozziiePairMode,
    setGrozziiePairMode,
    grozziieXOffset,
    setGrozziieXOffset,
    grozziieYOffset,
    setGrozziieYOffset,
    grozziieDirection,
    setGrozziieDirection,
    grozziieRotate90,
    setGrozziieRotate90,
    subWilayah,
    setSubWilayah,
    waPengaduan,
    setWaPengaduan,
    tiktok,
    setTiktok,
    instagram,
    setInstagram,
    selectedReportId,
    setSelectedReportId,
    paperSize,
    setPaperSize,
    capacity,
    setCapacity,
    sppg,
    setSppg,
    menu,
    setMenu,
    mode,
    setMode,
    countBesar,
    setCountBesar,
    tanggal,
    setTanggal,
    jamSelesai,
    setJamSelesai,
    jamBatas,
    setJamBatas,
    giziBesar,
    setGiziBesar,
    giziKecil,
    setGiziKecil,
    isDownloadingPDF,
    isDownloadingPNG,
    isPrintingBle,
    bleStatusText,
    handlePrint,
    handleDownloadPNG,
    handleDownloadPDF,
    handleDirectBluetoothPrint,
    loadReportIntoSticker,
  };
}
