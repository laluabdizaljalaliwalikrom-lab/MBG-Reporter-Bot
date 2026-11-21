export type StickerTemplateType = "grozziie" | "se2026" | "classic";
export type StickerSEPairMode = "pair" | "left_only" | "right_only";
export type StickerPaperSize = "a4" | "f4" | "a3";
export type StickerDistributionMode = "all_besar" | "all_kecil" | "split";

export interface StickerNutritionData {
  energi: string;
  protein: string;
  lemak: string;
  karbohidrat: string;
  serat: string;
}

export interface StickerConfig {
  template: StickerTemplateType;
  paperSize: StickerPaperSize;
  capacity: number;
  mode: StickerDistributionMode;
  countBesar: number;
  pairMode: StickerSEPairMode;
  sppgName: string;
  subWilayah: string;
  menu: string;
  tanggal: string;
  jamSelesai: string;
  jamBatas: string;
  waPengaduan: string;
  tiktok: string;
  instagram: string;
  giziBesar: StickerNutritionData;
  giziKecil: StickerNutritionData;
}
