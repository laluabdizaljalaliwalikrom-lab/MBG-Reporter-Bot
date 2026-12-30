import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sppg = searchParams.get("sppg")?.trim();

    let query = supabase
      .from("mbg_reports")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false });

    if (sppg) {
      query = query.ilike("extracted_data->>sppg_name", `%${sppg}%`);
    }

    const [{ data: reports, error }, { data: sppgRows }] = await Promise.all([
      query.limit(7),
      supabase
        .from("mbg_sppg")
        .select("nama_sppg, kontak_pengaduan, instagram, tiktok, address_district, address_city")
        .limit(1),
    ]);

    if (error) throw error;

    const sppgInfo = Array.isArray(sppgRows) && sppgRows.length > 0 ? sppgRows[0] : null;

    if (!reports || reports.length === 0) {
      const { data: fallbackReports } = await supabase
        .from("mbg_reports")
        .select("*")
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(7);

      if (!fallbackReports || fallbackReports.length === 0) {
        return NextResponse.json(
          { status: "empty", message: "Belum ada laporan menu yang dipublikasikan." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        status: "success",
        data: fallbackReports[0],
        history: fallbackReports,
        sppg: sppgInfo,
      });
    }

    return NextResponse.json({
      status: "success",
      data: reports[0],
      history: reports,
      sppg: sppgInfo,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal mengambil data menu.";
    console.error("GET /api/public/menu error:", error);
    return NextResponse.json(
      { status: "error", message },
      { status: 500 }
    );
  }
}
