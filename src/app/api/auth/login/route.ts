import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { normalizePermissions } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const DEFAULT_BOOTSTRAP_EMAIL = "admin@mbg-sppg.go.id";
const DEFAULT_BOOTSTRAP_PASS = "admin123";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const rememberDevice = body.rememberDevice !== false;
    const sessionTtlMs = rememberDevice
      ? 1000 * 60 * 60 * 24 * 30 // 30 days
      : 1000 * 60 * 60 * 24; // 24h token exp with browser-session cookie
    const cookieOpts = {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      ...(rememberDevice ? { maxAge: 60 * 60 * 24 * 30 } : {}),
    };

    if (!email || !password) {
      return NextResponse.json(
        { status: "error", message: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    let userRecord: {
      id: string;
      nama_lengkap: string;
      email: string;
      password_hash: string;
      role_name: string;
      role_id?: string | null;
      sppg_id: string | null;
      status: string;
    } | null = null;

    const { data: foundUser, error: userErr } = await supabase
      .from("mbg_users")
      .select("id, nama_lengkap, email, password_hash, role_name, role_id, sppg_id, status")
      .eq("email", email)
      .maybeSingle();

    if (!userErr && foundUser) {
      userRecord = foundUser;
    } else if (!userErr && !foundUser && email === DEFAULT_BOOTSTRAP_EMAIL) {
      // Check if table is empty; if so, seed default Admin user
      const { count } = await supabase
        .from("mbg_users")
        .select("id", { count: "exact", head: true });

      if ((count || 0) === 0 && password === DEFAULT_BOOTSTRAP_PASS) {
        const { data: sppg } = await supabase
          .from("sppg_data")
          .select("id")
          .limit(1)
          .maybeSingle();

        const { data: seeded } = await supabase
          .from("mbg_users")
          .insert({
            nama_lengkap: "Admin SPPG",
            email: DEFAULT_BOOTSTRAP_EMAIL,
            password_hash: hashPassword(DEFAULT_BOOTSTRAP_PASS),
            role_name: "Super Admin",
            sppg_id: sppg?.id || null,
            status: "Aktif",
          })
          .select("id, nama_lengkap, email, password_hash, role_name, sppg_id, status")
          .single();

        if (seeded) userRecord = seeded;
      }
    } else if (userErr && email === DEFAULT_BOOTSTRAP_EMAIL && password === DEFAULT_BOOTSTRAP_PASS) {
      // Fallback if mbg_users table has not been migrated in Supabase yet
      const token = signSessionToken(
        {
          id: "bootstrap-admin",
          nama_lengkap: "Admin SPPG",
          email: DEFAULT_BOOTSTRAP_EMAIL,
          role_name: "Super Admin",
          sppg_id: null,
          permissions: ["*"],
        },
        sessionTtlMs
      );
      const res = NextResponse.json({
        status: "success",
        user: {
          id: "bootstrap-admin",
          nama_lengkap: "Admin SPPG",
          email: DEFAULT_BOOTSTRAP_EMAIL,
          role_name: "Super Admin",
        },
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, cookieOpts);
      return res;
    }

    if (!userRecord) {
      return NextResponse.json(
        { status: "error", message: "Email atau password tidak valid." },
        { status: 401 }
      );
    }

    if (userRecord.status && userRecord.status !== "Aktif") {
      return NextResponse.json(
        { status: "error", message: "Akun Anda berstatus nonaktif. Hubungi Admin SPPG." },
        { status: 403 }
      );
    }

    if (!verifyPassword(password, userRecord.password_hash)) {
      return NextResponse.json(
        { status: "error", message: "Email atau password tidak valid." },
        { status: 401 }
      );
    }

    // Resolve real role permissions from mbg_roles
    let rolePermsRaw: unknown = null;
    if (userRecord.role_id) {
      const { data: roleRow } = await supabase
        .from("mbg_roles")
        .select("permissions")
        .eq("id", userRecord.role_id)
        .maybeSingle();
      if (roleRow?.permissions) rolePermsRaw = roleRow.permissions;
    }
    if (!rolePermsRaw && userRecord.role_name) {
      const { data: roleRow } = await supabase
        .from("mbg_roles")
        .select("permissions")
        .ilike("nama_role", userRecord.role_name.trim())
        .maybeSingle();
      if (roleRow?.permissions) rolePermsRaw = roleRow.permissions;
    }

    const resolvedPermissions = normalizePermissions(rolePermsRaw, userRecord.role_name);

    const token = signSessionToken(
      {
        id: userRecord.id,
        nama_lengkap: userRecord.nama_lengkap,
        email: userRecord.email,
        role_name: userRecord.role_name || "Relawan",
        sppg_id: userRecord.sppg_id || null,
        permissions: resolvedPermissions,
      },
      sessionTtlMs
    );

    // Best-effort audit log
    await supabase.from("mbg_audit_logs").insert({
      user_id: userRecord.id,
      user_name: userRecord.nama_lengkap,
      action: "LOGIN",
      module: "Auth",
      detail: `Login berhasil (${userRecord.email}) — Role: ${userRecord.role_name || "Relawan"}`,
    });

    const res = NextResponse.json({
      status: "success",
      user: {
        id: userRecord.id,
        nama_lengkap: userRecord.nama_lengkap,
        email: userRecord.email,
        role_name: userRecord.role_name,
        sppg_id: userRecord.sppg_id,
        permissions: resolvedPermissions,
      },
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, cookieOpts);
    return res;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memproses login.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
