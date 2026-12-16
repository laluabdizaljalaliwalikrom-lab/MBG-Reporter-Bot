import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface ExtendedProfile {
  sppg_code?: string;
  domain?: string;
  yayasan_name?: string;
  yayasan_leader?: string;
  bank_account_no?: string;
  akuntan?: string;
  ahli_gizi?: string;
  address_street?: string;
  address_village_type?: string;
  address_village?: string;
  address_district?: string;
  address_city_type?: string;
  address_city?: string;
  address_province?: string;
  address_postal_code?: string;
  latitude?: number;
  longitude?: number;
  geofence_radius?: number;
  gdrive_lpdh_folder_url?: string;
  gdrive_lpdh_folder_id?: string;
}

function extractExtendedProfile(body: Record<string, unknown>): ExtendedProfile {
  return {
    sppg_code: String(body.sppg_code || "").trim(),
    domain: String(body.domain || "").trim(),
    yayasan_name: String(body.yayasan_name || "").trim(),
    yayasan_leader: String(body.yayasan_leader || "").trim(),
    bank_account_no: String(body.bank_account_no || "").trim(),
    akuntan: String(body.akuntan || "").trim(),
    ahli_gizi: String(body.ahli_gizi || body.pengawas_gizi || "").trim(),
    address_street: String(body.address_street || "").trim(),
    address_village_type: String(body.address_village_type || "Desa").trim(),
    address_village: String(body.address_village || "").trim(),
    address_district: String(body.address_district || "").trim(),
    address_city_type: String(body.address_city_type || "Kabupaten").trim(),
    address_city: String(body.address_city || "").trim(),
    address_province: String(body.address_province || "").trim(),
    address_postal_code: String(body.address_postal_code || "").trim(),
    latitude: body.latitude !== undefined && body.latitude !== "" ? Number(body.latitude) : undefined,
    longitude: body.longitude !== undefined && body.longitude !== "" ? Number(body.longitude) : undefined,
    geofence_radius: body.geofence_radius !== undefined ? Number(body.geofence_radius) || 40 : 40,
    gdrive_lpdh_folder_url: String(body.gdrive_lpdh_folder_url || "").trim(),
    gdrive_lpdh_folder_id: String(body.gdrive_lpdh_folder_id || "").trim(),
  };
}

async function saveExtendedProfile(id: string, profile: ExtendedProfile) {
  await supabase
    .from("system_settings")
    .upsert({ key: `sppg_profile_${id}`, value: JSON.stringify(profile) }, { onConflict: "key" });
}

export async function GET() {
  try {
    const [{ data, error }, { data: settings }] = await Promise.all([
      supabase.from("sppg_data").select("*").order("nama_sppg", { ascending: true }),
      supabase.from("system_settings").select("key, value").like("key", "sppg_profile_%"),
    ]);

    if (error) throw error;

    const profileMap = new Map<string, ExtendedProfile>();
    for (const s of settings || []) {
      const id = String(s.key).replace("sppg_profile_", "");
      try {
        profileMap.set(id, JSON.parse(String(s.value || "{}")));
      } catch {
        // ignore invalid JSON
      }
    }

    const merged = (data || []).map((row) => ({
      ...(profileMap.get(String(row.id)) || {}),
      ...row,
      ...(profileMap.get(String(row.id)) || {}),
    }));

    return NextResponse.json({ status: "success", data: merged });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal mengambil data SPPG.";
    console.error("GET /api/sppg error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const nama_sppg = String(body.nama_sppg || "").trim();
    if (!nama_sppg) {
      return NextResponse.json({ status: "error", message: "Nama SPPG wajib diisi." }, { status: 400 });
    }

    const basePayload = {
      nama_sppg,
      porsi_kecil: Number(body.porsi_kecil || 0),
      porsi_besar: Number(body.porsi_besar || 0),
      balita: Number(body.balita || 0),
      bumil: Number(body.bumil || 0),
      busui: Number(body.busui || 0),
      kepala_sppg: String(body.kepala_sppg || "").trim(),
      pengawas_gizi: String(body.pengawas_gizi || body.ahli_gizi || "").trim(),
      kontak_pengaduan: String(body.kontak_pengaduan || "").trim(),
      tiktok: String(body.tiktok || "").trim(),
      instagram: String(body.instagram || "").trim(),
      sub_wilayah: String(body.sub_wilayah || "").trim(),
    };

    let { data, error } = await supabase.from("sppg_data").insert(basePayload).select().single();

    if (error && error.message?.includes("schema cache")) {
      const minimal = {
        nama_sppg: basePayload.nama_sppg,
        porsi_kecil: basePayload.porsi_kecil,
        porsi_besar: basePayload.porsi_besar,
        balita: basePayload.balita,
        bumil: basePayload.bumil,
        busui: basePayload.busui,
        kepala_sppg: basePayload.kepala_sppg,
        pengawas_gizi: basePayload.pengawas_gizi,
      };
      const retry = await supabase.from("sppg_data").insert(minimal).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ status: "error", message: "Nama SPPG ini sudah terdaftar." }, { status: 400 });
      }
      throw error;
    }

    const ext = extractExtendedProfile(body);
    if (data?.id) {
      await saveExtendedProfile(String(data.id), ext);
    }

    return NextResponse.json({ status: "success", data: { ...data, ...ext } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menambahkan data SPPG.";
    console.error("POST /api/sppg error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id || "").trim();
    const nama_sppg = String(body.nama_sppg || "").trim();

    if (!id) {
      return NextResponse.json({ status: "error", message: "ID SPPG wajib disertakan." }, { status: 400 });
    }
    if (!nama_sppg) {
      return NextResponse.json({ status: "error", message: "Nama SPPG wajib diisi." }, { status: 400 });
    }

    const basePayload = {
      nama_sppg,
      porsi_kecil: Number(body.porsi_kecil || 0),
      porsi_besar: Number(body.porsi_besar || 0),
      balita: Number(body.balita || 0),
      bumil: Number(body.bumil || 0),
      busui: Number(body.busui || 0),
      kepala_sppg: String(body.kepala_sppg || "").trim(),
      pengawas_gizi: String(body.pengawas_gizi || body.ahli_gizi || "").trim(),
      kontak_pengaduan: String(body.kontak_pengaduan || "").trim(),
      tiktok: String(body.tiktok || "").trim(),
      instagram: String(body.instagram || "").trim(),
      sub_wilayah: String(body.sub_wilayah || "").trim(),
    };

    let { data, error } = await supabase
      .from("sppg_data")
      .update(basePayload)
      .eq("id", id)
      .select()
      .single();

    if (error && error.message?.includes("schema cache")) {
      const minimal = {
        nama_sppg: basePayload.nama_sppg,
        porsi_kecil: basePayload.porsi_kecil,
        porsi_besar: basePayload.porsi_besar,
        balita: basePayload.balita,
        bumil: basePayload.bumil,
        busui: basePayload.busui,
        kepala_sppg: basePayload.kepala_sppg,
        pengawas_gizi: basePayload.pengawas_gizi,
      };
      const retry = await supabase.from("sppg_data").update(minimal).eq("id", id).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ status: "error", message: "Nama SPPG ini sudah terdaftar." }, { status: 400 });
      }
      throw error;
    }

    const ext = extractExtendedProfile(body);
    await saveExtendedProfile(id, ext);

    return NextResponse.json({ status: "success", data: { ...data, ...ext } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memperbarui data SPPG.";
    console.error("PUT /api/sppg error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ status: "error", message: "ID SPPG wajib disertakan." }, { status: 400 });
    }

    const { error } = await supabase.from("sppg_data").delete().eq("id", id);
    if (error) throw error;

    await supabase.from("system_settings").delete().eq("key", `sppg_profile_${id}`);

    return NextResponse.json({ status: "success", message: "Data SPPG berhasil dihapus." });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menghapus data SPPG.";
    console.error("DELETE /api/sppg error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
