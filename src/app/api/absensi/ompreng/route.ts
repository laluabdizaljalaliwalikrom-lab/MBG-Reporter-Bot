import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tanggal = searchParams.get("tanggal") || new Date().toISOString().split("T")[0];

    const { data, error } = await supabase
      .from("mbg_ompreng_deliveries")
      .select("*")
      .eq("tanggal", tanggal)
      .order("nama_unit", { ascending: true });

    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat tracking ompreng.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, tanggal = new Date().toISOString().split("T")[0], units = [] } = body;

    if (!Array.isArray(units) || units.length === 0) {
      return NextResponse.json({ status: "error", message: "Daftar unit penerima wajib diisi." }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from("mbg_ompreng_deliveries")
      .select("nama_unit")
      .eq("tanggal", tanggal);

    const existingSet = new Set((existing || []).map((r) => String(r.nama_unit).toLowerCase()));

    const toInsert = units
      .filter((u: { nama_unit?: string }) => u.nama_unit && !existingSet.has(u.nama_unit.toLowerCase()))
      .map((u: { kelompok_id?: string | null; nama_unit: string; jumlah_ompreng?: number }) => ({
        sppg_id,
        kelompok_id: u.kelompok_id || null,
        nama_unit: u.nama_unit,
        tanggal,
        jumlah_ompreng: Number(u.jumlah_ompreng) || 0,
        status: "Belum Dikirim",
      }));

    if (toInsert.length > 0) {
      const { error } = await supabase.from("mbg_ompreng_deliveries").insert(toInsert);
      if (error) throw error;
    }

    return NextResponse.json({
      status: "success",
      message: `${toInsert.length} unit pengiriman ompreng disiapkan untuk tanggal ${tanggal}.`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyiapkan pengiriman ompreng.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status, jam_kirim, driver, catatan } = body;
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });

    const { data, error } = await supabase
      .from("mbg_ompreng_deliveries")
      .update({
        status,
        jam_kirim: jam_kirim ?? new Date().toTimeString().slice(0, 5),
        driver: driver ?? "",
        catatan: catatan ?? "",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui status pengiriman.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
