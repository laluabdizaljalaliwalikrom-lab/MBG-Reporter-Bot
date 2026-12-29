import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getServerSession, hashPassword, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ status: "error", message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { status: "error", message: "Password lama dan password baru wajib diisi." },
        { status: 400 }
      );
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { status: "error", message: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    const { data: userRow, error: fetchErr } = await supabase
      .from("mbg_users")
      .select("id, password_hash, nama_lengkap, email")
      .eq("id", session.id)
      .maybeSingle();

    if (fetchErr || !userRow) {
      return NextResponse.json(
        { status: "error", message: "Akun pengguna tidak ditemukan di database." },
        { status: 404 }
      );
    }

    if (!verifyPassword(currentPassword, userRow.password_hash)) {
      return NextResponse.json(
        { status: "error", message: "Password saat ini tidak sesuai." },
        { status: 400 }
      );
    }

    const { error: updErr } = await supabase
      .from("mbg_users")
      .update({
        password_hash: hashPassword(newPassword),
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id);

    if (updErr) throw updErr;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session.id,
      user_name: session.nama_lengkap,
      action: "CHANGE_PASSWORD",
      module: "Auth",
      detail: `Pengguna mengganti password mandiri (${session.email})`,
    });

    return NextResponse.json({
      status: "success",
      message: "Password berhasil diperbarui.",
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mengganti password.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
