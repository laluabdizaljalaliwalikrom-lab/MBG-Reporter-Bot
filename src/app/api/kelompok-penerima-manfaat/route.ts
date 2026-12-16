import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const JENIS_VALID = [
  "PAUD/TK/RA",
  "SD/MI",
  "SMP/MTs",
  "SMA/MA/SMK",
  "Posyandu",
  "Sekolah",
  "PKBM",
  "PES",
  "Lainnya",
];

interface DapurOnlineMeta {
  jabatan_pic?: string;
  porsi_kecil?: number;
  porsi_besar?: number;
  guru?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
  lainnya?: number;
  dapur_online_id?: number | null;
  period_id?: number | null;
}

/** Parse optional JSON metadata fallback stored in catatan if DB migration has not been run yet */
function hydrateKelompokRow(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  const catatan = typeof row.catatan === "string" ? row.catatan : "";
  const marker = "[DO_META]";
  const idx = catatan.indexOf(marker);
  if (idx !== -1) {
    try {
      const meta = JSON.parse(catatan.slice(idx + marker.length)) as DapurOnlineMeta;
      out.jabatan_pic = out.jabatan_pic ?? meta.jabatan_pic ?? "";
      out.porsi_kecil = out.porsi_kecil ?? meta.porsi_kecil ?? 0;
      out.porsi_besar = out.porsi_besar ?? meta.porsi_besar ?? 0;
      out.guru = out.guru ?? meta.guru ?? 0;
      out.balita = out.balita ?? meta.balita ?? 0;
      out.bumil = out.bumil ?? meta.bumil ?? 0;
      out.busui = out.busui ?? meta.busui ?? 0;
      out.lainnya = out.lainnya ?? meta.lainnya ?? 0;
      out.dapur_online_id = out.dapur_online_id ?? meta.dapur_online_id ?? null;
      out.period_id = out.period_id ?? meta.period_id ?? null;
      out.catatan = catatan.slice(0, idx).trim();
    } catch {
      // ignore malformed meta
    }
  }
  return out;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sppgId = searchParams.get("sppg_id");
    const periodId = searchParams.get("period_id");

    let query = supabase.from("kelompok_penerima_manfaat").select("*");
    if (sppgId) query = query.eq("sppg_id", sppgId);
    const { data, error } = await query.order("nama_kelompok", { ascending: true });

    if (error) throw error;

    let periodMap: Record<string, Record<string, unknown>> = {};
    if (periodId) {
      const { data: stateRow } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", `kpm_period_state_${periodId}`)
        .maybeSingle();
      if (stateRow?.value) {
        try {
          periodMap = JSON.parse(String(stateRow.value)) as Record<string, Record<string, unknown>>;
        } catch {
          periodMap = {};
        }
      }
    }

    const hydrated = (data || []).map((row) => {
      const base = hydrateKelompokRow(row as Record<string, unknown>);
      const ov = periodMap[String(base.id || "")] || {};
      return {
        ...base,
        ...ov,
        is_active: ov.is_active !== undefined ? Boolean(ov.is_active) : true,
      };
    });
    return NextResponse.json({ status: "success", data: hydrated });
  } catch (error: unknown) {
    const msg = (error as { message?: string })?.message;
    console.error("GET /api/kelompok-penerima-manfaat error:", error);
    return NextResponse.json(
      { status: "error", message: msg || "Gagal mengambil data kelompok penerima manfaat." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      sppg_id = null,
      nama_kelompok,
      jenis = "SD/MI",
      kode = "",
      kategori = "",
      nama_kader = "",
      jabatan_pic = "",
      telepon = "",
      email = "",
      alamat = "",
      kontak = "",
      catatan = "",
      porsi_kecil = 0,
      porsi_besar = 0,
      guru = 0,
      balita = 0,
      bumil = 0,
      busui = 0,
      lainnya = 0,
      dapur_online_id = null,
      period_id = null,
    } = body;

    if (!nama_kelompok || !nama_kelompok.trim()) {
      return NextResponse.json({ status: "error", message: "Nama kelompok wajib diisi." }, { status: 400 });
    }
    if (!sppg_id) {
      return NextResponse.json({ status: "error", message: "SPPG wajib dipilih." }, { status: 400 });
    }
    if (!JENIS_VALID.includes(jenis)) {
      return NextResponse.json({ status: "error", message: "Jenis kelompok tidak valid." }, { status: 400 });
    }

    const basePayload = {
      sppg_id,
      nama_kelompok: nama_kelompok.trim(),
      jenis,
      kode: String(kode || "").trim(),
      kategori: String(kategori || jenis).trim(),
      nama_kader: String(nama_kader || "").trim(),
      telepon: String(telepon || "").trim(),
      email: String(email || "").trim(),
      alamat: String(alamat || "").trim(),
      kontak: String(kontak || "").trim(),
      catatan: String(catatan || "").trim(),
    };

    const fullPayload = {
      ...basePayload,
      jabatan_pic: String(jabatan_pic || "").trim(),
      porsi_kecil: Number(porsi_kecil) || 0,
      porsi_besar: Number(porsi_besar) || 0,
      guru: Number(guru) || 0,
      balita: Number(balita) || 0,
      bumil: Number(bumil) || 0,
      busui: Number(busui) || 0,
      lainnya: Number(lainnya) || 0,
      dapur_online_id: dapur_online_id ?? null,
      period_id: period_id ?? null,
    };

    let { data, error } = await supabase.from("kelompok_penerima_manfaat").insert(fullPayload).select().single();

    // Fallback if new columns haven't been migrated in Supabase yet
    if (error && (error.code === "PGRST204" || error.message?.includes("column"))) {
      const meta: DapurOnlineMeta = {
        jabatan_pic: fullPayload.jabatan_pic,
        porsi_kecil: fullPayload.porsi_kecil,
        porsi_besar: fullPayload.porsi_besar,
        guru: fullPayload.guru,
        balita: fullPayload.balita,
        bumil: fullPayload.bumil,
        busui: fullPayload.busui,
        lainnya: fullPayload.lainnya,
        dapur_online_id: fullPayload.dapur_online_id,
        period_id: fullPayload.period_id,
      };
      const fallbackPayload = {
        ...basePayload,
        catatan: `${basePayload.catatan} [DO_META]${JSON.stringify(meta)}`.trim(),
      };
      const retry = await supabase.from("kelompok_penerima_manfaat").insert(fallbackPayload).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ status: "error", message: "Nama kelompok ini sudah terdaftar di SPPG tersebut." }, { status: 400 });
      }
      throw error;
    }

    return NextResponse.json({ status: "success", data: hydrateKelompokRow(data as Record<string, unknown>) });
  } catch (error: unknown) {
    const msg = (error as { message?: string })?.message;
    console.error("POST /api/kelompok-penerima-manfaat error:", error);
    return NextResponse.json({ status: "error", message: msg || "Gagal menambahkan kelompok penerima manfaat." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      sppg_id = null,
      nama_kelompok,
      jenis = "SD/MI",
      kode = "",
      kategori = "",
      nama_kader = "",
      jabatan_pic = "",
      telepon = "",
      email = "",
      alamat = "",
      kontak = "",
      catatan = "",
      porsi_kecil = 0,
      porsi_besar = 0,
      guru = 0,
      balita = 0,
      bumil = 0,
      busui = 0,
      lainnya = 0,
      dapur_online_id = null,
      period_id = null,
    } = body;

    if (!id) return NextResponse.json({ status: "error", message: "ID kelompok wajib disertakan." }, { status: 400 });
    if (!nama_kelompok || !nama_kelompok.trim()) return NextResponse.json({ status: "error", message: "Nama kelompok wajib diisi." }, { status: 400 });
    if (!sppg_id) return NextResponse.json({ status: "error", message: "SPPG wajib dipilih." }, { status: 400 });
    if (!JENIS_VALID.includes(jenis)) return NextResponse.json({ status: "error", message: "Jenis kelompok tidak valid." }, { status: 400 });

    const basePayload = {
      sppg_id,
      nama_kelompok: nama_kelompok.trim(),
      jenis,
      kode: String(kode || "").trim(),
      kategori: String(kategori || jenis).trim(),
      nama_kader: String(nama_kader || "").trim(),
      telepon: String(telepon || "").trim(),
      email: String(email || "").trim(),
      alamat: String(alamat || "").trim(),
      kontak: String(kontak || "").trim(),
      catatan: String(catatan || "").trim(),
      updated_at: new Date().toISOString(),
    };

    const fullPayload = {
      ...basePayload,
      jabatan_pic: String(jabatan_pic || "").trim(),
      porsi_kecil: Number(porsi_kecil) || 0,
      porsi_besar: Number(porsi_besar) || 0,
      guru: Number(guru) || 0,
      balita: Number(balita) || 0,
      bumil: Number(bumil) || 0,
      busui: Number(busui) || 0,
      lainnya: Number(lainnya) || 0,
      dapur_online_id: dapur_online_id ?? null,
      period_id: period_id ?? null,
    };

    let { data, error } = await supabase.from("kelompok_penerima_manfaat").update(fullPayload).eq("id", id).select().single();

    if (error && (error.code === "PGRST204" || error.message?.includes("column"))) {
      const meta: DapurOnlineMeta = {
        jabatan_pic: fullPayload.jabatan_pic,
        porsi_kecil: fullPayload.porsi_kecil,
        porsi_besar: fullPayload.porsi_besar,
        guru: fullPayload.guru,
        balita: fullPayload.balita,
        bumil: fullPayload.bumil,
        busui: fullPayload.busui,
        lainnya: fullPayload.lainnya,
        dapur_online_id: fullPayload.dapur_online_id,
        period_id: fullPayload.period_id,
      };
      const fallbackPayload = {
        ...basePayload,
        catatan: `${basePayload.catatan} [DO_META]${JSON.stringify(meta)}`.trim(),
      };
      const retry = await supabase.from("kelompok_penerima_manfaat").update(fallbackPayload).eq("id", id).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ status: "error", message: "Nama kelompok ini sudah terdaftar di SPPG tersebut." }, { status: 400 });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: hydrateKelompokRow(data as Record<string, unknown>) });
  } catch (error: unknown) {
    const msg = (error as { message?: string })?.message;
    console.error("PUT /api/kelompok-penerima-manfaat error:", error);
    return NextResponse.json({ status: "error", message: msg || "Gagal memperbarui kelompok penerima manfaat." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID kelompok wajib disertakan." }, { status: 400 });
    const { error } = await supabase.from("kelompok_penerima_manfaat").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success", message: "Kelompok penerima manfaat berhasil dihapus." });
  } catch (error: unknown) {
    const msg = (error as { message?: string })?.message;
    console.error("DELETE /api/kelompok-penerima-manfaat error:", error);
    return NextResponse.json({ status: "error", message: msg || "Gagal menghapus kelompok penerima manfaat." }, { status: 500 });
  }
}
