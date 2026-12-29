import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface RawLpbpDay {
  period_id: number;
  period_name?: string;
  date: string;
  formatted_date?: string;
  subtotal?: number;
  items?: Array<{
    no?: number;
    nama_barang?: string;
    penyuplai?: string;
    satuan?: string;
    volume?: number;
    harga_satuan?: number;
    total?: number;
  }>;
}

interface RawOrganoleptik {
  id?: number;
  period_name?: string;
  query_date?: string;
  date?: string;
  pemeriksa?: string;
  tempat_pemeriksaan?: string;
  nama_tempat_pemeriksa?: string;
  waktu_pemeriksaan?: string;
  kesimpulan?: string;
  items?: Array<{
    nama_makanan?: string;
    rasa?: string;
    warna?: string;
    aroma?: string;
    tekstur?: string;
    tahap?: string;
    keterangan?: string;
  }>;
}

function mapScoreLabel(val?: string): string {
  const n = Number(val);
  if (n >= 5) return "Sangat Baik (5/5)";
  if (n === 4) return "Baik (4/5)";
  if (n === 3) return "Cukup (3/5)";
  if (n > 0) return `Kurang (${n}/5)`;
  return val || "Baik";
}

export async function POST() {
  try {
    const filePath = path.join(process.cwd(), "src", "data", "dapur_online_operasional.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { status: "error", message: "Snapshot operasional Dapur Online tidak ditemukan." },
        { status: 404 }
      );
    }

    const snapshot = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      lpbp_days: RawLpbpDay[];
      organoleptik: RawOrganoleptik[];
    };

    const { data: sppgRows } = await supabase.from("sppg_data").select("id, pengawas_gizi").limit(1);
    const sppgId: string | null = sppgRows?.[0]?.id || null;
    const defaultPenerima = sppgRows?.[0]?.pengawas_gizi || "Putri Dwi Anggraini, A.Md., Gz";

    // 1. Import LPBP (deduplicated by nomor_lpbp)
    const { data: existingLpbp } = await supabase.from("mbg_lpbp").select("nomor_lpbp");
    const lpbpNums = new Set(
      (existingLpbp || []).map((r) => String(r.nomor_lpbp || "").toLowerCase().trim())
    );

    const lpbpToInsert = [];
    for (const day of snapshot.lpbp_days || []) {
      const tgl = String(day.date || "").slice(0, 10);
      if (!tgl) continue;
      const nomorLpbp = `LPBP/DO/${tgl.replace(/-/g, "")}`;
      if (lpbpNums.has(nomorLpbp.toLowerCase())) continue;
      lpbpNums.add(nomorLpbp.toLowerCase());

      const suppliers = Array.from(
        new Set((day.items || []).map((it) => (it.penyuplai || "").trim()).filter(Boolean))
      );
      const supplierStr = suppliers.join(", ") || "Ud Bintang Rinjani";

      const items = (day.items || []).map((it, idx) => ({
        no: it.no || idx + 1,
        nama_barang: String(it.nama_barang || "-").trim(),
        penyuplai: String(it.penyuplai || supplierStr).trim(),
        satuan: String(it.satuan || "PCS").trim(),
        volume: Number(it.volume || 0),
        harga_satuan: Number(it.harga_satuan || 0),
        total: Number(it.total || 0),
      }));

      const totalNilai = Number(day.subtotal || items.reduce((s, it) => s + it.total, 0));

      lpbpToInsert.push({
        sppg_id: sppgId,
        po_id: null,
        tanggal: tgl,
        nomor_lpbp: nomorLpbp,
        supplier: supplierStr,
        items,
        total_nilai: totalNilai,
        status: "Diterima",
        penerima: defaultPenerima,
        catatan: `Dapur Online (${day.period_name || tgl})`,
      });
    }

    let lpbpInserted = 0;
    const CHUNK = 50;
    for (let i = 0; i < lpbpToInsert.length; i += CHUNK) {
      const chunk = lpbpToInsert.slice(i, i + CHUNK);
      const { error } = await supabase.from("mbg_lpbp").insert(chunk);
      if (error) throw error;
      lpbpInserted += chunk.length;
    }

    // 2. Import Uji Organoleptik (deduplicated by tanggal + nama_menu)
    const { data: existingOrg } = await supabase
      .from("mbg_organoleptik")
      .select("tanggal, nama_menu");
    const orgKeys = new Set(
      (existingOrg || []).map(
        (r) => `${String(r.tanggal || "").slice(0, 10)}|${String(r.nama_menu || "").toLowerCase().trim()}`
      )
    );

    const orgToInsert = [];
    for (const rec of snapshot.organoleptik || []) {
      const tgl = String(rec.query_date || rec.date || "").slice(0, 10);
      const items = rec.items && rec.items.length > 0 ? rec.items : [{ nama_makanan: "Menu Harian" }];
      for (const it of items) {
        const namaMenu = String(it.nama_makanan || "Menu Harian").trim();
        const k = `${tgl}|${namaMenu.toLowerCase()}`;
        if (orgKeys.has(k)) continue;
        orgKeys.add(k);

        orgToInsert.push({
          sppg_id: sppgId,
          tanggal: tgl,
          nama_menu: namaMenu,
          warna: mapScoreLabel(it.warna),
          aroma: mapScoreLabel(it.aroma),
          rasa: mapScoreLabel(it.rasa),
          tekstur: mapScoreLabel(it.tekstur),
          kelayakan: rec.kesimpulan === "Aman" ? "Layak" : rec.kesimpulan || "Layak",
          penguji: rec.pemeriksa || defaultPenerima,
          catatan: [
            it.tahap ? `Tahap: ${it.tahap}` : "",
            rec.waktu_pemeriksaan ? `Jam: ${rec.waktu_pemeriksaan}` : "",
            rec.tempat_pemeriksaan ? `Tempat: ${rec.tempat_pemeriksaan} ${rec.nama_tempat_pemeriksa || ""}`.trim() : "",
            it.keterangan || "",
          ]
            .filter(Boolean)
            .join(" • "),
        });
      }
    }

    let orgInserted = 0;
    if (orgToInsert.length > 0) {
      const { error } = await supabase.from("mbg_organoleptik").insert(orgToInsert);
      if (error) throw error;
      orgInserted = orgToInsert.length;
    }

    return NextResponse.json({
      status: "success",
      message: `Impor operasional Dapur Online selesai: +${lpbpInserted} LPBP harian, +${orgInserted} Uji Organoleptik.`,
      summary: { lpbpInserted, orgInserted },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mengimpor data operasional Dapur Online.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
