import { NextResponse } from "next/server";
import { newsCanvasAgentRunner } from "@/lib/agent/news-canvas-agent";
import { validateGeneratedHtml } from "@/lib/html-safety";
import { parseGenerateResult } from "@/lib/parse-generate-result";
import { validateStoryInput } from "@/lib/story-validation";
import {
  GenerateRequestSchema,
  type AppError,
  type GenerateApiResponse
} from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const requestParse = GenerateRequestSchema.safeParse(json);

    if (!requestParse.success) {
      return errorResponse(400, {
        code: "VALIDATION_ERROR",
        message: "Request body must include a story string."
      });
    }

    const validation = validateStoryInput(requestParse.data);
    if (!validation.ok) {
      return errorResponse(400, validation.error);
    }

    const generated = await newsCanvasAgentRunner.generate(validation.value);
    const parsed = parseGenerateResult(generated);
    if (!parsed.ok) {
      return errorResponse(502, parsed.error);
    }

    const safety = validateGeneratedHtml(parsed.value.html);
    if (!safety.ok) {
      return errorResponse(422, {
        code: "UNSAFE_HTML",
        message: "Generated HTML was blocked by the safety validator.",
        detail: safety.reason,
        retryable: true
      });
    }

    return NextResponse.json<GenerateApiResponse>({
      ok: true,
      result: parsed.value
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (message.includes("OPENAI_API_KEY")) {
      return errorResponse(500, {
        code: "CONFIGURATION_ERROR",
        message: "OpenAI API key is not configured on the server."
      });
    }

    return errorResponse(502, {
      code: "GENERATION_ERROR",
      message: "The generation service failed. Please retry.",
      retryable: true
    });
  }
}

function errorResponse(status: number, error: AppError) {
  return NextResponse.json<GenerateApiResponse>({ ok: false, error }, { status });
}
