import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_lpbp")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat LPBP.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, po_id = null, tanggal, nomor_lpbp, supplier = "", items = [], total_nilai = 0, status = "Diterima", penerima = "", catatan = "" } = body;
    if (!nomor_lpbp) return NextResponse.json({ status: "error", message: "Nomor LPBP wajib diisi." }, { status: 400 });

    const { data, error } = await supabase
      .from("mbg_lpbp")
      .insert({ sppg_id: sppg_id || null, po_id: po_id || null, tanggal, nomor_lpbp, supplier, items, total_nilai: Number(total_nilai) || 0, status, penerima, catatan })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan LPBP.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_lpbp").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success" });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus LPBP.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
