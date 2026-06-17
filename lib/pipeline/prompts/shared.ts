import type {
  EditorialVisualPlan,
  TriageEvidenceResult
} from "@/lib/pipeline/types";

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
