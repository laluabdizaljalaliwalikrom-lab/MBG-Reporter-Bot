import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getServerSession, hashPassword } from "@/lib/auth";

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
    const session = await getServerSession();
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

    await supabase.from("mbg_audit_logs").insert({
      user_id: session?.id || null,
      user_name: session?.nama_lengkap || "Admin",
      action: "CREATE_USER",
      module: "Sistem",
      detail: `Tambah pengguna ${data.nama_lengkap} (${data.email}) — Role: ${data.role_name}`,
    });

    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menambah user.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession();
    const body = await request.json();

    // Quick action: toggle status
    if (body.action === "toggle_status") {
      const { id, status } = body;
      if (!id || !status) {
        return NextResponse.json({ status: "error", message: "ID dan status wajib diisi." }, { status: 400 });
      }
      if (session && session.id === id && status !== "Aktif") {
        return NextResponse.json(
          { status: "error", message: "Tidak dapat menonaktifkan akun Anda sendiri." },
          { status: 400 }
        );
      }
      const { data, error } = await supabase
        .from("mbg_users")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id, created_at, sppg_id, position_id, role_id, nama_lengkap, email, telepon, nik, role_name, status")
        .single();
      if (error) throw error;

      await supabase.from("mbg_audit_logs").insert({
        user_id: session?.id || null,
        user_name: session?.nama_lengkap || "Admin",
        action: "TOGGLE_USER_STATUS",
        module: "Sistem",
        detail: `Status ${data.nama_lengkap} diubah ke ${status}`,
      });
      return NextResponse.json({ status: "success", data });
    }

    // Quick action: admin reset password
    if (body.action === "reset_password") {
      const { id, password } = body;
      if (!id || !password || String(password).length < 6) {
        return NextResponse.json(
          { status: "error", message: "Password baru minimal 6 karakter." },
          { status: 400 }
        );
      }
      const { data, error } = await supabase
        .from("mbg_users")
        .update({
          password_hash: hashPassword(String(password)),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("id, nama_lengkap, email")
        .single();
      if (error) throw error;

      await supabase.from("mbg_audit_logs").insert({
        user_id: session?.id || null,
        user_name: session?.nama_lengkap || "Admin",
        action: "RESET_PASSWORD",
        module: "Sistem",
        detail: `Reset password untuk ${data.nama_lengkap} (${data.email})`,
      });
      return NextResponse.json({ status: "success", message: `Password ${data.nama_lengkap} berhasil direset.` });
    }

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

    if (session && session.id === id && status !== "Aktif") {
      return NextResponse.json(
        { status: "error", message: "Tidak dapat menonaktifkan akun Anda sendiri." },
        { status: 400 }
      );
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

    await supabase.from("mbg_audit_logs").insert({
      user_id: session?.id || null,
      user_name: session?.nama_lengkap || "Admin",
      action: "UPDATE_USER",
      module: "Sistem",
      detail: `Perbarui pengguna ${data.nama_lengkap} — Role: ${data.role_name}, Status: ${data.status}`,
    });

    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui user.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });

    if (session && session.id === id) {
      return NextResponse.json(
        { status: "error", message: "Tidak dapat menghapus akun yang sedang digunakan login." },
        { status: 400 }
      );
    }

    const { data: target } = await supabase
      .from("mbg_users")
      .select("nama_lengkap, email")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("mbg_users").delete().eq("id", id);
    if (error) throw error;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session?.id || null,
      user_name: session?.nama_lengkap || "Admin",
      action: "DELETE_USER",
      module: "Sistem",
      detail: `Hapus pengguna ${target?.nama_lengkap || id} (${target?.email || ""})`,
    });

    return NextResponse.json({ status: "success", message: "User dihapus." });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus user.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
