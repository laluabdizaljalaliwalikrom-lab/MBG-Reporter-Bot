import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  decodePasswordResetToken,
  hashPassword,
  verifyPasswordResetToken,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const token = String(body.token || "").trim();
    const newPassword = String(body.newPassword || "");

    if (!token || !newPassword) {
      return NextResponse.json(
        { status: "error", message: "Token dan password baru wajib diisi." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { status: "error", message: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    const decoded = decodePasswordResetToken(token);
    if (!decoded) {
      return NextResponse.json(
        {
          status: "error",
          message: "Tautan reset password tidak valid atau sudah kedaluwarsa (maks. 30 menit).",
        },
        { status: 400 }
      );
    }

    const { data: userRow, error: fetchErr } = await supabase
      .from("mbg_users")
      .select("id, nama_lengkap, email, password_hash, status")
      .eq("id", decoded.uid)
      .maybeSingle();

    if (fetchErr || !userRow) {
      return NextResponse.json(
        { status: "error", message: "Akun tidak ditemukan." },
        { status: 404 }
      );
    }

    if (userRow.status && userRow.status !== "Aktif") {
      return NextResponse.json(
        { status: "error", message: "Akun ini berstatus nonaktif. Hubungi Admin." },
        { status: 403 }
      );
    }

    const verified = verifyPasswordResetToken(token, userRow.password_hash);
    if (!verified) {
      return NextResponse.json(
        {
          status: "error",
          message:
            "Tautan reset password sudah tidak berlaku atau telah digunakan sebelumnya. Silakan minta tautan baru.",
        },
        { status: 400 }
      );
    }

    const { error: updErr } = await supabase
      .from("mbg_users")
      .update({
        password_hash: hashPassword(newPassword),
        updated_at: new Date().toISOString(),
      })
      .eq("id", userRow.id);

    if (updErr) throw updErr;

    await supabase.from("mbg_audit_logs").insert({
      user_id: userRow.id,
      user_name: userRow.nama_lengkap,
      action: "RESET_PASSWORD",
      module: "Auth",
      detail: `Reset password berhasil melalui tautan email (${userRow.email})`,
    });

    return NextResponse.json({
      status: "success",
      message: "Password berhasil diatur ulang! Silakan masuk dengan password baru Anda.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal mengatur ulang password.";
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
