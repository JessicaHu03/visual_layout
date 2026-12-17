import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildTriageEvidencePrompt } from "@/lib/pipeline/prompts/triage-evidence";
import { TriageEvidenceResultSchema } from "@/lib/pipeline/types";
import type { GenerateRequest } from "@/lib/types";

export async function runTriageEvidenceAgent(input: GenerateRequest) {
  return runStructuredAgent({
    name: "News Canvas Triage Evidence Agent",
    instructions:
      "Classify the story and extract only grounded evidence. Return structured output only. Do not reveal hidden chain of thought.",
    prompt: buildTriageEvidencePrompt(input),
    outputType: TriageEvidenceResultSchema
  });
}
