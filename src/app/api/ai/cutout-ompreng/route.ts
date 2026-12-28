import { NextResponse } from "next/server";
import { getGeminiConfig, GEMINI_REQUEST_TIMEOUT_MS } from "@/lib/gemini-server";
import { buildThinkingConfig } from "@/lib/gemini-models";

export const dynamic = "force-dynamic";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const VISION_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

const TOP_TRAY_PROMPT = `Analyze this food photo carefully.
There may be a stack of multiple stainless-steel food trays ("ompreng") piled on top of each other, or other trays in the background.
Your task: Return the TIGHT 2D bounding box of ONLY the SINGLE TOPMOST open food tray that contains the food/dishes.

CRITICAL RULES:
- Strictly EXCLUDE any stacked trays/ompreng underneath the top tray (cut off the lower stacked trays at the bottom edge of the top tray).
- Strictly EXCLUDE the table, hands, background trays, and any objects outside that single topmost food tray.
- Return JSON ONLY with:
  - "box_2d": [ymin, xmin, ymax, xmax] as integers from 0 to 1000
  - "has_stack": boolean (true if there are stacked trays directly underneath or behind the top tray)
  - "label": short description (e.g. "topmost ompreng tray")`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    box_2d: {
      type: "array",
      items: { type: "number" },
      minItems: 4,
      maxItems: 4,
    },
    has_stack: { type: "boolean" },
    label: { type: "string" },
  },
  required: ["box_2d", "has_stack"],
};

function isValidBox(box: unknown): box is [number, number, number, number] {
  if (!Array.isArray(box) || box.length !== 4) return false;
  const [y1, x1, y2, x2] = box;
  if (![y1, x1, y2, x2].every((n) => typeof n === "number" && Number.isFinite(n))) {
    return false;
  }
  return y2 > y1 + 40 && x2 > x1 + 40 && y1 >= 0 && x1 >= 0 && y2 <= 1000 && x2 <= 1000;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const imageBase64 = String(body?.imageBase64 || "").trim();
    if (!imageBase64) {
      return NextResponse.json(
        { status: "error", message: "Data gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    const { apiKey, models: configuredModels } = await getGeminiConfig();
    if (!apiKey) {
      return NextResponse.json(
        {
          status: "error",
          message: "Gemini API Key belum dikonfigurasi di menu Pengaturan.",
        },
        { status: 400 }
      );
    }

    const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const cleanData = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

    const candidateModels = Array.from(new Set([...VISION_MODELS, ...configuredModels]));
    const errors: string[] = [];

    for (const model of candidateModels) {
      try {
        const thinkingConfig = buildThinkingConfig(model, "LOW");
        const generationConfig: Record<string, unknown> = {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
        };
        if (thinkingConfig) {
          generationConfig.thinkingConfig = thinkingConfig;
        }

        const res = await fetch(
          `${GEMINI_API_BASE}/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(GEMINI_REQUEST_TIMEOUT_MS),
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [
                    { inlineData: { mimeType, data: cleanData } },
                    { text: TOP_TRAY_PROMPT },
                  ],
                },
              ],
              generationConfig,
            }),
          }
        );

        if (!res.ok) {
          const errText = await res.text();
          errors.push(`${model}: HTTP ${res.status} ${errText.slice(0, 140)}`);
          continue;
        }

        const json = await res.json();
        const parts = json?.candidates?.[0]?.content?.parts || [];
        const textPart = parts.find((p: { text?: string }) => typeof p?.text === "string");
        if (!textPart?.text) {
          errors.push(`${model}: respons kosong`);
          continue;
        }

        const parsed = JSON.parse(textPart.text);
        if (!isValidBox(parsed?.box_2d)) {
          errors.push(`${model}: box_2d tidak valid`);
          continue;
        }

        return NextResponse.json({
          status: "success",
          box_2d: parsed.box_2d,
          has_stack: Boolean(parsed.has_stack),
          label: String(parsed.label || "ompreng teratas"),
          model,
          modelVersion: json?.modelVersion || model,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "unknown error";
        errors.push(`${model}: ${msg}`);
      }
    }

    return NextResponse.json(
      {
        status: "error",
        message: "Gemini gagal mendeteksi batas ompreng paling atas.",
        details: errors.slice(0, 4),
      },
      { status: 502 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses deteksi ompreng.";
    console.error("POST /api/ai/cutout-ompreng error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
