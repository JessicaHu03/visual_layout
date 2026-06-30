import { SOURCE_LANGUAGE_INSTRUCTION } from "@/lib/pipeline/prompts/shared";
import type { GenerateRequest } from "@/lib/types";

export function buildTriageEvidencePrompt(input: GenerateRequest): string {
  const title = input.title ? `Title: ${input.title}\n` : "";
  const source = input.source ? `Source: ${input.source}\n` : "";

  return [
    "Classify this news story and extract grounded evidence for a visual explainer.",
    "Supported V1 families: conflict-dispute, crisis-incident, policy-money, investigation-accountability.",
    "Use generic-fallback when confidence is low or the story does not fit.",
    "Return only the structured output requested by the schema.",
    "Every timeline event, number, claim, quote, and excerpt must include evidence IDs.",
    SOURCE_LANGUAGE_INSTRUCTION,
    "",
    `${title}${source}Story:\n${input.story}`
  ].join("\n");
}
