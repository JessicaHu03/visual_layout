import type {
  EditorialVisualPlan,
  TriageEvidenceResult
} from "@/lib/pipeline/types";

export const SOURCE_LANGUAGE_INSTRUCTION =
  "Preserve language: all user-visible text you write must use the same language as the source story. Do not translate to English unless the source story is English.";

export function formatEvidenceForPrompt(
  triage: TriageEvidenceResult
): string {
  return JSON.stringify(
    {
      storyFamily: triage.storyFamily,
      beat: triage.beat,
      sensitivity: triage.sensitivity,
      confidence: triage.confidence,
      summary: triage.summary,
      actors: triage.actors,
      timelineEvents: triage.timelineEvents,
      numbers: triage.numbers,
      claims: triage.claims,
      quotes: triage.quotes,
      unknowns: triage.unknowns,
      sourceCaveats: triage.sourceCaveats,
      excerpts: triage.excerpts
    },
    null,
    2
  );
}

export function formatPlanForPrompt(plan: EditorialVisualPlan): string {
  return JSON.stringify(plan, null, 2);
}
