import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const conflictDisputePlaybook: NewsCanvasPlaybook = {
  id: "conflict-dispute",
  label: "Conflict or dispute",
  instructions:
    "Explain actors, positions, stakes, competing values, escalation timeline, disputed claims, and possible resolution paths. Avoid declaring a winner unless the evidence clearly supports it.",
  preferredModules: [
    "hero-summary",
    "compare-cards",
    "claim-response",
    "timeline",
    "decision-tree"
  ],
  risks: [
    "False balance between supported and unsupported claims",
    "Overstating motives",
    "Missing what each side wants"
  ]
};
