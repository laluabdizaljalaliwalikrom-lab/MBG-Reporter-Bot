import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_organoleptik")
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
    const msg = error instanceof Error ? error.message : "Gagal memuat uji organoleptik.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, tanggal, nama_menu, warna = "Baik", aroma = "Normal", rasa = "Enak / Sesuai", tekstur = "Sesuai", kelayakan = "Layak", penguji = "", catatan = "" } = body;
    if (!nama_menu) return NextResponse.json({ status: "error", message: "Nama menu wajib diisi." }, { status: 400 });

    const { data, error } = await supabase
      .from("mbg_organoleptik")
      .insert({ sppg_id: sppg_id || null, tanggal, nama_menu, warna, aroma, rasa, tekstur, kelayakan, penguji, catatan })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan uji organoleptik.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_organoleptik").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success" });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus data.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
