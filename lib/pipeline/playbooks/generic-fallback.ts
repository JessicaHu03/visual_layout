import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const genericFallbackPlaybook: NewsCanvasPlaybook = {
  id: "generic-fallback",
  label: "Generic fallback explainer",
  instructions:
    "Use a conservative explainer pattern: what happened, why it matters, supported timeline if available, key numbers if available, unknowns, and next steps. Do not force unsupported visual metaphors.",
  preferredModules: [
    "hero-summary",
    "context-block",
    "timeline",
    "number-breakdown",
    "next-steps"
  ],
  risks: [
    "Overfitting an unsupported family",
    "Inventing narrative tension",
    "Using visuals without evidence support"
  ]
};
