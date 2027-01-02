import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export interface DailyCounts {
  porsi_kecil: number;
  porsi_besar: number;
  guru: number;
  balita: number;
  bumil: number;
  busui: number;
  lainnya: number;
}

export interface KpmDailyOverride {
  is_active?: boolean;
  note?: string;
  porsi_kecil?: number;
  porsi_besar?: number;
  guru?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
  lainnya?: number;
}

type DailyOverrideMap = Record<string, KpmDailyOverride>;
type BaselineHistoryEntry = { effective_date: string; counts: DailyCounts };
type BaselineHistoryMap = Record<string, BaselineHistoryEntry[]>;

interface MasterUnitRow {
  id: string;
  porsi_kecil?: number | null;
  porsi_besar?: number | null;
  guru?: number | null;
  balita?: number | null;
  bumil?: number | null;
  busui?: number | null;
  lainnya?: number | null;
  is_active?: boolean | null;
}

const DAILY_PREFIX = "kpm_daily_state_";
const HISTORY_KEY = "kpm_baseline_history";

function toCounts(row: Partial<DailyCounts> | MasterUnitRow): DailyCounts {
  return {
    porsi_kecil: Number(row.porsi_kecil || 0),
    porsi_besar: Number(row.porsi_besar || 0),
    guru: Number(row.guru || 0),
    balita: Number(row.balita || 0),
    bumil: Number(row.bumil || 0),
    busui: Number(row.busui || 0),
    lainnya: Number(row.lainnya || 0),
  };
}

async function loadBaselineHistory(): Promise<BaselineHistoryMap> {
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", HISTORY_KEY)
    .maybeSingle();
  if (!data?.value) return {};
  try {
    return JSON.parse(String(data.value)) as BaselineHistoryMap;
  } catch {
    return {};
  }
}

async function saveBaselineHistory(map: BaselineHistoryMap): Promise<void> {
  const { error } = await supabase
    .from("system_settings")
    .upsert({ key: HISTORY_KEY, value: JSON.stringify(map) }, { onConflict: "key" });
  if (error) throw error;
}

async function loadDailyOverrides(date: string): Promise<DailyOverrideMap> {
  if (!date) return {};
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", `${DAILY_PREFIX}${date}`)
    .maybeSingle();
  if (!data?.value) return {};
  try {
    return JSON.parse(String(data.value)) as DailyOverrideMap;
  } catch {
    return {};
  }
}

async function saveDailyOverrides(date: string, map: DailyOverrideMap): Promise<void> {
  const cleaned: DailyOverrideMap = {};
  for (const [k, v] of Object.entries(map)) {
    if (v && Object.keys(v).length > 0) cleaned[k] = v;
  }
  const { error } = await supabase
    .from("system_settings")
    .upsert({ key: `${DAILY_PREFIX}${date}`, value: JSON.stringify(cleaned) }, { onConflict: "key" });
  if (error) throw error;
}

async function loadDailyOverridesRange(
  startDate: string,
  endDate: string
): Promise<Record<string, DailyOverrideMap>> {
  const { data } = await supabase
    .from("system_settings")
    .select("key, value")
    .gte("key", `${DAILY_PREFIX}${startDate}`)
    .lte("key", `${DAILY_PREFIX}${endDate}`);

  const out: Record<string, DailyOverrideMap> = {};
  for (const row of data || []) {
    const key = String(row.key || "");
    const dateStr = key.replace(DAILY_PREFIX, "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
    try {
      const parsed = JSON.parse(String(row.value || "{}")) as DailyOverrideMap;
      if (parsed && Object.keys(parsed).length > 0) {
        out[dateStr] = parsed;
      }
    } catch {
      // ignore malformed
    }
  }
  return out;
}

function resolveBaselineForDate(
  unit: MasterUnitRow,
  date: string,
  historyMap: BaselineHistoryMap
): DailyCounts {
  const entries = historyMap[unit.id];
  if (!entries || entries.length === 0) {
    return toCounts(unit);
  }
  // Find latest entry with effective_date <= date
  let matched: BaselineHistoryEntry | null = null;
  for (const e of entries) {
    if (e.effective_date <= date) {
      if (!matched || e.effective_date >= matched.effective_date) {
        matched = e;
      }
    }
  }
  return matched ? toCounts(matched.counts) : toCounts(unit);
}

function resolveEffectiveMapForDate(
  units: MasterUnitRow[],
  date: string,
  historyMap: BaselineHistoryMap,
  dayOverrides: DailyOverrideMap
): Record<string, DailyCounts & { is_active: boolean; note: string; is_overridden: boolean }> {
  const out: Record<string, DailyCounts & { is_active: boolean; note: string; is_overridden: boolean }> = {};
  for (const u of units) {
    const base = resolveBaselineForDate(u, date, historyMap);
    const ov = dayOverrides[u.id];
    const hasCountOv =
      ov !== undefined &&
      (ov.porsi_kecil !== undefined ||
        ov.porsi_besar !== undefined ||
        ov.guru !== undefined ||
        ov.balita !== undefined ||
        ov.bumil !== undefined ||
        ov.busui !== undefined ||
        ov.lainnya !== undefined);
    const isActive = ov?.is_active !== undefined ? Boolean(ov.is_active) : true;
    const isOverridden = Boolean(ov && (ov.is_active === false || hasCountOv || ov.note));

    out[u.id] = {
      porsi_kecil: ov?.porsi_kecil !== undefined ? Number(ov.porsi_kecil) : base.porsi_kecil,
      porsi_besar: ov?.porsi_besar !== undefined ? Number(ov.porsi_besar) : base.porsi_besar,
      guru: ov?.guru !== undefined ? Number(ov.guru) : base.guru,
      balita: ov?.balita !== undefined ? Number(ov.balita) : base.balita,
      bumil: ov?.bumil !== undefined ? Number(ov.bumil) : base.bumil,
      busui: ov?.busui !== undefined ? Number(ov.busui) : base.busui,
      lainnya: ov?.lainnya !== undefined ? Number(ov.lainnya) : base.lainnya,
      is_active: isActive,
      note: ov?.note || "",
      is_overridden: isOverridden,
    };
  }
  return out;
}

function summarizeEffectiveMap(
  effectiveMap: Record<string, DailyCounts & { is_active: boolean }>
) {
  let kecil = 0;
  let besar = 0;
  let guru = 0;
  let balita = 0;
  let bumil = 0;
  let busui = 0;
  let lainnya = 0;
  let activeUnits = 0;
  let offUnits = 0;

  for (const row of Object.values(effectiveMap)) {
    if (!row.is_active) {
      offUnits += 1;
      continue;
    }
    activeUnits += 1;
    kecil += row.porsi_kecil;
    besar += row.porsi_besar;
    guru += row.guru;
    balita += row.balita;
    bumil += row.bumil;
    busui += row.busui;
    lainnya += row.lainnya;
  }

  return {
    porsi_kecil: kecil,
    porsi_besar: besar,
    guru,
    balita,
    bumil,
    busui,
    lainnya,
    // BPK Anggaran grouping: Kecil (Rp8.000) = Siswa Kecil + Balita; Besar (Rp10.000) = Siswa Besar + Guru + Bumil + Busui
    paket_kecil_bgn: kecil + balita,
    paket_besar_bgn: besar + guru + bumil + busui,
    total_aktif: kecil + besar + guru + balita + bumil + busui + lainnya,
    active_units: activeUnits,
    off_units: offUnits,
  };
}

function enumerateDates(startDate: string, endDate: string): string[] {
  const out: string[] = [];
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return out;
  const cur = new Date(s);
  while (cur <= e && out.length < 45) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    out.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = (searchParams.get("date") || "").slice(0, 10);
    const startDate = (searchParams.get("start_date") || "").slice(0, 10);
    const endDate = (searchParams.get("end_date") || "").slice(0, 10);

    const [{ data: unitsData, error: unitsErr }, historyMap] = await Promise.all([
      supabase
        .from("kelompok_penerima_manfaat")
        .select("id, porsi_kecil, porsi_besar, guru, balita, bumil, busui, lainnya"),
      loadBaselineHistory(),
    ]);

    if (unitsErr) throw unitsErr;
    const units = (unitsData || []) as MasterUnitRow[];

    // Range mode (for BPK daily budget matrix & period weekday indicators)
    if (startDate && endDate) {
      const overridesByDate = await loadDailyOverridesRange(startDate, endDate);
      const dates = enumerateDates(startDate, endDate);
      const byDate: Record<string, ReturnType<typeof summarizeEffectiveMap>> = {};
      const adjustedDates: string[] = [];

      for (const d of dates) {
        const dayOv = overridesByDate[d] || {};
        if (Object.keys(dayOv).length > 0) adjustedDates.push(d);
        const eff = resolveEffectiveMapForDate(units, d, historyMap, dayOv);
        byDate[d] = summarizeEffectiveMap(eff);
      }

      return NextResponse.json({
        status: "success",
        data: {
          byDate,
          adjustedDates,
        },
      });
    }

    // Single date mode
    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : new Date().toISOString().slice(0, 10);

    const dayOverrides = await loadDailyOverrides(targetDate);
    const effective = resolveEffectiveMapForDate(units, targetDate, historyMap, dayOverrides);
    const summary = summarizeEffectiveMap(effective);

    return NextResponse.json({
      status: "success",
      date: targetDate,
      data: effective,
      overrides: dayOverrides,
      summary,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat data harian penerima manfaat.";
    console.error("GET /api/kelompok-penerima-manfaat/daily-state error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "toggle");
    const date = String(body.date || "").slice(0, 10);

    // Optional Hybrid Helper: calculate active counts from penerima_manfaat table for a unit on a date
    if (action === "calc_from_individuals") {
      const kelompokId = String(body.kelompok_id || "");
      const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? date
        : new Date().toISOString().slice(0, 10);
      if (!kelompokId) {
        return NextResponse.json({ status: "error", message: "ID kelompok wajib diisi." }, { status: 400 });
      }
      const { data: members, error } = await supabase
        .from("penerima_manfaat")
        .select("kategori, sub_kategori, status, tanggal_mulai, tanggal_berhenti")
        .eq("kelompok_id", kelompokId);

      if (error) throw error;

      const counts: DailyCounts = {
        porsi_kecil: 0,
        porsi_besar: 0,
        guru: 0,
        balita: 0,
        bumil: 0,
        busui: 0,
        lainnya: 0,
      };
      let totalMatched = 0;

      for (const m of members || []) {
        if (m.status && m.status !== "Aktif") continue;
        const mulai = m.tanggal_mulai ? String(m.tanggal_mulai).slice(0, 10) : "";
        const berhenti = m.tanggal_berhenti ? String(m.tanggal_berhenti).slice(0, 10) : "";
        if (mulai && mulai > targetDate) continue;
        if (berhenti && berhenti < targetDate) continue;

        totalMatched += 1;
        const kat = `${m.kategori || ""} ${m.sub_kategori || ""}`.toLowerCase();
        if (/balita/.test(kat)) counts.balita += 1;
        else if (/bumil|hamil/.test(kat)) counts.bumil += 1;
        else if (/busui|menyusui/.test(kat)) counts.busui += 1;
        else if (/guru|tendik|pendidik/.test(kat)) counts.guru += 1;
        else if (/paud|tk|ra|kelas\s*[1-3]\b|kecil/.test(kat)) counts.porsi_kecil += 1;
        else if (/sd|mi|smp|mts|sma|smk|ma|pesantren|besar/.test(kat)) counts.porsi_besar += 1;
        else counts.lainnya += 1;
      }

      return NextResponse.json({
        status: "success",
        data: counts,
        total_individuals: totalMatched,
      });
    }

    if (action === "copy_from_date") {
      const sourceDate = String(body.source_date || "").slice(0, 10);
      const targetDate = String(body.target_date || date).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(sourceDate) || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return NextResponse.json({ status: "error", message: "Tanggal sumber dan tujuan wajib valid." }, { status: 400 });
      }
      const sourceOv = await loadDailyOverrides(sourceDate);
      await saveDailyOverrides(targetDate, sourceOv);
      return NextResponse.json({
        status: "success",
        message: `Kondisi tanggal ${sourceDate} berhasil disalin ke ${targetDate}.`,
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ status: "error", message: "Format tanggal wajib YYYY-MM-DD." }, { status: 400 });
    }

    if (action === "reset_date") {
      await saveDailyOverrides(date, {});
      return NextResponse.json({
        status: "success",
        message: `Penyesuaian khusus tanggal ${date} telah direset ke standar.`,
      });
    }

    const curMap = await loadDailyOverrides(date);

    if (action === "bulk_toggle") {
      const isActive = Boolean(body.is_active);
      const note = body.note !== undefined ? String(body.note || "") : undefined;
      const ids = Array.isArray(body.kelompok_ids) ? (body.kelompok_ids as string[]) : [];
      for (const id of ids) {
        const nextRow: KpmDailyOverride = { ...(curMap[id] || {}), is_active: isActive };
        if (note !== undefined) nextRow.note = note;
        if (isActive && !nextRow.note && Object.keys(nextRow).every((k) => k === "is_active" || k === "note")) {
          delete curMap[id];
        } else {
          curMap[id] = nextRow;
        }
      }
      await saveDailyOverrides(date, curMap);
      return NextResponse.json({ status: "success" });
    }

    const kelompokId = String(body.kelompok_id || "");
    if (!kelompokId) {
      return NextResponse.json({ status: "error", message: "ID kelompok wajib diisi." }, { status: 400 });
    }

    if (action === "adjust_counts") {
      const scope = String(body.scope || "this_date"); // "this_date" | "from_this_date"
      const nextCounts: DailyCounts = {
        porsi_kecil: Math.max(0, Number(body.porsi_kecil) || 0),
        porsi_besar: Math.max(0, Number(body.porsi_besar) || 0),
        guru: Math.max(0, Number(body.guru) || 0),
        balita: Math.max(0, Number(body.balita) || 0),
        bumil: Math.max(0, Number(body.bumil) || 0),
        busui: Math.max(0, Number(body.busui) || 0),
        lainnya: Math.max(0, Number(body.lainnya) || 0),
      };
      const note = body.note !== undefined ? String(body.note || "") : undefined;

      if (scope === "from_this_date") {
        // Preserve previous baseline for all dates < date, then record new effective baseline from date onwards
        const [{ data: masterRow }, historyMap] = await Promise.all([
          supabase
            .from("kelompok_penerima_manfaat")
            .select("id, porsi_kecil, porsi_besar, guru, balita, bumil, busui, lainnya")
            .eq("id", kelompokId)
            .maybeSingle(),
          loadBaselineHistory(),
        ]);

        const entries = [...(historyMap[kelompokId] || [])];
        if (entries.length === 0 && masterRow) {
          entries.push({
            effective_date: "1970-01-01",
            counts: toCounts(masterRow as MasterUnitRow),
          });
        }
        const filtered = entries.filter((e) => e.effective_date !== date);
        filtered.push({ effective_date: date, counts: nextCounts });
        filtered.sort((a, b) => a.effective_date.localeCompare(b.effective_date));
        historyMap[kelompokId] = filtered;
        await saveBaselineHistory(historyMap);

        // Keep master table in sync with the latest baseline entry
        const latestEntry = filtered[filtered.length - 1];
        if (latestEntry) {
          await supabase
            .from("kelompok_penerima_manfaat")
            .update({
              porsi_kecil: latestEntry.counts.porsi_kecil,
              porsi_besar: latestEntry.counts.porsi_besar,
              guru: latestEntry.counts.guru,
              balita: latestEntry.counts.balita,
              bumil: latestEntry.counts.bumil,
              busui: latestEntry.counts.busui,
              lainnya: latestEntry.counts.lainnya,
            })
            .eq("id", kelompokId);
        }

        // Clear any temporary count override on `date` so it cleanly uses the new baseline, keeping is_active/note if any
        const prevOv = curMap[kelompokId];
        if (prevOv) {
          const nextOv: KpmDailyOverride = {};
          if (prevOv.is_active !== undefined) nextOv.is_active = prevOv.is_active;
          if (note !== undefined ? note : prevOv.note) nextOv.note = note ?? prevOv.note;
          if (Object.keys(nextOv).length > 0) curMap[kelompokId] = nextOv;
          else delete curMap[kelompokId];
          await saveDailyOverrides(date, curMap);
        } else if (note) {
          curMap[kelompokId] = { note };
          await saveDailyOverrides(date, curMap);
        }

        return NextResponse.json({
          status: "success",
          message: `Perubahan porsi disimpan dan berlaku mulai ${date} ke depan.`,
        });
      }

      // scope === "this_date" (temporary adjustment for this exact date only)
      curMap[kelompokId] = {
        ...(curMap[kelompokId] || {}),
        ...nextCounts,
        ...(note !== undefined ? { note } : {}),
      };
      await saveDailyOverrides(date, curMap);
      return NextResponse.json({
        status: "success",
        message: `Penyesuaian porsi khusus tanggal ${date} berhasil disimpan.`,
      });
    }

    // Default action: toggle ON / OFF for this specific date
    const existing = curMap[kelompokId] || {};
    const nextOverride: KpmDailyOverride = { ...existing };
    if (body.is_active !== undefined) nextOverride.is_active = Boolean(body.is_active);
    if (body.note !== undefined) nextOverride.note = String(body.note || "");

    const onlyDefaultActive =
      nextOverride.is_active === true &&
      !nextOverride.note &&
      nextOverride.porsi_kecil === undefined &&
      nextOverride.porsi_besar === undefined &&
      nextOverride.guru === undefined &&
      nextOverride.balita === undefined &&
      nextOverride.bumil === undefined &&
      nextOverride.busui === undefined &&
      nextOverride.lainnya === undefined;

    if (onlyDefaultActive) {
      delete curMap[kelompokId];
    } else {
      curMap[kelompokId] = nextOverride;
    }

    await saveDailyOverrides(date, curMap);
    return NextResponse.json({ status: "success" });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan perubahan harian penerima manfaat.";
    console.error("POST /api/kelompok-penerima-manfaat/daily-state error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
