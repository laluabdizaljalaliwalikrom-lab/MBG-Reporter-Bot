import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_food_samples")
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
    const msg = error instanceof Error ? error.message : "Gagal memuat sampel makanan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, tanggal, kode_sampel, nama_menu, jam_simpan = "", suhu_simpan = "4°C", petugas = "", status = "Disimpan", catatan = "" } = body;
    if (!kode_sampel || !nama_menu) {
      return NextResponse.json({ status: "error", message: "Kode sampel dan nama menu wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_food_samples")
      .insert({ sppg_id: sppg_id || null, tanggal, kode_sampel, nama_menu, jam_simpan, suhu_simpan, petugas, status, catatan })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan sampel makanan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status } = body;
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { data, error } = await supabase.from("mbg_food_samples").update({ status }).eq("id", id).select().single();
    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui status sampel.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_food_samples").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success" });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus sampel.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
