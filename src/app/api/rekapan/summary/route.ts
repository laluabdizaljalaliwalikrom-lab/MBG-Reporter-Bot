import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface PoItemRaw {
  uraian?: string;
  banyaknya?: number;
  satuan?: string;
  harga_satuan?: number;
  jumlah?: number;
}

export async function GET() {
  try {
    const [{ data: pos }, { data: trxs }] = await Promise.all([
      supabase.from("mbg_purchase_orders").select("id, nomor_po, tanggal_po, items, total"),
      supabase.from("mbg_finance_transactions").select("buku_pembantu, tipe, nominal"),
    ]);

    const itemMap = new Map<
      string,
      {
        nama_barang: string;
        satuan: string;
        total_qty: number;
        total_nominal: number;
        prices: Set<number>;
      }
    >();

    for (const po of pos || []) {
      const items = Array.isArray(po.items) ? (po.items as PoItemRaw[]) : [];
      for (const it of items) {
        const nama = String(it.uraian || "").trim();
        if (!nama) continue;
        const sat = String(it.satuan || "KG").trim();
        const key = `${nama.toLowerCase()}||${sat.toLowerCase()}`;
        const qty = Number(it.banyaknya) || 0;
        const harga = Number(it.harga_satuan) || 0;
        const sub = Number(it.jumlah) || qty * harga;

        const cur = itemMap.get(key) || {
          nama_barang: nama,
          satuan: sat,
          total_qty: 0,
          total_nominal: 0,
          prices: new Set<number>(),
        };
        cur.total_qty += qty;
        cur.total_nominal += sub;
        if (harga > 0) cur.prices.add(harga);
        itemMap.set(key, cur);
      }
    }

    const pembelian = Array.from(itemMap.values())
      .map((v) => {
        const priceArr = Array.from(v.prices).sort((a, b) => a - b);
        return {
          nama_barang: v.nama_barang,
          satuan: v.satuan,
          total_qty: v.total_qty,
          total_nominal: v.total_nominal,
          min_harga: priceArr[0] || 0,
          max_harga: priceArr[priceArr.length - 1] || 0,
          variasi_count: priceArr.length,
        };
      })
      .sort((a, b) => b.total_nominal - a.total_nominal);

    const keuanganByBuku: Record<string, number> = {};
    for (const t of trxs || []) {
      if (t.tipe === "KELUAR") {
        const k = String(t.buku_pembantu || "lainnya");
        keuanganByBuku[k] = (keuanganByBuku[k] || 0) + (Number(t.nominal) || 0);
      }
    }

    return NextResponse.json({
      status: "success",
      data: {
        pembelian,
        keuanganByBuku,
        totalPoCount: (pos || []).length,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat rekapan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
