import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const crisisIncidentPlaybook: NewsCanvasPlaybook = {
  id: "crisis-incident",
  label: "Crisis or incident",
  instructions:
    "Explain latest known facts, impact, affected groups, responders, timeline, unknowns, and what happens next. Preserve uncertainty and avoid unsupported casualty, blame, or risk claims.",
  preferredModules: [
    "hero-summary",
    "status-board",
    "timeline",
    "number-breakdown",
    "next-steps"
  ],
  risks: [
    "Outdated latest-fact framing",
    "Unsupported cause or blame",
    "Missing unknowns and next official update"
  ]
};
