import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildEditorialVisualPlannerPrompt } from "@/lib/pipeline/prompts/editorial-visual-planner";
import {
  EditorialVisualPlanSchema,
  type TriageEvidenceResult
} from "@/lib/pipeline/types";

export async function runEditorialVisualPlannerAgent(input: {
  triage: TriageEvidenceResult;
  playbookInstructions: string;
}) {
  return runStructuredAgent({
    name: "News Canvas Editorial Visual Planner Agent",
    instructions:
      "Plan the reader job, thesis, sections, modules, visual semantics, and interactions. Ground every module in evidence IDs. Return structured output only.",
    prompt: buildEditorialVisualPlannerPrompt(input),
    outputType: EditorialVisualPlanSchema
  });
}
