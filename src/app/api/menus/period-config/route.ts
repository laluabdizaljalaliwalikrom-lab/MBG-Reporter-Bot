import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export interface PeriodMenuConfig {
  period_id: string;
  calories_kecil: number;
  protein_kecil: number;
  fat_kecil: number;
  carbohydrates_kecil: number;
  fiber_kecil: number;
  calories_besar: number;
  protein_besar: number;
  fat_besar: number;
  carbohydrates_besar: number;
  fiber_besar: number;
  price_portion_kecil: number;
  price_portion_besar: number;
  total_budget: number;
}

const DEFAULT_CONFIG: Omit<PeriodMenuConfig, "period_id"> = {
  calories_kecil: 450,
  protein_kecil: 14,
  fat_kecil: 15,
  carbohydrates_kecil: 62,
  fiber_kecil: 5,
  calories_besar: 600,
  protein_besar: 20,
  fat_besar: 20,
  carbohydrates_besar: 85,
  fiber_besar: 7,
  price_portion_kecil: 8000,
  price_portion_besar: 10000,
  total_budget: 0,
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const periodId = searchParams.get("period_id") || "default";
    const key = `menu_period_config_${periodId}`;

    const { data, error } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();

    if (error) throw error;

    let parsed: Partial<PeriodMenuConfig> = {};
    if (data?.value) {
      try {
        parsed = JSON.parse(data.value);
      } catch {
        parsed = {};
      }
    }

    return NextResponse.json({
      status: "success",
      data: {
        period_id: periodId,
        ...DEFAULT_CONFIG,
        ...parsed,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memuat konfigurasi menu periode.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const periodId = String(body.period_id || "default");
    const key = `menu_period_config_${periodId}`;

    const config: PeriodMenuConfig = {
      period_id: periodId,
      calories_kecil: Number(body.calories_kecil ?? DEFAULT_CONFIG.calories_kecil) || 0,
      protein_kecil: Number(body.protein_kecil ?? DEFAULT_CONFIG.protein_kecil) || 0,
      fat_kecil: Number(body.fat_kecil ?? DEFAULT_CONFIG.fat_kecil) || 0,
      carbohydrates_kecil: Number(body.carbohydrates_kecil ?? DEFAULT_CONFIG.carbohydrates_kecil) || 0,
      fiber_kecil: Number(body.fiber_kecil ?? DEFAULT_CONFIG.fiber_kecil) || 0,
      calories_besar: Number(body.calories_besar ?? DEFAULT_CONFIG.calories_besar) || 0,
      protein_besar: Number(body.protein_besar ?? DEFAULT_CONFIG.protein_besar) || 0,
      fat_besar: Number(body.fat_besar ?? DEFAULT_CONFIG.fat_besar) || 0,
      carbohydrates_besar: Number(body.carbohydrates_besar ?? DEFAULT_CONFIG.carbohydrates_besar) || 0,
      fiber_besar: Number(body.fiber_besar ?? DEFAULT_CONFIG.fiber_besar) || 0,
      price_portion_kecil: Number(body.price_portion_kecil ?? DEFAULT_CONFIG.price_portion_kecil) || 8000,
      price_portion_besar: Number(body.price_portion_besar ?? DEFAULT_CONFIG.price_portion_besar) || 10000,
      total_budget: Number(body.total_budget ?? 0) || 0,
    };

    const { error } = await supabase
      .from("system_settings")
      .upsert({ key, value: JSON.stringify(config) }, { onConflict: "key" });

    if (error) throw error;

    return NextResponse.json({ status: "success", data: config });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menyimpan konfigurasi menu periode.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
