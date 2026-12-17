import {
  formatEvidenceForPrompt,
  formatPlanForPrompt,
  SOURCE_LANGUAGE_INSTRUCTION
} from "@/lib/pipeline/prompts/shared";
import type {
  EditorialVisualPlan,
  TriageEvidenceResult
} from "@/lib/pipeline/types";

export function buildHtmlRepairPrompt(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  unsafeHtml: string;
  safetyFailureReason: string;
}): string {
  return [
    "Repair the generated standalone HTML so it passes the safety validator.",
    "Remove or replace unsafe constructs. Do not add new external dependencies or new facts.",
    "Preserve the planned editorial structure and interactions where possible.",
    "Return only the structured output requested by the schema.",
    SOURCE_LANGUAGE_INSTRUCTION,
    "",
    `Safety failure:\n${input.safetyFailureReason}`,
    "",
    `Evidence:\n${formatEvidenceForPrompt(input.triage)}`,
    "",
    `Plan:\n${formatPlanForPrompt(input.plan)}`,
    "",
    `Unsafe HTML:\n${input.unsafeHtml}`
  ].join("\n");
}
