import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface DapurOnlineUnit {
  dapur_online_id: number;
  period_id: number;
  nama_kelompok: string;
  jenis: string;
  kategori: string;
  porsi_kecil: number;
  porsi_besar: number;
  guru: number;
  balita: number;
  bumil: number;
  busui: number;
  lainnya: number;
  nama_kader: string;
  jabatan_pic: string;
  telepon: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sppgId = body.sppg_id;

    if (!sppgId) {
      return NextResponse.json(
        { status: "error", message: "SPPG wajib dipilih untuk sinkronisasi." },
        { status: 400 }
      );
    }

    const filePath = path.join(process.cwd(), "src", "data", "dapur_online_penerima_manfaat.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { status: "error", message: "File snapshot data Dapur Online tidak ditemukan." },
        { status: 404 }
      );
    }

    const units = JSON.parse(fs.readFileSync(filePath, "utf8")) as DapurOnlineUnit[];

    const { data: existing } = await supabase
      .from("kelompok_penerima_manfaat")
      .select("id, nama_kelompok")
      .eq("sppg_id", sppgId);

    const existingMap = new Map(
      (existing || []).map((r) => [String(r.nama_kelompok).toLowerCase().trim(), r.id])
    );

    let inserted = 0;
    let updated = 0;

    for (const u of units) {
      const meta = {
        jabatan_pic: u.jabatan_pic,
        porsi_kecil: u.porsi_kecil,
        porsi_besar: u.porsi_besar,
        guru: u.guru,
        balita: u.balita,
        bumil: u.bumil,
        busui: u.busui,
        lainnya: u.lainnya,
        dapur_online_id: u.dapur_online_id,
        period_id: u.period_id,
      };
      const basePayload = {
        sppg_id: sppgId,
        nama_kelompok: u.nama_kelompok,
        jenis: u.jenis,
        kategori: u.kategori,
        kode: `DO-${u.dapur_online_id}`,
        nama_kader: u.nama_kader,
        telepon: u.telepon,
        kontak: u.telepon,
        catatan: `[DO_META]${JSON.stringify(meta)}`,
      };
      const fullPayload = { ...basePayload, ...meta, catatan: "" };

      const existId = existingMap.get(u.nama_kelompok.toLowerCase().trim());
      if (existId) {
        let { error } = await supabase
          .from("kelompok_penerima_manfaat")
          .update(fullPayload)
          .eq("id", existId);
        if (error && (error.code === "PGRST204" || error.message?.includes("column"))) {
          const retry = await supabase
            .from("kelompok_penerima_manfaat")
            .update(basePayload)
            .eq("id", existId);
          error = retry.error;
        }
        if (!error) updated++;
      } else {
        let { error } = await supabase
          .from("kelompok_penerima_manfaat")
          .insert(fullPayload);
        if (error && (error.code === "PGRST204" || error.message?.includes("column"))) {
          const retry = await supabase
            .from("kelompok_penerima_manfaat")
            .insert(basePayload);
          error = retry.error;
        }
        if (!error) inserted++;
      }
    }

    return NextResponse.json({
      status: "success",
      message: `Sinkronisasi Dapur Online selesai: ${inserted} ditambahkan, ${updated} diperbarui.`,
      data: { inserted, updated, total: units.length },
    });
  } catch (error: unknown) {
    const msg = (error as { message?: string })?.message;
    console.error("POST /api/kelompok-penerima-manfaat/sync-dapur-online error:", error);
    return NextResponse.json(
      { status: "error", message: msg || "Gagal menyinkronkan data Dapur Online." },
      { status: 500 }
    );
  }
}
