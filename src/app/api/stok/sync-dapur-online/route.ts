import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface RawStockBalance {
  do_id: number;
  item_code?: string;
  nama_barang: string;
  satuan: string;
  qty_saldo: number;
  harga_terakhir: number;
}

interface RawStockMovement {
  do_id: number;
  period_name?: string;
  tanggal: string;
  nama_barang: string;
  item_code?: string;
  satuan?: string;
  tipe_transaksi: string;
  sumber?: string;
  referensi?: string;
  jumlah: number;
  saldo_sesudah: number;
  harga_satuan: number;
  keterangan?: string;
}

export async function POST() {
  try {
    const filePath = path.join(process.cwd(), "src", "data", "dapur_online_stok.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { status: "error", message: "Snapshot stok Dapur Online tidak ditemukan." },
        { status: 404 }
      );
    }

    const snapshot = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      balances: RawStockBalance[];
      movements: RawStockMovement[];
    };

    const { data: sppgRows } = await supabase.from("sppg_data").select("id").limit(1);
    const sppgId: string | null = sppgRows?.[0]?.id || null;

    // 1. Upsert all 201 Bahan Baku balances into mbg_stock_balances
    const { data: existingBal } = await supabase
      .from("mbg_stock_balances")
      .select("id, nama_barang, item_type")
      .eq("item_type", "bahan_baku");

    const balIdByName = new Map<string, string>();
    for (const row of existingBal || []) {
      balIdByName.set(String(row.nama_barang || "").toLowerCase().trim(), row.id);
    }

    let balUpdated = 0;
    let balInserted = 0;
    const toInsertBal = [];

    for (const b of snapshot.balances || []) {
      const cleanName = String(b.nama_barang || "").trim();
      if (!cleanName) continue;
      const key = cleanName.toLowerCase();
      const existingId = balIdByName.get(key);

      if (existingId) {
        await supabase
          .from("mbg_stock_balances")
          .update({
            item_code: String(b.item_code || "").trim(),
            satuan: String(b.satuan || "PCS").trim(),
            qty_saldo: Number(b.qty_saldo || 0),
            harga_terakhir: Number(b.harga_terakhir || 0),
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingId);
        balUpdated++;
      } else {
        toInsertBal.push({
          sppg_id: sppgId,
          item_type: "bahan_baku",
          item_code: String(b.item_code || "").trim(),
          nama_barang: cleanName,
          satuan: String(b.satuan || "PCS").trim(),
          qty_saldo: Number(b.qty_saldo || 0),
          harga_terakhir: Number(b.harga_terakhir || 0),
        });
      }
    }

    for (let i = 0; i < toInsertBal.length; i += 100) {
      const chunk = toInsertBal.slice(i, i + 100);
      const { data: ins, error } = await supabase
        .from("mbg_stock_balances")
        .insert(chunk)
        .select("id, nama_barang");
      if (error) throw error;
      for (const r of ins || []) {
        balIdByName.set(String(r.nama_barang || "").toLowerCase().trim(), r.id);
        balInserted++;
      }
    }

    // 2. Import all 2,807 movements into mbg_stock_ledger (dedup by [DO-STK:{id}])
    const { data: existingLed } = await supabase
      .from("mbg_stock_ledger")
      .select("catatan");
    const existingDoIds = new Set<string>();
    for (const r of existingLed || []) {
      const m = String(r.catatan || "").match(/\[DO-STK:(\d+)\]/);
      if (m?.[1]) existingDoIds.add(m[1]);
    }

    const ledgerToInsert = [];
    for (const m of snapshot.movements || []) {
      if (existingDoIds.has(String(m.do_id))) continue;
      const cleanName = String(m.nama_barang || "").trim();
      const stockId = balIdByName.get(cleanName.toLowerCase());
      if (!stockId) continue;

      const isMasuk = String(m.tipe_transaksi || "").toLowerCase() === "masuk";
      const tipeMutasi = isMasuk
        ? "IN_RECEIVE"
        : m.sumber === "po_otomatis"
        ? "OUT_MENU"
        : "OUT_MANUAL";
      const qtyDelta = isMasuk ? Number(m.jumlah || 0) : -Math.abs(Number(m.jumlah || 0));

      ledgerToInsert.push({
        sppg_id: sppgId,
        stock_id: stockId,
        tanggal: String(m.tanggal || "").slice(0, 10),
        tipe_mutasi: tipeMutasi,
        qty_perubahan: qtyDelta,
        saldo_sesudah: Number(m.saldo_sesudah || 0),
        harga_satuan: Number(m.harga_satuan || 0),
        referensi: String(m.referensi || "").trim(),
        petugas: "Dapur Online",
        catatan: `[DO-STK:${m.do_id}] ${m.keterangan ? `${m.keterangan} ` : ""}(${m.period_name || m.sumber || ""})`.trim(),
      });
    }

    let ledgerInserted = 0;
    for (let i = 0; i < ledgerToInsert.length; i += 200) {
      const chunk = ledgerToInsert.slice(i, i + 200);
      const { error } = await supabase.from("mbg_stock_ledger").insert(chunk);
      if (error) throw error;
      ledgerInserted += chunk.length;
    }

    return NextResponse.json({
      status: "success",
      message: `Impor stok gudang Dapur Online selesai: ${balInserted} baru + ${balUpdated} diperbarui (${balInserted + balUpdated} item), +${ledgerInserted} riwayat mutasi.`,
      summary: { balInserted, balUpdated, ledgerInserted },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mengimpor data stok Dapur Online.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
