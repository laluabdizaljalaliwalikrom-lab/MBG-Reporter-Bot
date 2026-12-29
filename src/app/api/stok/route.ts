import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const itemType = searchParams.get("item_type");
    const startDate = searchParams.get("start_date");
    const endDate = searchParams.get("end_date");
    const balancesOnly = searchParams.get("balances_only") === "1";
    const limitParam = Math.min(3000, Math.max(1, Number(searchParams.get("limit")) || 500));
    const offsetParam = Math.max(0, Number(searchParams.get("offset")) || 0);

    let balQuery = supabase
      .from("mbg_stock_balances")
      .select("*")
      .order("nama_barang", { ascending: true });

    if (itemType) balQuery = balQuery.eq("item_type", itemType);

    const { data: balances, error: balErr } = await balQuery;
    if (balErr) {
      if (balErr.code === "42P01" || balErr.message?.includes("does not exist")) {
        return NextResponse.json({
          status: "success",
          data: { balances: [], ledger: [], ledgerTotal: 0 },
          needsMigration: true,
        });
      }
      throw balErr;
    }

    if (balancesOnly) {
      return NextResponse.json({
        status: "success",
        data: { balances: balances || [], ledger: [], ledgerTotal: 0 },
      });
    }

    let ledQuery = supabase
      .from("mbg_stock_ledger")
      .select("*, mbg_stock_balances(nama_barang, satuan, item_type)", { count: "exact" })
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offsetParam, offsetParam + limitParam - 1);

    if (startDate) ledQuery = ledQuery.gte("tanggal", startDate.slice(0, 10));
    if (endDate) ledQuery = ledQuery.lte("tanggal", endDate.slice(0, 10));

    const { data: ledger, count: ledgerTotal } = await ledQuery;

    return NextResponse.json({
      status: "success",
      data: {
        balances: balances || [],
        ledger: ledger || [],
        ledgerTotal: ledgerTotal ?? (ledger || []).length,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat data stok.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      sppg_id = null,
      item_type = "bahan_baku",
      item_code = "",
      nama_barang,
      satuan = "kg",
      tipe_mutasi = "IN_RECEIVE",
      qty = 0,
      harga_satuan = 0,
      tanggal = new Date().toISOString().split("T")[0],
      referensi = "",
      petugas = "",
      catatan = "",
    } = body;

    if (!nama_barang || !String(nama_barang).trim()) {
      return NextResponse.json({ status: "error", message: "Nama barang wajib diisi." }, { status: 400 });
    }

    const cleanName = String(nama_barang).trim();
    const qtyNum = Number(qty) || 0;
    if (qtyNum < 0) {
      return NextResponse.json({ status: "error", message: "Kuantitas tidak boleh negatif." }, { status: 400 });
    }

    // Find existing balance row
    const { data: existing } = await supabase
      .from("mbg_stock_balances")
      .select("*")
      .ilike("nama_barang", cleanName)
      .eq("item_type", item_type)
      .maybeSingle();

    const currentSaldo = Number(existing?.qty_saldo) || 0;
    let delta = qtyNum;
    let nextSaldo = currentSaldo;

    if (tipe_mutasi === "IN_RECEIVE") {
      delta = qtyNum;
      nextSaldo = currentSaldo + qtyNum;
    } else if (tipe_mutasi === "OUT_MENU" || tipe_mutasi === "OUT_MANUAL") {
      delta = -qtyNum;
      nextSaldo = Math.max(0, currentSaldo - qtyNum);
    } else if (tipe_mutasi === "ADJUST_OPNAME") {
      delta = qtyNum - currentSaldo;
      nextSaldo = qtyNum;
    }

    let stockId = existing?.id;

    if (existing) {
      const { error: updErr } = await supabase
        .from("mbg_stock_balances")
        .update({
          qty_saldo: nextSaldo,
          harga_terakhir: Number(harga_satuan) > 0 ? Number(harga_satuan) : existing.harga_terakhir,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
      if (updErr) throw updErr;
    } else {
      const { data: inserted, error: insErr } = await supabase
        .from("mbg_stock_balances")
        .insert({
          sppg_id: sppg_id || null,
          item_type,
          item_code: String(item_code || "").trim(),
          nama_barang: cleanName,
          satuan: String(satuan || "kg").trim(),
          qty_saldo: nextSaldo,
          harga_terakhir: Number(harga_satuan) || 0,
        })
        .select()
        .single();
      if (insErr) throw insErr;
      stockId = inserted.id;
    }

    const { data: ledgerRow, error: ledErr } = await supabase
      .from("mbg_stock_ledger")
      .insert({
        sppg_id: sppg_id || null,
        stock_id: stockId,
        tanggal,
        tipe_mutasi,
        qty_perubahan: delta,
        saldo_sesudah: nextSaldo,
        harga_satuan: Number(harga_satuan) || 0,
        referensi,
        petugas,
        catatan,
      })
      .select()
      .single();

    if (ledErr) throw ledErr;
    return NextResponse.json({ status: "success", data: ledgerRow });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mencatat mutasi stok.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
