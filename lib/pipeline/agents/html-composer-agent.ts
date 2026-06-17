import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildHtmlComposerPrompt } from "@/lib/pipeline/prompts/html-composer";
import {
  HtmlComposerOutputSchema,
  type EditorialVisualPlan,
  type TriageEvidenceResult
} from "@/lib/pipeline/types";

export async function runHtmlComposerAgent(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  playbookInstructions: string;
}) {
  return runStructuredAgent({
    name: "News Canvas HTML Composer Agent",
    instructions:
      "Generate safe standalone HTML from structured evidence and plan only. Return structured output only. Never reveal hidden chain of thought.",
    prompt: buildHtmlComposerPrompt(input),
    outputType: HtmlComposerOutputSchema
  });
}
