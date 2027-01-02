import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { executeConfirmedCopilotAction } from "@/lib/copilot-tools";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { status: "error", message: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const token = String(body.token || "").trim();
    if (!token) {
      return NextResponse.json(
        { status: "error", message: "Token konfirmasi tidak ditemukan." },
        { status: 400 }
      );
    }

    const result = await executeConfirmedCopilotAction(token, session);
    if (!result.ok) {
      return NextResponse.json(
        { status: "error", message: result.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      status: "success",
      message: result.message,
      data: {
        clientActions: result.clientActions,
      },
    });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Gagal mengeksekusi aksi konfirmasi.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
