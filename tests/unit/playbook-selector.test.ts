import { describe, expect, it } from "vitest";
import { selectPlaybook } from "@/lib/pipeline/playbooks";
import type { TriageEvidenceResult } from "@/lib/pipeline/types";

const baseTriage: TriageEvidenceResult = {
  storyFamily: "policy-money",
  beat: "cost of living",
  sensitivity: "low",
  confidence: 0.88,
  useFallback: false,
  summary: "A budget measure changes household costs.",
  actors: [],
  timelineEvents: [{ label: "Policy starts", evidenceIds: ["ex1"] }],
  numbers: [
    {
      label: "Rebate",
      value: "$300",
      context: "household support",
      evidenceIds: ["ex1"]
    }
  ],
  claims: [],
  quotes: [],
  unknowns: [],
  sourceCaveats: [],
  excerpts: [
    {
      id: "ex1",
      sourceLabel: "Story",
      text: "Households get $300.",
      purpose: "number",
      evidenceIds: ["ex1"]
    }
  ]
};

describe("selectPlaybook", () => {
  it("selects the family playbook when confidence is high", () => {
    const playbook = selectPlaybook(baseTriage);

    expect(playbook.id).toBe("policy-money");
    expect(playbook.instructions).toContain("who gains or loses");
  });

  it("selects fallback when confidence is low", () => {
    const playbook = selectPlaybook({ ...baseTriage, confidence: 0.4 });

    expect(playbook.id).toBe("generic-fallback");
  });

  it("selects fallback when triage requests fallback", () => {
    const playbook = selectPlaybook({
      ...baseTriage,
      useFallback: true,
      fallbackReason: "Unsupported story family"
    });

    expect(playbook.id).toBe("generic-fallback");
  });
});
