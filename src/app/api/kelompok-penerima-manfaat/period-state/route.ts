import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export interface KpmPeriodOverride {
  is_active?: boolean;
  libur_note?: string;
  porsi_kecil?: number;
  porsi_besar?: number;
  guru?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
  lainnya?: number;
}

type PeriodStateMap = Record<string, KpmPeriodOverride>;

async function loadPeriodMap(periodId: string): Promise<PeriodStateMap> {
  if (!periodId) return {};
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", `kpm_period_state_${periodId}`)
    .maybeSingle();

  if (!data?.value) return {};
  try {
    return JSON.parse(String(data.value)) as PeriodStateMap;
  } catch {
    return {};
  }
}

async function savePeriodMap(periodId: string, map: PeriodStateMap) {
  const { error } = await supabase
    .from("system_settings")
    .upsert({ key: `kpm_period_state_${periodId}`, value: JSON.stringify(map) }, { onConflict: "key" });
  if (error) throw error;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get("period_id") || "";
    if (!periodId) {
      return NextResponse.json({ status: "success", data: {} });
    }
    const map = await loadPeriodMap(periodId);
    return NextResponse.json({ status: "success", data: map });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memuat status periode penerima manfaat.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "toggle");

    if (action === "copy_from_period") {
      const sourcePeriodId = String(body.source_period_id || "");
      const targetPeriodId = String(body.target_period_id || "");
      if (!sourcePeriodId || !targetPeriodId) {
        return NextResponse.json({ status: "error", message: "Periode sumber dan tujuan wajib dipilih." }, { status: 400 });
      }
      const sourceMap = await loadPeriodMap(sourcePeriodId);
      await savePeriodMap(targetPeriodId, sourceMap);
      return NextResponse.json({ status: "success", data: sourceMap, message: "Data penerima manfaat periode berhasil disalin." });
    }

    const periodId = String(body.period_id || "");
    if (!periodId) {
      return NextResponse.json({ status: "error", message: "ID periode wajib disertakan." }, { status: 400 });
    }

    const curMap = await loadPeriodMap(periodId);

    if (action === "bulk_toggle") {
      const isActive = Boolean(body.is_active);
      const ids = Array.isArray(body.kelompok_ids) ? (body.kelompok_ids as string[]) : [];
      for (const id of ids) {
        curMap[id] = { ...(curMap[id] || {}), is_active: isActive };
      }
      await savePeriodMap(periodId, curMap);
      return NextResponse.json({ status: "success", data: curMap });
    }

    const kelompokId = String(body.kelompok_id || "");
    if (!kelompokId) {
      return NextResponse.json({ status: "error", message: "ID kelompok wajib disertakan." }, { status: 400 });
    }

    const existing = curMap[kelompokId] || {};
    const nextOverride: KpmPeriodOverride = { ...existing };

    if (body.is_active !== undefined) nextOverride.is_active = Boolean(body.is_active);
    if (body.libur_note !== undefined) nextOverride.libur_note = String(body.libur_note || "");
    if (body.porsi_kecil !== undefined) nextOverride.porsi_kecil = Number(body.porsi_kecil) || 0;
    if (body.porsi_besar !== undefined) nextOverride.porsi_besar = Number(body.porsi_besar) || 0;
    if (body.guru !== undefined) nextOverride.guru = Number(body.guru) || 0;
    if (body.balita !== undefined) nextOverride.balita = Number(body.balita) || 0;
    if (body.bumil !== undefined) nextOverride.bumil = Number(body.bumil) || 0;
    if (body.busui !== undefined) nextOverride.busui = Number(body.busui) || 0;
    if (body.lainnya !== undefined) nextOverride.lainnya = Number(body.lainnya) || 0;

    curMap[kelompokId] = nextOverride;
    await savePeriodMap(periodId, curMap);

    return NextResponse.json({ status: "success", data: curMap });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menyimpan status periode penerima manfaat.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
