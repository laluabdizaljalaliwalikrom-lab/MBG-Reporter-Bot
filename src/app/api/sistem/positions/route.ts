import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_positions")
      .select("*")
      .order("nama_jabatan", { ascending: true });

    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat jabatan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, nama_jabatan, tarif_harian = 0, kategori = "Relawan" } = body;
    if (!nama_jabatan) {
      return NextResponse.json({ status: "error", message: "Nama jabatan wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_positions")
      .insert({
        sppg_id: sppg_id || null,
        nama_jabatan: String(nama_jabatan).trim(),
        tarif_harian: Number(tarif_harian) || 0,
        kategori: String(kategori || "Relawan").trim(),
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menambah jabatan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, sppg_id = null, nama_jabatan, tarif_harian = 0, kategori = "Relawan" } = body;
    if (!id || !nama_jabatan) {
      return NextResponse.json({ status: "error", message: "ID dan nama jabatan wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_positions")
      .update({
        sppg_id: sppg_id || null,
        nama_jabatan: String(nama_jabatan).trim(),
        tarif_harian: Number(tarif_harian) || 0,
        kategori: String(kategori || "Relawan").trim(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui jabatan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_positions").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success", message: "Jabatan dihapus." });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus jabatan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
