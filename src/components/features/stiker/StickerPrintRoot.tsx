"use client";

import React from "react";
import StickerRollGrozziie from "@/components/StickerRollGrozziie";
import StickerPrintSheetSE from "@/components/StickerPrintSheetSE";
import StickerPrintSheet from "@/components/StickerPrintSheet";
import type { useStickerManager } from "@/hooks/useStickerManager";

interface StickerPrintRootProps {
  sticker: ReturnType<typeof useStickerManager>;
  activeTab: string;
}

export default function StickerPrintRoot({ sticker, activeTab }: StickerPrintRootProps) {
  if (activeTab !== "stiker") return null;

  const {
    template: standaloneStikerTemplate,
    grozziieWidth: standaloneGrozziieWidth,
    grozziieHeight: standaloneGrozziieHeight,
    grozziiePairMode: standaloneGrozziiePairMode,
    subWilayah: standaloneStikerSubWilayah,
    waPengaduan: standaloneStikerWaPengaduan,
    tiktok: standaloneStikerTiktok,
    instagram: standaloneStikerInstagram,
    paperSize: standaloneStikerPaperSize,
    capacity: standaloneStikerCapacity,
    sePairMode: standaloneStikerSEPairMode,
    sppg: standaloneStikerSppg,
    menu: standaloneStikerMenu,
    mode: standaloneStikerMode,
    countBesar: standaloneStikerCountBesar,
    tanggal: standaloneStikerTanggal,
    jamSelesai: standaloneStikerJamSelesai,
    jamBatas: standaloneStikerJamBatas,
    giziBesar: standaloneStikerGiziBesar,
    giziKecil: standaloneStikerGiziKecil,
  } = sticker;

  return (
    <div id="sticker-print-root" className="hidden print:block">
      {standaloneStikerTemplate === "grozziie" ? (
        <StickerRollGrozziie
          widthMm={standaloneGrozziieWidth}
          heightMm={standaloneGrozziieHeight}
          pairMode={standaloneGrozziiePairMode}
          sppgName={standaloneStikerSppg}
          subWilayah={standaloneStikerSubWilayah}
          menu={standaloneStikerMenu}
          tanggal={standaloneStikerTanggal}
          jamSelesai={standaloneStikerJamSelesai}
          jamBatas={standaloneStikerJamBatas}
          waPengaduan={standaloneStikerWaPengaduan}
          tiktokPengaduan={standaloneStikerTiktok}
          igPengaduan={standaloneStikerInstagram}
        />
      ) : standaloneStikerTemplate === "se2026" ? (
        <StickerPrintSheetSE
          paperSize={standaloneStikerPaperSize}
          capacity={standaloneStikerCapacity}
          pairMode={standaloneStikerSEPairMode}
          sppgName={standaloneStikerSppg}
          subWilayah={standaloneStikerSubWilayah}
          menu={standaloneStikerMenu}
          tanggal={standaloneStikerTanggal}
          jamBatas={standaloneStikerJamBatas}
          waPengaduan={standaloneStikerWaPengaduan}
          tiktokPengaduan={standaloneStikerTiktok}
          igPengaduan={standaloneStikerInstagram}
        />
      ) : (
        <StickerPrintSheet
          paperSize={standaloneStikerPaperSize}
          capacity={standaloneStikerCapacity}
          mode={standaloneStikerMode}
          countBesar={standaloneStikerCountBesar}
          sppgName={standaloneStikerSppg}
          menu={standaloneStikerMenu}
          tanggal={standaloneStikerTanggal}
          jamSelesai={standaloneStikerJamSelesai}
          jamBatas={standaloneStikerJamBatas}
          giziBesar={standaloneStikerGiziBesar}
          giziKecil={standaloneStikerGiziKecil}
        />
      )}
    </div>
  );
}
