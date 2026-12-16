import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sppgId = searchParams.get("sppg_id");

    let query = supabase
      .from("mbg_menu_holidays")
      .select("*")
      .order("tanggal", { ascending: true });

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
    const msg = error instanceof Error ? error.message : "Gagal memuat hari libur menu.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, period_id = null, tanggal, keterangan = "Hari Libur Operasional" } = body;

    if (!tanggal) {
      return NextResponse.json({ status: "error", message: "Tanggal wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_menu_holidays")
      .insert({
        sppg_id: sppg_id || null,
        period_id: period_id || null,
        tanggal,
        keterangan: String(keterangan || "Hari Libur Operasional").trim(),
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menandai hari libur.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    }
    const { error } = await supabase.from("mbg_menu_holidays").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success", message: "Hari libur dibatalkan." });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal membatalkan hari libur.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
