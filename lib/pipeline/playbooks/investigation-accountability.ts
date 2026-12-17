import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const investigationAccountabilityPlaybook: NewsCanvasPlaybook = {
  id: "investigation-accountability",
  label: "Investigation or accountability",
  instructions:
    "Explain allegations, evidence trail, institutional actors, responses, chronology, unanswered questions, and accountability status. Distinguish allegation, evidence, response, and proven fact.",
  preferredModules: [
    "hero-summary",
    "timeline",
    "claim-response",
    "quote-strip",
    "status-board",
    "context-block"
  ],
  risks: [
    "Treating allegations as findings",
    "Omitting responses from named parties",
    "Blurring evidence and interpretation"
  ]
};
