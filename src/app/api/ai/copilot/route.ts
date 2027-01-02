import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import {
  callGeminiWithTools,
  type GeminiContent,
} from "@/lib/gemini-server";
import {
  executeCopilotTool,
  getAllowedToolDeclarations,
  getToolLabel,
  type CopilotActivePeriod,
  type CopilotClientAction,
  type CopilotPendingAction,
} from "@/lib/copilot-tools";
import type { DashboardTab } from "@/types/dashboard";

export const dynamic = "force-dynamic";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

const MAX_TOOL_STEPS = 5;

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
    const rawMessages: IncomingMessage[] = Array.isArray(body.messages)
      ? body.messages
      : [];
    const activeTab = (String(body.activeTab || "dashboard") || "dashboard") as DashboardTab;
    const activePeriod: CopilotActivePeriod | null =
      body.activePeriod && typeof body.activePeriod === "object"
        ? {
            id: String(body.activePeriod.id || ""),
            name: String(body.activePeriod.name || ""),
            start_date: String(body.activePeriod.start_date || ""),
            end_date: String(body.activePeriod.end_date || ""),
          }
        : null;
    const today =
      typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
        ? body.today
        : new Date().toISOString().slice(0, 10);

    const recentMessages = rawMessages
      .filter((m) => m && typeof m.content === "string" && m.content.trim())
      .slice(-12);

    if (recentMessages.length === 0) {
      return NextResponse.json(
        { status: "error", message: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const declarations = getAllowedToolDeclarations(session);

    const systemInstruction = [
      "Kamu adalah **MyGizi AI Copilot**, asisten cerdas terintegrasi di aplikasi ERP dapur & gizi MyGizi.",
      `Pengguna aktif: ${session.nama_lengkap} (Role: ${session.role_name}).`,
      `Tanggal hari ini: ${today}.`,
      `Menu yang sedang dibuka pengguna: ${activeTab}.`,
      `Periode operasional aktif: ${
        activePeriod
          ? `${activePeriod.name} (${activePeriod.start_date} s/d ${activePeriod.end_date})`
          : "Belum dipilih / Semua Periode"
      }.`,
      "",
      "ATURAN PENTING:",
      "1. Jawab selalu dalam Bahasa Indonesia yang ringkas, jelas, profesional, dan langsung membantu pekerjaan pengguna.",
      "2. WAJIB gunakan tool yang tersedia untuk membaca data nyata, membuka menu, atau menyiapkan aksi mutasi. JANGAN mengarang angka keuangan, stok, atau jumlah porsi.",
      "3. Patuhi hak akses (RBAC): kamu hanya memiliki tool sesuai peran pengguna. Jika pengguna meminta akses/data di luar izinnya, jelaskan dengan sopan bahwa peran akunnya belum memiliki izin modul tersebut.",
      "4. Untuk aksi yang mengubah data (catat transaksi, ubah penerima harian, tandai hari libur, opname stok), panggil tool `propose_*` agar sistem menampilkan Kartu Konfirmasi. Jangan bilang data sudah tersimpan sebelum pengguna klik tombol 'Setujui & Jalankan'.",
      "5. Format angka Rupiah dengan pemisah titik (contoh: Rp1.250.000) dan gunakan bullet point / bold agar mudah dibaca di panel chat ramping.",
    ].join("\n");

    const contents: GeminiContent[] = recentMessages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const clientActions: CopilotClientAction[] = [];
    const toolTrace: string[] = [];
    let pendingAction: CopilotPendingAction | null = null;
    let finalReply = "";
    let usedModel = "";

    for (let step = 0; step < MAX_TOOL_STEPS; step++) {
      const res = await callGeminiWithTools({
        systemInstruction,
        contents,
        declarations,
        temperature: 0.25,
        preferFast: true,
        disableThinking: true,
        maxOutputTokens: 1024,
      });

      usedModel = res.model;

      if (res.functionCalls.length === 0) {
        finalReply = res.text;
        break;
      }

      // Echo exact model parts (preserves thoughtSignature for Gemini 3+)
      contents.push({
        role: "model",
        parts: res.rawModelParts,
      });

      // Execute all requested tools in parallel for minimum latency
      const execResults = await Promise.all(
        res.functionCalls.map(async (call) => {
          toolTrace.push(getToolLabel(call.name));
          const exec = await executeCopilotTool(call.name, call.args, {
            session,
            activeTab,
            activePeriod,
            today,
          });
          return { call, exec };
        })
      );

      const responseParts = [];
      let allInstantNav = true;
      let hasOnlyProposal = true;
      const instantNavMessages: string[] = [];

      for (const { call, exec } of execResults) {
        if (exec.clientAction) {
          clientActions.push(exec.clientAction);
          if (exec.clientAction.type === "NAVIGATE_TAB") {
            instantNavMessages.push(`Menu **${exec.clientAction.label}** telah dibuka.`);
          } else if (exec.clientAction.type === "SWITCH_PERIOD") {
            instantNavMessages.push(
              `Periode aktif telah dipindahkan ke **${exec.clientAction.periodName}**.`
            );
          }
        }
        if (exec.pendingAction) {
          pendingAction = exec.pendingAction;
        }

        const isNavTool =
          call.name === "navigate_to_menu" || call.name === "switch_active_period";
        const isPropTool = call.name.startsWith("propose_");
        if (!isNavTool || exec.result.error || exec.result.ok === false) {
          allInstantNav = false;
        }
        if (!isPropTool || !exec.pendingAction) {
          hasOnlyProposal = false;
        }

        responseParts.push({
          functionResponse: {
            name: call.name,
            response: exec.result,
          },
        });
      }

      // Short-circuit: skip 2nd LLM round-trip for pure navigation or write-proposal cards
      if (allInstantNav && instantNavMessages.length > 0) {
        finalReply = res.text || instantNavMessages.join(" ");
        break;
      }
      if (hasOnlyProposal && pendingAction) {
        finalReply =
          res.text ||
          `Saya telah menyiapkan pratinjau **${pendingAction.title}** (${pendingAction.summary}). Silakan periksa detail di bawah lalu klik **Setujui & Jalankan**.`;
        break;
      }

      contents.push({
        role: "user",
        parts: responseParts,
      });

      // If this was the last step and model also gave text, capture it
      if (step === MAX_TOOL_STEPS - 1 && res.text) {
        finalReply = res.text;
      }
    }

    if (!finalReply) {
      finalReply = pendingAction
        ? `Saya telah menyiapkan pratinjau **${pendingAction.title}**. Silakan periksa detail di bawah lalu klik **Setujui & Jalankan** untuk menyimpan.`
        : "Perintah telah diproses.";
    }

    return NextResponse.json({
      status: "success",
      data: {
        reply: finalReply,
        clientActions,
        pendingAction,
        toolTrace: Array.from(new Set(toolTrace)),
        model: usedModel,
      },
    });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Gagal memproses permintaan AI Copilot.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
