import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [balRes, trxRes, lpdhRes, payRes] = await Promise.all([
      supabase.from("mbg_finance_balances").select("*").order("akun", { ascending: true }),
      supabase
        .from("mbg_finance_transactions")
        .select("*")
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("mbg_lpdh_days").select("*").order("tanggal", { ascending: false }),
      supabase.from("mbg_payroll_slips").select("*").order("nama_relawan", { ascending: true }),
    ]);

    if (balRes.error && (balRes.error.code === "42P01" || balRes.error.message?.includes("does not exist"))) {
      return NextResponse.json({
        status: "success",
        data: { balances: [], transactions: [], lpdh: [], payroll: [] },
        needsMigration: true,
      });
    }

    return NextResponse.json({
      status: "success",
      data: {
        balances: balRes.data || [],
        transactions: trxRes.data || [],
        lpdh: lpdhRes.data || [],
        payroll: payRes.data || [],
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat data keuangan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.kind === "balance") {
      const { sppg_id = null, akun, saldo_awal = 0, keterangan = "" } = body;
      if (!akun) return NextResponse.json({ status: "error", message: "Akun wajib dipilih." }, { status: 400 });

      const { data: existing } = await supabase
        .from("mbg_finance_balances")
        .select("id")
        .eq("akun", akun)
        .maybeSingle();

      if (existing) {
        const { data, error } = await supabase
          .from("mbg_finance_balances")
          .update({ saldo_awal: Number(saldo_awal) || 0, keterangan })
          .eq("id", existing.id)
          .select()
          .single();
        if (error) throw error;
        return NextResponse.json({ status: "success", data });
      }

      const { data, error } = await supabase
        .from("mbg_finance_balances")
        .insert({ sppg_id, akun, saldo_awal: Number(saldo_awal) || 0, keterangan })
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json({ status: "success", data });
    }

    const {
      sppg_id = null,
      tanggal = new Date().toISOString().split("T")[0],
      nomor_bukti = "",
      buku_pembantu = "bp_bahan",
      tipe = "KELUAR",
      uraian,
      penerima_dana = "",
      nominal = 0,
      catatan = "",
    } = body;

    if (!uraian) return NextResponse.json({ status: "error", message: "Uraian transaksi wajib diisi." }, { status: 400 });

    const { data, error } = await supabase
      .from("mbg_finance_transactions")
      .insert({
        sppg_id,
        tanggal,
        nomor_bukti,
        buku_pembantu,
        tipe,
        uraian,
        penerima_dana,
        nominal: Number(nominal) || 0,
        catatan,
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan data keuangan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_finance_transactions").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success" });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus transaksi.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
