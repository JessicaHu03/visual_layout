import {
  formatEvidenceForPrompt,
  formatPlanForPrompt,
  SOURCE_LANGUAGE_INSTRUCTION
} from "@/lib/pipeline/prompts/shared";
import type {
  EditorialVisualPlan,
  TriageEvidenceResult
} from "@/lib/pipeline/types";

export function buildHtmlComposerPrompt(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  playbookInstructions: string;
}): string {
  return [
    "Create a complete standalone HTML document for this news canvas.",
    "Use only the structured evidence, selected excerpts, and editorial/visual plan provided here.",
    "Do not infer facts beyond the evidence IDs and excerpts.",
    "Use inline CSS and inline JavaScript only.",
    "Do not use external scripts, stylesheets, images, fonts, network requests, forms, storage APIs, popups, or top-window navigation.",
    "Return only the structured output requested by the schema.",
    SOURCE_LANGUAGE_INSTRUCTION,
    "",
    `Playbook instructions:\n${input.playbookInstructions}`,
    "",
    `Evidence:\n${formatEvidenceForPrompt(input.triage)}`,
    "",
    `Plan:\n${formatPlanForPrompt(input.plan)}`
  ].join("\n");
}
