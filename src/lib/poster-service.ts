import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { supabase } from './supabase';
import { computeSmartLayout, extractSmartPalette } from './poster-intelligence';
import {
  buildBoldSocialPop,
  buildEditorialMagazine,
  buildFreshBento,
  buildLuxuryNavy,
  buildMinimalistStudio,
  buildWarmCulinary,
  type PosterTemplateParams,
} from './poster-templates';

function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

interface ExtractedNutritionalInfo {
  Energi?: number | null;
  energi?: number | null;
  Protein?: number | null;
  protein?: number | null;
  Lemak?: number | null;
  lemak?: number | null;
  Karbohidrat?: number | null;
  karbohidrat?: number | null;
  Serat?: number | null;
  serat?: number | null;
}

interface ExtractedMBGReport {
  'Porsi Besar'?: ExtractedNutritionalInfo | number | null;
  porsi_besar?: ExtractedNutritionalInfo | number | null;
  'Porsi Kecil'?: ExtractedNutritionalInfo | number | null;
  porsi_kecil?: ExtractedNutritionalInfo | number | null;
  sppg_name?: string;
  sppg_address?: string;
}

export interface PosterRenderInput {
  tanggal: string;
  menu?: string | null;
  porsi_besar?: number | null;
  porsi_kecil?: number | null;
  energi?: number | null;
  protein?: number | null;
  lemak?: number | null;
  karbohidrat?: number | null;
  serat?: number | null;
  photo_url?: string | null;
  photo_base64?: string | null;
  whatsapp_from?: string | null;
  extracted_data?: Record<string, unknown> | null;
}

type SatoriFontWeight = 400 | 500 | 600 | 700 | 800;

interface CachedFont {
  name: string;
  data: ArrayBuffer;
  weight: SatoriFontWeight;
  style: 'normal';
}

let cachedFonts: CachedFont[] | null = null;
let cachedLogoBase64: string | null = null;

async function loadFontArrayBuffer(localFilename: string, cdnUrl: string): Promise<ArrayBuffer | null> {
  try {
    const fs = await import('fs');
    const path = await import('path');
    const fullPath = path.join(process.cwd(), 'public/fonts', localFilename);
    if (fs.existsSync(fullPath)) {
      const buffer = fs.readFileSync(fullPath);
      return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    }
  } catch {
    // Fallback to CDN
  }

  try {
    const res = await fetch(cdnUrl);
    if (res.ok) return await res.arrayBuffer();
  } catch {
    // Ignore optional font fetch failure
  }
  return null;
}

async function getPosterFonts(): Promise<CachedFont[]> {
  if (cachedFonts && cachedFonts.length > 0) return cachedFonts;

  const specs: Array<{ name: string; weight: SatoriFontWeight; file: string; cdn: string }> = [
    {
      name: 'Poppins',
      weight: 400,
      file: 'Poppins-Regular.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-Regular.ttf',
    },
    {
      name: 'Poppins',
      weight: 500,
      file: 'Poppins-Medium.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-Medium.ttf',
    },
    {
      name: 'Poppins',
      weight: 600,
      file: 'Poppins-SemiBold.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-SemiBold.ttf',
    },
    {
      name: 'Poppins',
      weight: 700,
      file: 'Poppins-Bold.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-Bold.ttf',
    },
    {
      name: 'Poppins',
      weight: 800,
      file: 'Poppins-ExtraBold.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-ExtraBold.ttf',
    },
    {
      name: 'DM Serif Display',
      weight: 400,
      file: 'DMSerifDisplay-Regular.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/dmserifdisplay/DMSerifDisplay-Regular.ttf',
    },
    {
      name: 'Bebas Neue',
      weight: 400,
      file: 'BebasNeue-Regular.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/bebasneue/BebasNeue-Regular.ttf',
    },
    {
      name: 'Lilita One',
      weight: 400,
      file: 'LilitaOne-Regular.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/lilitaone/LilitaOne-Regular.ttf',
    },
    {
      name: 'Pacifico',
      weight: 400,
      file: 'Pacifico-Regular.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/pacifico/Pacifico-Regular.ttf',
    },
    {
      name: 'Kalam',
      weight: 700,
      file: 'Kalam-Bold.ttf',
      cdn: 'https://raw.githubusercontent.com/google/fonts/main/ofl/kalam/Kalam-Bold.ttf',
    },
  ];

  const loaded = await Promise.all(
    specs.map(async (s) => {
      const data = await loadFontArrayBuffer(s.file, s.cdn);
      if (!data) return null;
      return { name: s.name, data, weight: s.weight, style: 'normal' as const };
    })
  );

  const valid = loaded.filter((f): f is CachedFont => f !== null);
  if (valid.length === 0) {
    throw new Error('Failed to load poster typography fonts');
  }

  cachedFonts = valid;
  return valid;
}

async function getLogoBase64(): Promise<string> {
  if (cachedLogoBase64 !== null) return cachedLogoBase64;
  try {
    const fs = await import('fs');
    const path = await import('path');
    const logoPath = path.join(process.cwd(), 'public/images/logo-bgn.png');
    if (fs.existsSync(logoPath)) {
      const buffer = fs.readFileSync(logoPath);
      cachedLogoBase64 = `data:image/png;base64,${buffer.toString('base64')}`;
      return cachedLogoBase64;
    }
  } catch (e) {
    console.error('Failed to load BGN logo locally:', e);
  }
  cachedLogoBase64 = '';
  return '';
}

function detectSupportedImageDataUrl(buffer: Buffer): string {
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isGif =
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38;
  if (!isPng && !isJpeg && !isGif) return '';
  const detectedMime = isPng ? 'image/png' : isJpeg ? 'image/jpeg' : 'image/gif';
  return `data:${detectedMime};base64,${buffer.toString('base64')}`;
}

async function renderPosterPngBuffer(
  report: PosterRenderInput,
  templateId: string = '1'
): Promise<Buffer> {
  // 1. Resolve photo (in-memory base64 first, otherwise fetch photo_url)
  let embeddedPhotoUrl = '';
  if (report.photo_base64) {
    try {
      const cleanBase64 = report.photo_base64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
      const buf = Buffer.from(cleanBase64, 'base64');
      embeddedPhotoUrl = detectSupportedImageDataUrl(buf);
    } catch (e) {
      console.error('Failed to parse inline base64 photo for poster:', e);
    }
  } else if (report.photo_url) {
    try {
      const imgResponse = await fetch(report.photo_url);
      if (imgResponse.ok) {
        const buffer = Buffer.from(await imgResponse.arrayBuffer());
        embeddedPhotoUrl = detectSupportedImageDataUrl(buffer);
      }
    } catch (e) {
      console.error('Failed to embed photo in poster generation:', e);
    }
  }

  // 2. Load logo & multi-weight fonts in parallel (cached in memory)
  const [logoBase64, fonts] = await Promise.all([getLogoBase64(), getPosterFonts()]);

  // 3. Extract menu & nutrition data
  const menuString = report.menu || '';
  const menuItems = menuString
    .split(/[,;\n+]+/)
    .map((item: string) => item.trim())
    .filter(Boolean);
  if (menuItems.length === 0) menuItems.push('-');

  const ext = (report.extracted_data || {}) as unknown as ExtractedMBGReport;
  const besarRaw = ext['Porsi Besar'] || ext.porsi_besar;
  const besar = besarRaw && typeof besarRaw === 'object' ? (besarRaw as ExtractedNutritionalInfo) : {};
  const kecilRaw = ext['Porsi Kecil'] || ext.porsi_kecil;
  const kecil = kecilRaw && typeof kecilRaw === 'object' ? (kecilRaw as ExtractedNutritionalInfo) : {};

  const porsiBesarCount = Number(report.porsi_besar || 0);
  const porsiKecilCount = Number(report.porsi_kecil || 0);
  const totalBeneficiaries = porsiBesarCount + porsiKecilCount;

  // 4. Fetch SPPG reference data (Instagram, TikTok, Kontak Pengaduan, Alamat)
  let sppgRefData: {
    nama_sppg?: string;
    alamat?: string;
    instagram?: string;
    tiktok?: string;
    kontak_pengaduan?: string;
    kepala_sppg?: string;
  } | null = null;
  const rawSppgName = ext.sppg_name || (report.whatsapp_from && report.whatsapp_from !== 'Dashboard' ? report.whatsapp_from : '');
  try {
    if (rawSppgName) {
      const { data: sppgDb } = await supabase
        .from('sppg_data')
        .select('nama_sppg, alamat, instagram, tiktok, kontak_pengaduan, kepala_sppg')
        .eq('nama_sppg', rawSppgName)
        .maybeSingle();
      if (sppgDb) sppgRefData = sppgDb;
    }
    if (!sppgRefData) {
      const { data: firstSppg } = await supabase
        .from('sppg_data')
        .select('nama_sppg, alamat, instagram, tiktok, kontak_pengaduan, kepala_sppg')
        .limit(1)
        .maybeSingle();
      if (firstSppg) sppgRefData = firstSppg;
    }
  } catch (err) {
    console.warn('Failed to query sppg_data for poster:', err);
  }

  const nutrition = {
    energiBesar: Number(besar.Energi ?? besar.energi ?? report.energi ?? 0),
    proteinBesar: Number(besar.Protein ?? besar.protein ?? report.protein ?? 0),
    lemakBesar: Number(besar.Lemak ?? besar.lemak ?? report.lemak ?? 0),
    karbohidratBesar: Number(besar.Karbohidrat ?? besar.karbohidrat ?? report.karbohidrat ?? 0),
    seratBesar: Number(besar.Serat ?? besar.serat ?? report.serat ?? 0),
    energiKecil: Number(kecil.Energi ?? kecil.energi ?? 0),
    proteinKecil: Number(kecil.Protein ?? kecil.protein ?? 0),
    lemakKecil: Number(kecil.Lemak ?? kecil.lemak ?? 0),
    karbohidratKecil: Number(kecil.Karbohidrat ?? kecil.karbohidrat ?? 0),
    seratKecil: Number(kecil.Serat ?? kecil.serat ?? 0),
  };

  // 5. Run Smart Intelligence Engine (Auto-Color from photo + Smart Layout & Highlights)
  const palette = extractSmartPalette(embeddedPhotoUrl, menuItems);
  const layout = computeSmartLayout(menuItems, nutrition);

  const templateParams: PosterTemplateParams = {
    logoBase64,
    embeddedPhotoUrl,
    isCutout: palette.hasTransparency,
    sppgName: ext.sppg_name || sppgRefData?.nama_sppg || 'SPPG Badan Gizi Nasional',
    sppgAddress: ext.sppg_address || sppgRefData?.alamat || 'Program Makan Bergizi Gratis',
    formattedDate: formatIndonesianDate(report.tanggal),
    menuItems,
    totalBeneficiaries,
    porsiBesarCount,
    porsiKecilCount,
    ...nutrition,
    instagram: sppgRefData?.instagram || '',
    tiktok: sppgRefData?.tiktok || '',
    kontakPengaduan: sppgRefData?.kontak_pengaduan || sppgRefData?.kepala_sppg || '',
    palette,
    layout,
  };

  const buildTemplateNode = (params: PosterTemplateParams) => {
    switch (String(templateId)) {
      case '2':
        return buildWarmCulinary(params);
      case '3':
        return buildLuxuryNavy(params);
      case '4':
        return buildFreshBento(params);
      case '5':
        return buildBoldSocialPop(params);
      case '6':
        return buildMinimalistStudio(params);
      case '1':
      default:
        return buildEditorialMagazine(params);
    }
  };

  // 6. Render JSX -> SVG (1080x1350 Instagram 4:5 Portrait)
  const satoriOptions = {
    width: 1080,
    height: 1350,
    fonts,
  };

  let svg: string;
  try {
    svg = await satori(buildTemplateNode(templateParams), satoriOptions);
  } catch (satoriErr) {
    if (!embeddedPhotoUrl) throw satoriErr;
    console.warn('Satori failed with embedded photo, retrying without photo:', satoriErr);
    svg = await satori(
      buildTemplateNode({ ...templateParams, embeddedPhotoUrl: '' }),
      satoriOptions
    );
  }

  // 7. Convert SVG -> crisp high-res PNG
  const resvg = new Resvg(svg, { background: 'rgba(255, 255, 255, 1)' });
  return Buffer.from(resvg.render().asPng());
}

/**
 * Stateless poster preview: renders PNG in memory without writing to DB or Storage.
 */
export async function generatePosterPreview(
  report: PosterRenderInput,
  templateId: string = '1'
): Promise<string> {
  const pngBuffer = await renderPosterPngBuffer(report, templateId);
  return `data:image/png;base64,${pngBuffer.toString('base64')}`;
}

/**
 * Persisted poster generator: renders PNG, uploads to Supabase Storage, updates report.
 */
export async function generatePoster(reportId: string, templateId: string = '1') {
  const { data: report, error: fetchError } = await supabase
    .from('mbg_reports')
    .select('*')
    .eq('id', reportId)
    .single();

  if (fetchError || !report) {
    throw new Error('Report not found');
  }

  const pngData = await renderPosterPngBuffer(report, templateId);

  const fileName = `poster-${reportId}-t${templateId}-${Date.now()}.png`;
  const { error: uploadError } = await supabase.storage
    .from('posters')
    .upload(fileName, pngData, {
      contentType: 'image/png',
      cacheControl: '31536000',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const {
    data: { publicUrl },
  } = supabase.storage.from('posters').getPublicUrl(fileName);

  await supabase
    .from('mbg_reports')
    .update({ poster_url: publicUrl })
    .eq('id', reportId);

  return publicUrl;
}
