import { NextResponse } from "next/server";
import { runNewsCanvasPipeline } from "@/lib/pipeline/news-canvas-pipeline";
import { PipelineError } from "@/lib/pipeline/types";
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

    const pipelineResult = await runNewsCanvasPipeline(validation.value);

    return NextResponse.json<GenerateApiResponse>({
      ok: true,
      result: pipelineResult.result,
      diagnostics: pipelineResult.diagnostics,
      runTrace: pipelineResult.runTrace
    });
  } catch (error) {
    if (error instanceof PipelineError) {
      return errorResponse(error.status, error.appError);
    }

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
