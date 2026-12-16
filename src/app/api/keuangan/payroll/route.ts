import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sppgId = body.sppg_id || null;
    const defaultTarif = Number(body.default_tarif) || 100000;

    const [{ data: att }, { data: users }, { data: positions }] = await Promise.all([
      supabase.from("mbg_attendance").select("nama_relawan, status").eq("status", "Hadir"),
      supabase.from("mbg_users").select("id, nama_lengkap, position_id"),
      supabase.from("mbg_positions").select("id, nama_jabatan, tarif_harian"),
    ]);

    const posMap = new Map((positions || []).map((p) => [p.id, p]));
    const userMap = new Map((users || []).map((u) => [u.nama_lengkap.toLowerCase().trim(), u]));

    const counts = new Map<string, number>();
    for (const a of att || []) {
      const k = a.nama_relawan.trim();
      counts.set(k, (counts.get(k) || 0) + 1);
    }

    let generated = 0;
    for (const [nama, hari] of counts.entries()) {
      const u = userMap.get(nama.toLowerCase());
      const pos = u?.position_id ? posMap.get(u.position_id) : null;
      const tarif = Number(pos?.tarif_harian) || defaultTarif;
      const total = hari * tarif;

      await supabase.from("mbg_payroll_slips").insert({
        sppg_id: sppgId,
        user_id: u?.id || null,
        nama_relawan: nama,
        jabatan: pos?.nama_jabatan || "Relawan",
        hari_hadir: hari,
        tarif_harian: tarif,
        total_insentif: total,
        status: "Draft",
      });
      generated++;
    }

    return NextResponse.json({
      status: "success",
      message: `${generated} slip insentif relawan berhasil dihitung dari data absensi.`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghitung payroll.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status } = body;
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { data, error } = await supabase
      .from("mbg_payroll_slips")
      .update({ status })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui status slip.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
