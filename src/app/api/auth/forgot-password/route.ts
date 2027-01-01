import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { signPasswordResetToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

function resolveAppOrigin(request: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

function buildResetEmailHtml(nama: string, resetUrl: string): string {
  return `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Reset Password — MyGizi</title>
</head>
<body style="margin:0;padding:24px;background-color:#f4f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px 16px 32px;border-bottom:1px solid #f1f5f9;">
        <span style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#0f172a;">My<span style="color:#5d87ff;">Gizi</span></span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <h1 style="margin:0 0 12px 0;font-size:18px;font-weight:700;color:#0f172a;">Permintaan Reset Password</h1>
        <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#475569;">
          Halo <strong>${nama}</strong>, kami menerima permintaan untuk mengatur ulang password akun MyGizi Anda. Klik tombol di bawah ini untuk membuat password baru:
        </p>
        <div style="margin:24px 0;">
          <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background-color:#5d87ff;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
            Atur Ulang Password
          </a>
        </div>
        <p style="margin:0 0 12px 0;font-size:12px;line-height:1.6;color:#64748b;">
          Tautan ini berlaku selama <strong>30 menit</strong> dan hanya dapat digunakan satu kali. Jika tombol tidak berfungsi, salin tautan berikut ke browser Anda:
        </p>
        <p style="margin:0 0 20px 0;font-size:12px;word-break:break-all;color:#5d87ff;">${resetUrl}</p>
        <p style="margin:0;font-size:12px;color:#94a3b8;">
          Jika Anda tidak merasa meminta reset password, abaikan saja email ini — akun Anda tetap aman.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 32px;background:#f8fafc;border-top:1px solid #f1f5f9;font-size:11px;color:#94a3b8;text-align:center;">
        &copy; 2026 MyGizi &middot; Developed by tanpaharta007
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { status: "error", message: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    const genericSuccess = {
      status: "success",
      message:
        "Jika email tersebut terdaftar di MyGizi, kami telah mengirimkan tautan untuk mengatur ulang password. Silakan periksa kotak masuk atau folder spam Anda.",
    };

    const { data: userRow, error: userErr } = await supabase
      .from("mbg_users")
      .select("id, nama_lengkap, email, password_hash, status")
      .eq("email", email)
      .maybeSingle();

    if (userErr || !userRow || (userRow.status && userRow.status !== "Aktif")) {
      return NextResponse.json(genericSuccess);
    }

    const token = signPasswordResetToken(
      userRow.id,
      userRow.email,
      userRow.password_hash
    );
    const origin = resolveAppOrigin(request);
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "MyGizi <onboarding@resend.dev>";

    if (resendApiKey) {
      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [userRow.email],
          subject: "Reset Password Akun MyGizi",
          html: buildResetEmailHtml(userRow.nama_lengkap || "Pengguna", resetUrl),
        }),
      });

      if (!emailRes.ok) {
        const errText = await emailRes.text();
        console.error("Resend email error:", emailRes.status, errText);
        return NextResponse.json(
          {
            status: "error",
            message: "Gagal mengirim email reset password. Periksa konfigurasi Resend.",
          },
          { status: 500 }
        );
      }
    } else {
      console.warn(
        `[MyGizi Forgot Password] RESEND_API_KEY belum diset. Reset URL untuk ${userRow.email}: ${resetUrl}`
      );
    }

    return NextResponse.json(genericSuccess);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses permintaan reset password.";
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
