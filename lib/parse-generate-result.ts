import {
  GenerateResultSchema,
  type AppError,
  type GenerateResult
} from "@/lib/types";

type ParseResult =
  | { ok: true; value: GenerateResult }
  | { ok: false; error: AppError };

export function parseGenerateResult(input: unknown): ParseResult {
  const candidate =
    typeof input === "string" ? parseStringCandidate(input) : input;

  if (candidate === undefined) {
    return formatError("Agent returned text that was not valid JSON.");
  }

  const parsed = GenerateResultSchema.safeParse(candidate);
  if (!parsed.success) {
    return formatError(
      "Agent output did not match the expected generation schema."
    );
  }

  return { ok: true, value: parsed.data };
}

function parseStringCandidate(value: string): unknown | undefined {
  const trimmed = value.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const jsonText = fenced?.[1] ?? trimmed;

  try {
    return JSON.parse(jsonText);
  } catch {
    return undefined;
  }
}

function formatError(message: string): ParseResult {
  return {
    ok: false,
    error: {
      code: "GENERATION_FORMAT_ERROR",
      message,
      retryable: true
    }
  };
}
