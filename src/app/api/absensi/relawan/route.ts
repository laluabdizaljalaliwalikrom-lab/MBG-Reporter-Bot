import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tanggal = searchParams.get("tanggal");

    let query = supabase
      .from("mbg_attendance")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("nama_relawan", { ascending: true });

    if (tanggal) query = query.eq("tanggal", tanggal);

    const { data, error } = await query;
    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat absensi relawan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Support bulk array or single item
    const items = Array.isArray(body.items) ? body.items : [body];
    const rows = items
      .filter((x: { nama_relawan?: string }) => x && x.nama_relawan && String(x.nama_relawan).trim())
      .map((x: {
        sppg_id?: string | null;
        user_id?: string | null;
        nama_relawan: string;
        tanggal?: string;
        clock_in?: string;
        clock_out?: string;
        status?: string;
        catatan?: string;
      }) => ({
        sppg_id: x.sppg_id || null,
        user_id: x.user_id || null,
        nama_relawan: String(x.nama_relawan).trim(),
        tanggal: x.tanggal || new Date().toISOString().split("T")[0],
        clock_in: x.clock_in || "04:00",
        clock_out: x.clock_out || "",
        status: x.status || "Hadir",
        catatan: x.catatan || "",
      }));

    if (rows.length === 0) {
      return NextResponse.json({ status: "error", message: "Data relawan wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase.from("mbg_attendance").insert(rows).select();
    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan absensi.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_attendance").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success" });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus absensi.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
