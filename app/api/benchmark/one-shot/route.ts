import { NextResponse } from "next/server";
import { runOneShotBaseline } from "@/lib/evaluation/one-shot-baseline";
import { validateStoryInput } from "@/lib/story-validation";
import { GenerateRequestSchema, type GenerateApiResponse } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.ENABLE_NEWS_CANVAS_BENCHMARK !== "true") {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const json = await request.json();
  const parsed = GenerateRequestSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request body must include a story string."
        }
      } satisfies GenerateApiResponse,
      { status: 400 }
    );
  }

  const validation = validateStoryInput(parsed.data);

  if (!validation.ok) {
    return NextResponse.json(
      { ok: false, error: validation.error } satisfies GenerateApiResponse,
      { status: 400 }
    );
  }

  const result = await runOneShotBaseline(validation.value);
  return NextResponse.json({ ok: true, result } satisfies GenerateApiResponse);
}
