import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const SENSITIVE_KEYS = new Set(["gemini_api_key"]);

function maskSecret(val: string | null): string | null {
  if (!val) return null;
  if (val.length <= 8) return "••••••••";
  return `${val.slice(0, 4)}••••••••${val.slice(-4)}`;
}

/** GET /api/settings?key=... — Read a setting value (masks sensitive keys) */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key");

  if (!key) {
    return NextResponse.json({ error: "Parameter 'key' diperlukan." }, { status: 400 });
  }

  try {
    const { data, error } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();

    if (error) {
      const msg = error.message || error.details || JSON.stringify(error);
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    const rawVal = data?.value ?? null;
    if (SENSITIVE_KEYS.has(key)) {
      return NextResponse.json({
        key,
        value: maskSecret(rawVal),
        configured: Boolean(rawVal),
      });
    }

    return NextResponse.json({ key, value: rawVal });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** POST /api/settings — Upsert a setting value (admin only for sensitive keys) */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { key?: string; value?: string };
    const { key, value } = body;

    if (!key || value === undefined || value === null) {
      return NextResponse.json({ error: "Field 'key' dan 'value' diperlukan." }, { status: 400 });
    }

    if (SENSITIVE_KEYS.has(key)) {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "Hanya Admin SPPG yang dapat mengubah kunci API." }, { status: 403 });
      }
      if (value.includes("••••")) {
        return NextResponse.json({ success: true, key, value, unchanged: true });
      }
    }

    const { error } = await supabase
      .from("system_settings")
      .upsert({ key, value }, { onConflict: "key" });

    if (error) {
      const msg = error.message || error.details || error.hint || JSON.stringify(error);
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      key,
      value: SENSITIVE_KEYS.has(key) ? maskSecret(value) : value,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
