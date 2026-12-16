import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      action = "copy", // "copy" | "swap"
      source_menu_id,
      source_date,
      target_tanggal,
      target_date,
      sppg_id = null,
      period_id = null,
    } = body;

    const resolvedTargetDate = target_tanggal || target_date;
    if (!resolvedTargetDate) {
      return NextResponse.json(
        { status: "error", message: "Tanggal tujuan wajib diisi." },
        { status: 400 }
      );
    }

    // Temukan menu sumber (by ID atau by date + period/sppg)
    let source = null;
    if (source_menu_id) {
      const { data, error } = await supabase
        .from("mbg_menus")
        .select("*")
        .eq("id", source_menu_id)
        .single();
      if (error || !data) {
        return NextResponse.json({ status: "error", message: "Menu sumber tidak ditemukan." }, { status: 404 });
      }
      source = data;
    } else if (source_date) {
      let q = supabase.from("mbg_menus").select("*").eq("tanggal", source_date).eq("is_template", false);
      if (sppg_id) q = q.eq("sppg_id", sppg_id);
      const { data } = await q.order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!data) {
        return NextResponse.json({ status: "error", message: `Tidak ada menu pada tanggal ${source_date}.` }, { status: 404 });
      }
      source = data;
    } else {
      return NextResponse.json({ status: "error", message: "Menu sumber atau tanggal sumber wajib diisi." }, { status: 400 });
    }

    // Mode SWAP: tukar tanggal antara menu sumber dan menu di tanggal tujuan (jika ada)
    if (action === "swap") {
      const resolvedSourceDate = source.tanggal || source_date;
      if (!resolvedSourceDate) {
        return NextResponse.json({ status: "error", message: "Menu sumber tidak memiliki tanggal untuk ditukar." }, { status: 400 });
      }

      let targetQ = supabase.from("mbg_menus").select("*").eq("tanggal", resolvedTargetDate).eq("is_template", false);
      if (source.sppg_id) targetQ = targetQ.eq("sppg_id", source.sppg_id);
      const { data: targetMenu } = await targetQ.order("created_at", { ascending: false }).limit(1).maybeSingle();

      // Pindahkan menu sumber ke tanggal tujuan
      const { error: errSrc } = await supabase
        .from("mbg_menus")
        .update({ tanggal: resolvedTargetDate, updated_at: new Date().toISOString() })
        .eq("id", source.id);
      if (errSrc) throw errSrc;

      // Jika ada menu di tanggal tujuan, pindahkan ke tanggal sumber
      if (targetMenu) {
        const { error: errTgt } = await supabase
          .from("mbg_menus")
          .update({ tanggal: resolvedSourceDate, updated_at: new Date().toISOString() })
          .eq("id", targetMenu.id);
        if (errTgt) throw errTgt;
      }

      return NextResponse.json({
        status: "success",
        message: targetMenu
          ? `Menu ${resolvedSourceDate} dan ${resolvedTargetDate} berhasil ditukar.`
          : `Menu ${resolvedSourceDate} berhasil dipindahkan ke ${resolvedTargetDate}.`,
      });
    }

    // Mode COPY: salin menu sumber ke tanggal tujuan
    const insertPayload: Record<string, unknown> = {
      nama_menu: source.nama_menu,
      tanggal: resolvedTargetDate,
      sppg_id: source.sppg_id,
      menu_data: source.menu_data,
      status: "DRAFT",
      catatan: source.catatan ? `${source.catatan} (Disalin dari ${source.tanggal || "menu sebelumnya"})` : null,
      is_template: false,
    };

    if (period_id || source.period_id) {
      insertPayload.period_id = period_id || source.period_id;
    }

    let { data, error } = await supabase
      .from("mbg_menus")
      .insert(insertPayload)
      .select("*, sppg_data(nama_sppg, porsi_besar, porsi_kecil, balita, bumil, busui)")
      .single();

    if (error && (error.code === "PGRST204" || error.message?.includes("period_id"))) {
      delete insertPayload.period_id;
      const retry = await supabase
        .from("mbg_menus")
        .insert(insertPayload)
        .select("*, sppg_data(nama_sppg, porsi_besar, porsi_kecil, balita, bumil, busui)")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memproses transfer menu.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
