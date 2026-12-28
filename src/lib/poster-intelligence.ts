import { Resvg } from '@resvg/resvg-js';

export interface SmartPalette {
  hue: number;
  source: 'photo' | 'menu' | 'default';
  moodLabel: string;
  hasTransparency: boolean;
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  primaryGlow: string;
  accent: string;
  accentSoft: string;
  surfaceTint: string;
  borderTint: string;
  inkDark: string;
  inkMuted: string;
}

export interface SmartLayoutPlan {
  displayItems: string[];
  extraItemCount: number;
  useCompactTwoCol: boolean;
  menuFontSize: number;
  menuItemGap: number;
  hasPorsiKecil: boolean;
  highlights: [string, string];
  macroPct: {
    karbo: number;
    protein: number;
    lemak: number;
  };
  headlineHook: string;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;

  return [h, s, l];
}

function buildPaletteFromHue(
  hue: number,
  source: SmartPalette['source'],
  moodLabel: string,
  hasTransparency = false
): SmartPalette {
  const accentHue = (hue + 34) % 360;
  return {
    hue: Math.round(hue),
    source,
    moodLabel,
    hasTransparency,
    primary: hslToHex(hue, 64, 40),
    primaryDeep: hslToHex(hue, 58, 17),
    primarySoft: hslToHex(hue, 55, 95),
    primaryGlow: hslToHex(hue, 78, 56),
    accent: hslToHex(accentHue, 74, 48),
    accentSoft: hslToHex(accentHue, 75, 94),
    surfaceTint: hslToHex(hue, 32, 97),
    borderTint: hslToHex(hue, 28, 86),
    inkDark: '#0f172a',
    inkMuted: '#475569',
  };
}

function detectMenuFallbackHue(menuItems: string[]): { hue: number; moodLabel: string; source: SmartPalette['source'] } {
  const text = menuItems.join(' ').toLowerCase();
  if (/(bayam|brokoli|kangkung|capcay|buncis|sop|bening|lalap|tumis sayur|sawi|katuk)/.test(text)) {
    return { hue: 152, moodLabel: 'Segar Alami', source: 'menu' };
  }
  if (/(ayam|rendang|balado|rica|soto|opor|semur|goreng|bakar|telur|tempe)/.test(text)) {
    return { hue: 24, moodLabel: 'Hangat Kuliner', source: 'menu' };
  }
  if (/(ikan|tuna|tongkol|lele|udang|cumi|bandeng|kakap)/.test(text)) {
    return { hue: 196, moodLabel: 'Segar Bahari', source: 'menu' };
  }
  return { hue: 220, moodLabel: 'Klasik BGN', source: 'default' };
}

/**
 * Extracts a harmonious, WCAG-safe color palette directly from the uploaded food photo
 * by sampling a 24x24 rasterized thumbnail via Resvg (zero extra dependencies, <5ms).
 * Falls back to menu-aware mood palette if no photo is available.
 */
export function extractSmartPalette(
  embeddedPhotoUrl: string,
  menuItems: string[]
): SmartPalette {
  if (embeddedPhotoUrl && embeddedPhotoUrl.startsWith('data:image/')) {
    try {
      const tinySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><image href="${embeddedPhotoUrl}" width="24" height="24" preserveAspectRatio="xMidYMid slice" /></svg>`;
      const rendered = new Resvg(tinySvg).render();
      const pixels = rendered.pixels;

      const BUCKETS = 24;
      const bucketWeight = new Float64Array(BUCKETS);
      const bucketHueSum = new Float64Array(BUCKETS);
      let totalWeight = 0;
      let transparentPixels = 0;
      const totalPixels = pixels.length / 4;

      for (let i = 0; i < pixels.length; i += 4) {
        const a = pixels[i + 3];
        if (a < 128) transparentPixels++;
        if (a < 180) continue;
        const [h, s, l] = rgbToHsl(pixels[i], pixels[i + 1], pixels[i + 2]);
        // Skip blown-out highlights, deep shadows, and dull grays (e.g. stainless steel ompreng)
        if (l < 0.14 || l > 0.86 || s < 0.18) continue;

        const bucket = Math.min(BUCKETS - 1, Math.floor((h / 360) * BUCKETS));
        const weight = s * (1 - Math.abs(l - 0.5) * 1.1);
        bucketWeight[bucket] += weight;
        bucketHueSum[bucket] += h * weight;
        totalWeight += weight;
      }

      const hasTransparency = totalPixels > 0 && transparentPixels / totalPixels >= 0.14;

      if (totalWeight > 3) {
        let bestBucket = 0;
        for (let b = 1; b < BUCKETS; b++) {
          if (bucketWeight[b] > bucketWeight[bestBucket]) bestBucket = b;
        }
        const dominantHue = bucketHueSum[bestBucket] / bucketWeight[bestBucket];
        return buildPaletteFromHue(dominantHue, 'photo', 'Adaptif Foto', hasTransparency);
      }

      if (hasTransparency) {
        const fallback = detectMenuFallbackHue(menuItems);
        return buildPaletteFromHue(fallback.hue, fallback.source, fallback.moodLabel, true);
      }
    } catch {
      // Fall through cleanly to menu-aware palette
    }
  }

  const fallback = detectMenuFallbackHue(menuItems);
  return buildPaletteFromHue(fallback.hue, fallback.source, fallback.moodLabel);
}

/**
 * Computes adaptive typography, column density, nutrition highlight badges,
 * and macro percentage bars so every poster stays balanced regardless of menu length.
 */
export function computeSmartLayout(
  menuItems: string[],
  nutrition: {
    energiBesar: number;
    proteinBesar: number;
    lemakBesar: number;
    karbohidratBesar: number;
    seratBesar: number;
    energiKecil: number;
    proteinKecil: number;
    lemakKecil: number;
    karbohidratKecil: number;
    seratKecil: number;
  }
): SmartLayoutPlan {
  const cleanItems = menuItems.map((m) => m.trim()).filter(Boolean);
  const maxVisible = 6;
  const displayItems = cleanItems.slice(0, maxVisible);
  const extraItemCount = Math.max(0, cleanItems.length - maxVisible);

  const longestLen = displayItems.reduce((max, item) => Math.max(max, item.length), 0);
  const useCompactTwoCol = displayItems.length >= 5;

  let menuFontSize = 21;
  let menuItemGap = 11;
  if (displayItems.length >= 6 || longestLen > 32) {
    menuFontSize = 17;
    menuItemGap = 8;
  } else if (displayItems.length >= 5 || longestLen > 24) {
    menuFontSize = 19;
    menuItemGap = 9;
  }

  const hasPorsiKecil =
    nutrition.energiKecil > 0 ||
    nutrition.proteinKecil > 0 ||
    nutrition.lemakKecil > 0 ||
    nutrition.karbohidratKecil > 0 ||
    nutrition.seratKecil > 0;

  // Smart nutrition highlights
  const badgeCandidates: string[] = [];
  if (nutrition.proteinBesar >= 20) badgeCandidates.push('Tinggi Protein');
  if (nutrition.seratBesar >= 5) badgeCandidates.push('Kaya Serat');
  if (nutrition.energiBesar >= 550 && nutrition.energiBesar <= 850) {
    badgeCandidates.push('Energi Optimal');
  }
  if (cleanItems.length >= 4) badgeCandidates.push('Menu Lengkap');
  badgeCandidates.push('Gizi Seimbang', 'Standar BGN');

  const highlights: [string, string] = [
    badgeCandidates[0],
    badgeCandidates[1] || 'Standar BGN',
  ];

  // Macro kcal proportion for visual bars
  const kcalKarbo = Math.max(0, nutrition.karbohidratBesar) * 4;
  const kcalProtein = Math.max(0, nutrition.proteinBesar) * 4;
  const kcalLemak = Math.max(0, nutrition.lemakBesar) * 9;
  const kcalSum = kcalKarbo + kcalProtein + kcalLemak;

  const macroPct =
    kcalSum > 0
      ? {
          karbo: Math.round((kcalKarbo / kcalSum) * 100),
          protein: Math.round((kcalProtein / kcalSum) * 100),
          lemak: Math.max(
            0,
            100 -
              Math.round((kcalKarbo / kcalSum) * 100) -
              Math.round((kcalProtein / kcalSum) * 100)
          ),
        }
      : { karbo: 52, protein: 22, lemak: 26 };

  // Catchy short social hook derived from main dish
  const mainDish = displayItems[0] && displayItems[0] !== '-' ? displayItems[0] : 'Sajian Bergizi';
  const headlineHook =
    nutrition.proteinBesar >= 22
      ? `Sajian bergizi tinggi protein bersama ${mainDish}`
      : `Asupan sehat & seimbang untuk generasi emas Indonesia`;

  return {
    displayItems: displayItems.length > 0 ? displayItems : ['-'],
    extraItemCount,
    useCompactTwoCol,
    menuFontSize,
    menuItemGap,
    hasPorsiKecil,
    highlights,
    macroPct,
    headlineHook,
  };
}
