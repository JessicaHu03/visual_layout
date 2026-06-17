import type { StoryFamily } from "@/lib/types";
import type { TriageEvidenceResult } from "@/lib/pipeline/types";
import { conflictDisputePlaybook } from "@/lib/pipeline/playbooks/conflict-dispute";
import { crisisIncidentPlaybook } from "@/lib/pipeline/playbooks/crisis-incident";
import { genericFallbackPlaybook } from "@/lib/pipeline/playbooks/generic-fallback";
import { investigationAccountabilityPlaybook } from "@/lib/pipeline/playbooks/investigation-accountability";
import { policyMoneyPlaybook } from "@/lib/pipeline/playbooks/policy-money";
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

const MIN_FAMILY_CONFIDENCE = 0.65;

export const playbooks: Record<StoryFamily, NewsCanvasPlaybook> = {
  "conflict-dispute": conflictDisputePlaybook,
  "crisis-incident": crisisIncidentPlaybook,
  "policy-money": policyMoneyPlaybook,
  "investigation-accountability": investigationAccountabilityPlaybook,
  "generic-fallback": genericFallbackPlaybook
};

export function selectPlaybook(
  triage: TriageEvidenceResult
): NewsCanvasPlaybook {
  if (
    triage.useFallback ||
    triage.confidence < MIN_FAMILY_CONFIDENCE ||
    triage.storyFamily === "generic-fallback"
  ) {
    return genericFallbackPlaybook;
  }

  return playbooks[triage.storyFamily];
}
