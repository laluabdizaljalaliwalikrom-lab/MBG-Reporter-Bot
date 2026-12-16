import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface RawStokOps {
  kode?: string;
  nama_barang?: string;
  satuan?: string;
  saldo_akhir?: number;
  saldo?: number;
  qty?: number;
  harga_satuan?: number;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sppgId = body.sppg_id || null;

    const filePath = path.join(process.cwd(), "src", "data", "master_stok_operasional.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ status: "error", message: "Snapshot stok operasional tidak ditemukan." }, { status: 404 });
    }

    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const items: RawStokOps[] = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];

    let imported = 0;
    for (const item of items) {
      const nama = String(item.nama_barang || "").trim();
      if (!nama) continue;
      const qty = Number(item.saldo_akhir ?? item.saldo ?? item.qty ?? 0);

      const { data: existing } = await supabase
        .from("mbg_stock_balances")
        .select("id")
        .ilike("nama_barang", nama)
        .eq("item_type", "operasional")
        .maybeSingle();

      if (!existing) {
        const { data: inserted } = await supabase
          .from("mbg_stock_balances")
          .insert({
            sppg_id: sppgId,
            item_type: "operasional",
            item_code: item.kode || "",
            nama_barang: nama,
            satuan: item.satuan || "PCS",
            qty_saldo: qty,
            harga_terakhir: Number(item.harga_satuan) || 0,
          })
          .select()
          .single();

        if (inserted) {
          await supabase.from("mbg_stock_ledger").insert({
            sppg_id: sppgId,
            stock_id: inserted.id,
            tipe_mutasi: "ADJUST_OPNAME",
            qty_perubahan: qty,
            saldo_sesudah: qty,
            referensi: "Saldo Awal Dapur Online",
            petugas: "System",
          });
          imported++;
        }
      }
    }

    return NextResponse.json({
      status: "success",
      message: `${imported} item stok operasional berhasil diimpor dari snapshot Dapur Online.`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mengimpor stok operasional.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
