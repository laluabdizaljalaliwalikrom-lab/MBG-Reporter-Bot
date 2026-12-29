import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_roles")
      .select("*")
      .order("nama_role", { ascending: true });

    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat role.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nama_role, deskripsi = "", permissions = [] } = body;
    if (!nama_role) {
      return NextResponse.json({ status: "error", message: "Nama role wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_roles")
      .insert({
        nama_role: String(nama_role).trim(),
        deskripsi: String(deskripsi || "").trim(),
        permissions: Array.isArray(permissions) ? permissions : [],
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menambah role.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, nama_role, deskripsi = "", permissions = [] } = body;
    if (!id || !nama_role) {
      return NextResponse.json({ status: "error", message: "ID dan nama role wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_roles")
      .update({
        nama_role: String(nama_role).trim(),
        deskripsi: String(deskripsi || "").trim(),
        permissions: Array.isArray(permissions) ? permissions : [],
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui role.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ status: "error", message: "ID wajib diisi." }, { status: 400 });

    const { data: roleRow } = await supabase
      .from("mbg_roles")
      .select("nama_role")
      .eq("id", id)
      .maybeSingle();

    if (roleRow?.nama_role?.toLowerCase().includes("super admin")) {
      return NextResponse.json(
        { status: "error", message: "Role Super Admin tidak boleh dihapus." },
        { status: 400 }
      );
    }

    const { count } = await supabase
      .from("mbg_users")
      .select("id", { count: "exact", head: true })
      .or(`role_id.eq.${id}${roleRow?.nama_role ? `,role_name.eq.${roleRow.nama_role}` : ""}`);

    if ((count || 0) > 0) {
      return NextResponse.json(
        { status: "error", message: `Role masih digunakan oleh ${count} pengguna. Pindahkan role mereka terlebih dahulu.` },
        { status: 400 }
      );
    }

    const { error } = await supabase.from("mbg_roles").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "success", message: "Role dihapus." });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus role.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
