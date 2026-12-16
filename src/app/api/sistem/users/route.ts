import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_users")
      .select("id, created_at, sppg_id, position_id, role_id, nama_lengkap, email, telepon, nik, role_name, status")
      .order("nama_lengkap", { ascending: true });

    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat data user/relawan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      sppg_id = null,
      position_id = null,
      role_id = null,
      nama_lengkap,
      email,
      password,
      telepon = "",
      nik = "",
      role_name = "Relawan",
      status = "Aktif",
    } = body;

    if (!nama_lengkap || !email || !password) {
      return NextResponse.json(
        { status: "error", message: "Nama lengkap, email, dan password wajib diisi." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("mbg_users")
      .insert({
        sppg_id: sppg_id || null,
        position_id: position_id || null,
        role_id: role_id || null,
        nama_lengkap: String(nama_lengkap).trim(),
        email: String(email).trim().toLowerCase(),
        password_hash: hashPassword(String(password)),
        telepon: String(telepon || "").trim(),
        nik: String(nik || "").trim(),
        role_name: String(role_name || "Relawan").trim(),
        status,
      })
      .select("id, created_at, sppg_id, position_id, role_id, nama_lengkap, email, telepon, nik, role_name, status")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ status: "error", message: "Email sudah terdaftar." }, { status: 400 });
      }
      throw error;
    }

    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menambah user.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      sppg_id = null,
      position_id = null,
      role_id = null,
      nama_lengkap,
      email,
      password,
      telepon = "",
      nik = "",
      role_name = "Relawan",
      status = "Aktif",
    } = body;

    if (!id || !nama_lengkap || !email) {
      return NextResponse.json({ status: "error", message: "ID, nama, dan email wajib diisi." }, { status: 400 });
    }

    const updatePayload: Record<string, unknown> = {
      sppg_id: sppg_id || null,
      position_id: position_id || null,
      role_id: role_id || null,
      nama_lengkap: String(nama_lengkap).trim(),
      email: String(email).trim().toLowerCase(),
      telepon: String(telepon || "").trim(),
      nik: String(nik || "").trim(),
      role_name: String(role_name || "Relawan").trim(),
      status,
      updated_at: new Date().toISOString(),
    };

    if (password && String(password).trim()) {
      updatePayload.password_hash = hashPassword(String(password));
    }

    const { data, error } = await supabase
      .from("mbg_users")
      .update(updatePayload)
      .eq("id", id)
      .select("id, created_at, sppg_id, position_id, role_id, nama_lengkap, email, telepon, nik, role_name, status")
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui user.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });
    const { error } = await supabase.from("mbg_users").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success", message: "User dihapus." });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus user.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
