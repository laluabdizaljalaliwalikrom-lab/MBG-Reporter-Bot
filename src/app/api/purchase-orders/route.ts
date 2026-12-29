import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const sppgId = searchParams.get("sppg_id");
    const summary = searchParams.get("summary") === "1";

    if (id) {
      const { data, error } = await supabase
        .from("mbg_purchase_orders")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return NextResponse.json({ status: "success", data });
    }

    const selectCols = summary
      ? "id, created_at, nomor_po, sppg_id, id_sppg, kepada, tanggal_po, total, status, catatan"
      : "*";

    let query = supabase
      .from("mbg_purchase_orders")
      .select(selectCols)
      .order("created_at", { ascending: false });

    if (sppgId) {
      query = query.eq("sppg_id", sppgId);
    }

    const { data, error } = await query;
    if (error) {
      // Jika tabel belum dibuat, kembalikan array kosong agar UI tidak crash
      console.warn("mbg_purchase_orders query warning:", error.message);
      return NextResponse.json({ status: "success", data: [] });
    }

    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal mengambil data purchase order.";
    console.error("GET /api/purchase-orders error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      nomor_po,
      sppg_id = null,
      period_id = null,
      menu_id = null,
      sppg_nama,
      id_sppg = "",
      nama_yayasan = "",
      alamat_sppg = "",
      kepada = "Tanpa Supplier",
      alamat_tujuan = "Ditempat",
      waktu_drop = "",
      tanggal_po = new Date().toISOString().split("T")[0],
      items = [],
      total = 0,
      kota_tanggal = "",
      jabatan_penandatangan = "Perwakilan Yayasan/Pemilik Fasilitas",
      nama_penandatangan = "",
      status = "DRAFT",
      catatan = null,
    } = body;

    if (!nomor_po || !nomor_po.trim()) {
      return NextResponse.json(
        { status: "error", message: "Nomor PO wajib diisi." },
        { status: 400 }
      );
    }

    const payload: Record<string, unknown> = {
      nomor_po: nomor_po.trim(),
      sppg_id: sppg_id || null,
      menu_id: menu_id || null,
      sppg_nama: (sppg_nama || "SPPG").trim(),
      id_sppg: (id_sppg || "").trim(),
      nama_yayasan: (nama_yayasan || "").trim(),
      alamat_sppg: (alamat_sppg || "").trim(),
      kepada: (kepada || "Tanpa Supplier").trim(),
      alamat_tujuan: (alamat_tujuan || "Ditempat").trim(),
      waktu_drop: (waktu_drop || "").trim(),
      tanggal_po: tanggal_po || new Date().toISOString().split("T")[0],
      items: Array.isArray(items) ? items : [],
      total: Number(total) || 0,
      kota_tanggal: (kota_tanggal || "").trim(),
      jabatan_penandatangan: (jabatan_penandatangan || "Perwakilan Yayasan/Pemilik Fasilitas").trim(),
      nama_penandatangan: (nama_penandatangan || "").trim(),
      status: status || "DRAFT",
      catatan: catatan?.trim() || null,
    };

    if (period_id) {
      payload.period_id = period_id;
    }

    let { data, error } = await supabase
      .from("mbg_purchase_orders")
      .insert(payload)
      .select()
      .single();

    if (error && (error.code === "PGRST204" || error.message?.includes("period_id"))) {
      delete payload.period_id;
      const retry = await supabase.from("mbg_purchase_orders").insert(payload).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("Insert error into mbg_purchase_orders:", error);
      throw error;
    }

    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menyimpan purchase order.";
    console.error("POST /api/purchase-orders error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { status: "error", message: "ID Purchase Order wajib disertakan." },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.nomor_po !== undefined) updatePayload.nomor_po = updates.nomor_po.trim();
    if (updates.sppg_nama !== undefined) updatePayload.sppg_nama = updates.sppg_nama.trim();
    if (updates.id_sppg !== undefined) updatePayload.id_sppg = updates.id_sppg.trim();
    if (updates.nama_yayasan !== undefined) updatePayload.nama_yayasan = updates.nama_yayasan.trim();
    if (updates.alamat_sppg !== undefined) updatePayload.alamat_sppg = updates.alamat_sppg.trim();
    if (updates.kepada !== undefined) updatePayload.kepada = updates.kepada.trim();
    if (updates.alamat_tujuan !== undefined) updatePayload.alamat_tujuan = updates.alamat_tujuan.trim();
    if (updates.waktu_drop !== undefined) updatePayload.waktu_drop = updates.waktu_drop.trim();
    if (updates.tanggal_po !== undefined) updatePayload.tanggal_po = updates.tanggal_po;
    if (updates.items !== undefined) updatePayload.items = updates.items;
    if (updates.total !== undefined) updatePayload.total = Number(updates.total) || 0;
    if (updates.kota_tanggal !== undefined) updatePayload.kota_tanggal = updates.kota_tanggal.trim();
    if (updates.jabatan_penandatangan !== undefined) updatePayload.jabatan_penandatangan = updates.jabatan_penandatangan.trim();
    if (updates.nama_penandatangan !== undefined) updatePayload.nama_penandatangan = updates.nama_penandatangan.trim();
    if (updates.status !== undefined) updatePayload.status = updates.status;
    if (updates.catatan !== undefined) updatePayload.catatan = updates.catatan?.trim() || null;

    const { data, error } = await supabase
      .from("mbg_purchase_orders")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memperbarui purchase order.";
    console.error("PUT /api/purchase-orders error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { status: "error", message: "ID Purchase Order wajib disertakan." },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("mbg_purchase_orders")
      .delete()
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ status: "success", message: "Purchase order berhasil dihapus." });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menghapus purchase order.";
    console.error("DELETE /api/purchase-orders error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
