import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { HARGA_BAHAN } from "@/lib/mbg-standards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const nama = (searchParams.get("nama") || "").trim().toLowerCase();

    if (!nama) {
      return NextResponse.json({ status: "success", harga_satuan: 0, supplier: "" });
    }

    // 1. Cek riwayat harga terbaru dari mbg_menus
    const { data: recentMenus } = await supabase
      .from("mbg_menus")
      .select("menu_data")
      .order("updated_at", { ascending: false })
      .limit(15);

    if (Array.isArray(recentMenus)) {
      for (const m of recentMenus) {
        const md = (m.menu_data || {}) as Record<string, { komposisi?: Array<{ bahan?: string; harga_satuan?: number; supplier?: string }> }>;
        for (const variant of Object.values(md)) {
          if (!variant || !Array.isArray(variant.komposisi)) continue;
          const match = variant.komposisi.find(
            (k) => k.bahan && k.bahan.toLowerCase() === nama && Number(k.harga_satuan) > 0
          );
          if (match) {
            return NextResponse.json({
              status: "success",
              harga_satuan: Number(match.harga_satuan),
              supplier: match.supplier || "",
              source: "recent_menu",
            });
          }
        }
      }
    }

    // 2. Fallback ke acuan HARGA_BAHAN BGN
    const refHarga = HARGA_BAHAN.find((h) => h.kunci.some((k) => nama.includes(k)));
    if (refHarga) {
      return NextResponse.json({
        status: "success",
        harga_satuan: refHarga.harga,
        supplier: "",
        source: "bgn_standard",
      });
    }

    return NextResponse.json({ status: "success", harga_satuan: 0, supplier: "", source: "none" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal mencari harga terdekat.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
