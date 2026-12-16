import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sppg_id = null, tanggal = new Date().toISOString().split("T")[0], catatan = "" } = body;

    const { data: trxs } = await supabase
      .from("mbg_finance_transactions")
      .select("buku_pembantu, tipe, nominal")
      .eq("tanggal", tanggal)
      .eq("tipe", "KELUAR");

    let totalBahan = 0;
    let totalOperasional = 0;
    for (const t of trxs || []) {
      if (t.buku_pembantu === "bp_bahan") totalBahan += Number(t.nominal) || 0;
      else if (t.buku_pembantu === "bp_operasional" || t.buku_pembantu === "bp_fasilitas") {
        totalOperasional += Number(t.nominal) || 0;
      }
    }

    const { data: existing } = await supabase
      .from("mbg_lpdh_days")
      .select("id")
      .eq("tanggal", tanggal)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from("mbg_lpdh_days")
        .update({ total_bahan: totalBahan, total_operasional: totalOperasional, status: "Tervalidasi", catatan })
        .eq("id", existing.id)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json({ status: "success", data });
    }

    const { data, error } = await supabase
      .from("mbg_lpdh_days")
      .insert({
        sppg_id,
        tanggal,
        total_bahan: totalBahan,
        total_operasional: totalOperasional,
        total_relawan: 0,
        status: "Tervalidasi",
        catatan,
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memvalidasi LPDH.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
