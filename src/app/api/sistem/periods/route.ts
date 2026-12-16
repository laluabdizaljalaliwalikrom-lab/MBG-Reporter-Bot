import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sppgId = searchParams.get("sppg_id");

    let query = supabase.from("mbg_periods").select("*").order("start_date", { ascending: false });
    if (sppgId) query = query.eq("sppg_id", sppgId);

    const { data, error } = await query;
    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat periode operasional.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, name, start_date, end_date, status = "active", health_fund = 0 } = body;

    if (!name || !start_date || !end_date) {
      return NextResponse.json(
        { status: "error", message: "Nama periode, tanggal mulai, dan tanggal selesai wajib diisi." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("mbg_periods")
      .insert({
        sppg_id: sppg_id || null,
        name: String(name).trim(),
        start_date,
        end_date,
        status,
        health_fund: Number(health_fund) || 0,
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal membuat periode.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, sppg_id = null, name, start_date, end_date, status = "active", health_fund = 0 } = body;

    if (!id) return NextResponse.json({ status: "error", message: "ID periode wajib diisi." }, { status: 400 });

    const { data, error } = await supabase
      .from("mbg_periods")
      .update({
        sppg_id: sppg_id || null,
        name: String(name).trim(),
        start_date,
        end_date,
        status,
        health_fund: Number(health_fund) || 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui periode.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });

    const { error } = await supabase.from("mbg_periods").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success", message: "Periode dihapus." });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus periode.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
