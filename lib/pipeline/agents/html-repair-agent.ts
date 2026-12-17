import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildHtmlRepairPrompt } from "@/lib/pipeline/prompts/html-repair";
import {
  HtmlComposerOutputSchema,
  type EditorialVisualPlan,
  type TriageEvidenceResult
} from "@/lib/pipeline/types";

export async function runHtmlRepairAgent(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  unsafeHtml: string;
  safetyFailureReason: string;
}) {
  return runStructuredAgent({
    name: "News Canvas HTML Repair Agent",
    instructions:
      "Repair unsafe generated HTML while preserving the editorial plan. Return structured output only.",
    prompt: buildHtmlRepairPrompt(input),
    outputType: HtmlComposerOutputSchema
  });
}
