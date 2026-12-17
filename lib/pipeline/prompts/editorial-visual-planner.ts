import {
  formatEvidenceForPrompt,
  SOURCE_LANGUAGE_INSTRUCTION
} from "@/lib/pipeline/prompts/shared";
import type { TriageEvidenceResult } from "@/lib/pipeline/types";

export function buildEditorialVisualPlannerPrompt(input: {
  triage: TriageEvidenceResult;
  playbookInstructions: string;
}): string {
  return [
    "Create an editorial and visual plan for a standalone interactive news canvas.",
    "Use only the extracted evidence provided here.",
    "Every planned section and module must include evidence IDs.",
    "Return only the structured output requested by the schema.",
    SOURCE_LANGUAGE_INSTRUCTION,
    "",
    `Playbook instructions:\n${input.playbookInstructions}`,
    "",
    `Evidence:\n${formatEvidenceForPrompt(input.triage)}`
  ].join("\n");
}
