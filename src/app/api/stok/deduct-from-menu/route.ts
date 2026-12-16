import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface RawIngredient {
  bahan?: string;
  nama_bahan?: string;
  jumlah_total?: number;
  jumlah_per_porsi?: number;
  satuan?: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { menu_id, sppg_id = null, tanggal = new Date().toISOString().split("T")[0], petugas = "Dapur SPPG" } = body;

    if (!menu_id) {
      return NextResponse.json({ status: "error", message: "Menu wajib dipilih." }, { status: 400 });
    }

    const { data: menu, error: mErr } = await supabase
      .from("mbg_menus")
      .select("id, nama_menu, menu_data")
      .eq("id", menu_id)
      .single();

    if (mErr || !menu) {
      return NextResponse.json({ status: "error", message: "Menu tidak ditemukan." }, { status: 404 });
    }

    const menuData = (menu.menu_data || {}) as Record<string, { komposisi?: RawIngredient[]; jumlah_porsi?: number; sama_dengan?: string | null }>;
    let deducted = 0;

    for (const [key, variant] of Object.entries(menuData)) {
      if (!variant || !Array.isArray(variant.komposisi)) continue;
      if (key !== "porsi_besar" && variant.sama_dengan != null) continue;

      for (const ing of variant.komposisi) {
        const nama = String(ing.bahan || ing.nama_bahan || "").trim();
        if (!nama) continue;
        const qty = Number(ing.jumlah_total || ing.jumlah_per_porsi || 0);
        if (qty <= 0) continue;

        const { data: existing } = await supabase
          .from("mbg_stock_balances")
          .select("*")
          .ilike("nama_barang", nama)
          .eq("item_type", "bahan_baku")
          .maybeSingle();

        if (existing) {
          const cur = Number(existing.qty_saldo) || 0;
          const next = Math.max(0, cur - qty);
          await supabase
            .from("mbg_stock_balances")
            .update({ qty_saldo: next, updated_at: new Date().toISOString() })
            .eq("id", existing.id);

          await supabase.from("mbg_stock_ledger").insert({
            sppg_id,
            stock_id: existing.id,
            tanggal,
            tipe_mutasi: "OUT_MENU",
            qty_perubahan: -qty,
            saldo_sesudah: next,
            referensi: `Menu: ${menu.nama_menu}`,
            petugas,
          });
          deducted++;
        }
      }
    }

    return NextResponse.json({
      status: "success",
      message: `Stok untuk ${deducted} bahan makanan pada menu "${menu.nama_menu}" berhasil dipotong.`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memotong stok dari menu.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
