import type { AppError, GenerateRequest } from "@/lib/types";

const MIN_STORY_LENGTH = 120;
const MAX_STORY_LENGTH = 20_000;

type ValidationResult =
  | { ok: true; value: GenerateRequest }
  | { ok: false; error: AppError };

export function validateStoryInput(input: GenerateRequest): ValidationResult {
  const story = input.story.trim();
  const title = input.title?.trim() || undefined;
  const source = input.source?.trim() || undefined;

  if (!story) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Paste a news story before generating a canvas."
      }
    };
  }

  if (story.length < MIN_STORY_LENGTH) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Story must be at least ${MIN_STORY_LENGTH} characters.`
      }
    };
  }

  if (story.length > MAX_STORY_LENGTH) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Story must be 20,000 characters or fewer."
      }
    };
  }

  return {
    ok: true,
    value: { title, source, story, includeDiagnostics: input.includeDiagnostics }
  };
}
