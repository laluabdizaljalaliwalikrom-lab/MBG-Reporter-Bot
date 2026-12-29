import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [balRes, trxRes, lpdhRes, payRes, pbRes] = await Promise.all([
      supabase.from("mbg_finance_balances").select("*").order("akun", { ascending: true }),
      supabase
        .from("mbg_finance_transactions")
        .select("*")
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("mbg_lpdh_days").select("*").order("tanggal", { ascending: false }),
      supabase.from("mbg_payroll_slips").select("*").order("nama_relawan", { ascending: true }),
      supabase
        .from("system_settings")
        .select("value")
        .eq("key", "keuangan_period_balances")
        .maybeSingle(),
    ]);

    if (balRes.error && (balRes.error.code === "42P01" || balRes.error.message?.includes("does not exist"))) {
      return NextResponse.json({
        status: "success",
        data: { balances: [], transactions: [], lpdh: [], payroll: [], periodBalances: {} },
        needsMigration: true,
      });
    }

    let periodBalances: Record<string, Record<string, unknown>> = {};
    try {
      if (pbRes.data?.value) periodBalances = JSON.parse(pbRes.data.value);
    } catch {
      periodBalances = {};
    }

    return NextResponse.json({
      status: "success",
      data: {
        balances: balRes.data || [],
        transactions: trxRes.data || [],
        lpdh: lpdhRes.data || [],
        payroll: payRes.data || [],
        periodBalances,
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
      const { sppg_id = null, akun, saldo_awal = 0, keterangan = "", period_key = "" } = body;
      if (!akun) return NextResponse.json({ status: "error", message: "Akun wajib dipilih." }, { status: 400 });

      if (period_key && ["bku", "petty", "bank", "banper"].includes(akun)) {
        const { data: pbRow } = await supabase
          .from("system_settings")
          .select("value")
          .eq("key", "keuangan_period_balances")
          .maybeSingle();
        let map: Record<string, Record<string, unknown>> = {};
        try {
          if (pbRow?.value) map = JSON.parse(pbRow.value);
        } catch {
          map = {};
        }
        map[period_key] = { ...(map[period_key] || {}), [akun]: Number(saldo_awal) || 0 };
        await supabase
          .from("system_settings")
          .upsert({ key: "keuangan_period_balances", value: JSON.stringify(map) }, { onConflict: "key" });
      }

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

    if (body.kind === "batch_transactions") {
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        return NextResponse.json({ status: "success", inserted: 0, skipped: 0 });
      }

      // Deduplicate by nomor_bukti so re-importing POs or DafNom never creates duplicates
      const { data: existingRows } = await supabase
        .from("mbg_finance_transactions")
        .select("nomor_bukti");
      const existingProofs = new Set(
        (existingRows || [])
          .map((r: { nomor_bukti?: string }) => String(r.nomor_bukti || "").trim().toLowerCase())
          .filter(Boolean)
      );

      const toInsert = items
        .filter((it: Record<string, unknown>) => {
          const proof = String(it.nomor_bukti || "").trim().toLowerCase();
          if (proof && existingProofs.has(proof)) return false;
          if (proof) existingProofs.add(proof);
          return Boolean(String(it.uraian || "").trim()) && Number(it.nominal || 0) > 0;
        })
        .map((it: Record<string, unknown>) => ({
          sppg_id: it.sppg_id || null,
          tanggal: String(it.tanggal || new Date().toISOString().split("T")[0]),
          nomor_bukti: String(it.nomor_bukti || ""),
          buku_pembantu: String(it.buku_pembantu || "bp_bahan"),
          tipe: it.tipe === "MASUK" ? "MASUK" : "KELUAR",
          uraian: String(it.uraian || ""),
          penerima_dana: String(it.penerima_dana || ""),
          nominal: Number(it.nominal || 0),
          catatan: String(it.catatan || ""),
        }));

      if (toInsert.length > 0) {
        const { error } = await supabase.from("mbg_finance_transactions").insert(toInsert);
        if (error) throw error;
      }

      return NextResponse.json({
        status: "success",
        inserted: toInsert.length,
        skipped: items.length - toInsert.length,
      });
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

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      tanggal,
      nomor_bukti = "",
      buku_pembantu = "bp_bahan",
      tipe = "KELUAR",
      uraian,
      penerima_dana = "",
      nominal = 0,
      catatan = "",
    } = body;

    if (!id) return NextResponse.json({ status: "error", message: "ID transaksi wajib diisi." }, { status: 400 });
    if (!uraian) return NextResponse.json({ status: "error", message: "Uraian transaksi wajib diisi." }, { status: 400 });

    const { data, error } = await supabase
      .from("mbg_finance_transactions")
      .update({
        tanggal,
        nomor_bukti,
        buku_pembantu,
        tipe,
        uraian,
        penerima_dana,
        nominal: Number(nominal) || 0,
        catatan,
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui transaksi.";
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
