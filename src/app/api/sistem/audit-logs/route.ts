import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      if (error.code === "42P01" || error.message?.includes("does not exist")) {
        return NextResponse.json({ status: "success", data: [], needsMigration: true });
      }
      throw error;
    }
    return NextResponse.json({ status: "success", data: data || [] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memuat audit log.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user_id = null, user_name = "System", action, module, detail = "" } = body;
    if (!action || !module) {
      return NextResponse.json({ status: "error", message: "Action dan module wajib diisi." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("mbg_audit_logs")
      .insert({ user_id, user_name, action, module, detail })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ status: "success", data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mencatat audit log.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
