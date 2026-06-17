import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const policyMoneyPlaybook: NewsCanvasPlaybook = {
  id: "policy-money",
  label: "Policy or money explainer",
  instructions:
    "Explain rules, costs, who gains or loses, dates, thresholds, practical implications, and uncertainty. Do not infer financial advice beyond the story.",
  preferredModules: [
    "hero-summary",
    "number-breakdown",
    "compare-cards",
    "context-block",
    "decision-tree"
  ],
  risks: [
    "Unsupported financial advice",
    "Unclear dates or eligibility thresholds",
    "Missing who-gains-or-loses framing"
  ]
};
