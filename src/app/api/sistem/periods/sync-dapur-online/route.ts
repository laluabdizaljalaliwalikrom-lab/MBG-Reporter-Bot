import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface RawPeriod {
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  health_fund: number;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sppgId = body.sppg_id || null;

    const filePath = path.join(process.cwd(), "src", "data", "dapur_online_periods.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ status: "error", message: "Snapshot periode tidak ditemukan." }, { status: 404 });
    }

    const items = JSON.parse(fs.readFileSync(filePath, "utf8")) as RawPeriod[];
    const { data: existing } = await supabase.from("mbg_periods").select("id, name");
    const exSet = new Set((existing || []).map((r) => String(r.name).toLowerCase().trim()));

    let inserted = 0;
    for (const p of items) {
      if (!exSet.has(p.name.toLowerCase().trim())) {
        const { error } = await supabase.from("mbg_periods").insert({
          sppg_id: sppgId,
          name: p.name,
          start_date: p.start_date,
          end_date: p.end_date,
          status: p.status || "active",
          health_fund: Number(p.health_fund) || 0,
        });
        if (!error) inserted++;
      }
    }

    return NextResponse.json({
      status: "success",
      message: `${inserted} periode baru disinkronkan dari Dapur Online (total ${items.length} periode).`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyinkronkan periode.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
