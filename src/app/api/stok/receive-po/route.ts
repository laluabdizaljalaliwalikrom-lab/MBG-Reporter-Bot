import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface ReceiveItemInput {
  uraian: string;
  qty_diterima: number;
  satuan: string;
  harga_satuan?: number;
  kondisi?: string;
  catatan?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      po_id?: string;
      nomor_po?: string;
      sppg_id?: string | null;
      tanggal_terima?: string;
      petugas?: string;
      items?: ReceiveItemInput[];
    };

    const {
      po_id,
      nomor_po = "",
      sppg_id = null,
      tanggal_terima = new Date().toISOString().split("T")[0],
      petugas = "Petugas Gudang SPPG",
      items = [],
    } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ status: "error", message: "Minimal 1 item bahan harus diterima." }, { status: 400 });
    }

    let resolvedNomorPo = nomor_po;
    if (po_id && !resolvedNomorPo) {
      const { data: poRow } = await supabase
        .from("mbg_purchase_orders")
        .select("nomor_po")
        .eq("id", po_id)
        .maybeSingle();
      if (poRow?.nomor_po) resolvedNomorPo = String(poRow.nomor_po);
    }

    let receivedCount = 0;

    for (const item of items) {
      const nama = String(item.uraian || "").trim();
      const qty = Number(item.qty_diterima) || 0;
      if (!nama || qty <= 0) continue;

      const satuan = String(item.satuan || "KG").trim().toLowerCase();
      const harga = Number(item.harga_satuan) || 0;

      const { data: existing } = await supabase
        .from("mbg_stock_balances")
        .select("*")
        .ilike("nama_barang", nama)
        .eq("item_type", "bahan_baku")
        .maybeSingle();

      const currentSaldo = Number(existing?.qty_saldo) || 0;
      const nextSaldo = currentSaldo + qty;
      let stockId = existing?.id as string | undefined;

      if (existing) {
        const { error: updErr } = await supabase
          .from("mbg_stock_balances")
          .update({
            qty_saldo: nextSaldo,
            harga_terakhir: harga > 0 ? harga : existing.harga_terakhir,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
        if (updErr) throw updErr;
      } else {
        const { data: inserted, error: insErr } = await supabase
          .from("mbg_stock_balances")
          .insert({
            sppg_id,
            item_type: "bahan_baku",
            item_code: "",
            nama_barang: nama,
            satuan,
            qty_saldo: nextSaldo,
            harga_terakhir: harga,
          })
          .select("id")
          .single();
        if (insErr) throw insErr;
        stockId = inserted?.id;
      }

      if (stockId) {
        await supabase.from("mbg_stock_ledger").insert({
          stock_id: stockId,
          sppg_id,
          tanggal: tanggal_terima,
          tipe_mutasi: "IN_RECEIVE",
          qty_perubahan: qty,
          saldo_sesudah: nextSaldo,
          referensi: resolvedNomorPo ? `PO: ${resolvedNomorPo}` : "Penerimaan Bahan",
          petugas: petugas.trim() || "Petugas Gudang",
          catatan: `${item.kondisi || "Baik"}${item.catatan ? ` - ${item.catatan}` : ""}`,
        });
      }
      receivedCount++;
    }

    if (po_id) {
      await supabase
        .from("mbg_purchase_orders")
        .update({ status: "RECEIVED", updated_at: new Date().toISOString() })
        .eq("id", po_id);
    }

    return NextResponse.json({
      status: "success",
      message: `${receivedCount} item bahan baku berhasil diterima dan ditambahkan ke saldo stok.`,
      receivedCount,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memproses penerimaan bahan baku.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
