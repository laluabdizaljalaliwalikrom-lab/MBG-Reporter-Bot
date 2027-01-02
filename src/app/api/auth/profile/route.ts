import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  getServerSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { status: "error", message: "Unauthorized." },
        { status: 401 }
      );
    }

    const { data: userRow, error: userErr } = await supabase
      .from("mbg_users")
      .select(
        "id, nama_lengkap, email, telepon, nik, role_name, status, position_id, sppg_id, created_at, updated_at"
      )
      .eq("id", session.id)
      .maybeSingle();

    if (userErr) throw userErr;

    if (!userRow) {
      return NextResponse.json({
        status: "success",
        data: {
          id: session.id,
          nama_lengkap: session.nama_lengkap,
          email: session.email,
          telepon: "",
          nik: "",
          role_name: session.role_name,
          status: "Aktif",
          created_at: null,
          updated_at: null,
          permissions: session.permissions || ["*"],
          position: null,
          recent_activities: [],
          is_bootstrap: true,
        },
      });
    }

    const [positionRes, logsRes] = await Promise.all([
      userRow.position_id
        ? supabase
            .from("mbg_positions")
            .select("id, nama_jabatan, tarif_harian, kategori")
            .eq("id", userRow.position_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("mbg_audit_logs")
        .select("id, created_at, action, module, detail")
        .eq("user_id", session.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    return NextResponse.json({
      status: "success",
      data: {
        id: userRow.id,
        nama_lengkap: userRow.nama_lengkap,
        email: userRow.email,
        telepon: userRow.telepon || "",
        nik: userRow.nik || "",
        role_name: userRow.role_name || session.role_name,
        status: userRow.status || "Aktif",
        created_at: userRow.created_at,
        updated_at: userRow.updated_at,
        permissions: session.permissions || [],
        position: positionRes.data || null,
        recent_activities: logsRes.data || [],
        is_bootstrap: false,
      },
    });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Gagal memuat profil pengguna.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { status: "error", message: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const namaLengkap = String(body.nama_lengkap || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const telepon = String(body.telepon || "").trim();
    const nik = String(body.nik || "").trim();

    if (namaLengkap.length < 2) {
      return NextResponse.json(
        { status: "error", message: "Nama lengkap minimal 2 karakter." },
        { status: 400 }
      );
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { status: "error", message: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }

    const { data: existingUser, error: fetchErr } = await supabase
      .from("mbg_users")
      .select("id, email, nama_lengkap")
      .eq("id", session.id)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existingUser) {
      return NextResponse.json(
        {
          status: "error",
          message:
            "Akun bootstrap belum terdaftar di tabel pengguna sehingga tidak dapat diubah dari halaman profil.",
        },
        { status: 400 }
      );
    }

    if (email !== (existingUser.email || "").toLowerCase()) {
      const { data: dupUser } = await supabase
        .from("mbg_users")
        .select("id")
        .ilike("email", email)
        .neq("id", session.id)
        .maybeSingle();

      if (dupUser) {
        return NextResponse.json(
          {
            status: "error",
            message: "Alamat email tersebut sudah digunakan oleh akun lain.",
          },
          { status: 409 }
        );
      }
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updErr } = await supabase
      .from("mbg_users")
      .update({
        nama_lengkap: namaLengkap,
        email,
        telepon,
        nik,
        updated_at: nowIso,
      })
      .eq("id", session.id)
      .select("id, nama_lengkap, email, telepon, nik, role_name, status, updated_at")
      .single();

    if (updErr) throw updErr;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session.id,
      user_name: namaLengkap,
      action: "UPDATE_PROFILE",
      module: "Profil",
      detail: `Memperbarui profil mandiri (${email})`,
    });

    const remainingMs = Math.max(
      session.exp - Date.now(),
      1000 * 60 * 60 * 24 * 7
    );
    const refreshedToken = signSessionToken(
      {
        id: session.id,
        nama_lengkap: updated.nama_lengkap,
        email: updated.email,
        role_name: session.role_name,
        sppg_id: session.sppg_id,
        permissions: session.permissions,
      },
      remainingMs
    );

    const response = NextResponse.json({
      status: "success",
      message: "Profil berhasil diperbarui.",
      data: updated,
    });

    response.cookies.set(SESSION_COOKIE_NAME, refreshedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(remainingMs / 1000),
    });

    return response;
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Gagal memperbarui profil.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
