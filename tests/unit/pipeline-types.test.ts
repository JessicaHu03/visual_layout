import { describe, expect, it } from "vitest";
import {
  EditorialVisualPlanSchema,
  PipelineError,
  TriageEvidenceResultSchema
} from "@/lib/pipeline/types";

const validTriage = {
  storyFamily: "conflict-dispute",
  beat: "housing",
  sensitivity: "medium",
  confidence: 0.9,
  useFallback: false,
  summary: "A housing dispute escalated over finances and family expectations.",
  actors: [
    { name: "Buyer", role: "prospective owner", stance: "wants city unit" }
  ],
  timelineEvents: [{ label: "Argument escalated", evidenceIds: ["ex1"] }],
  numbers: [
    {
      label: "Price gap",
      value: "$200,000",
      context: "budget shortfall",
      evidenceIds: ["ex2"]
    }
  ],
  claims: [
    {
      claimant: "Buyer",
      claim: "The unit is unaffordable.",
      status: "supported",
      evidenceIds: ["ex2"]
    }
  ],
  quotes: [
    { speaker: "Buyer", quote: "We cannot afford this.", evidenceIds: ["ex2"] }
  ],
  unknowns: ["Whether financing is approved"],
  sourceCaveats: ["Single-source account"],
  excerpts: [
    {
      id: "ex1",
      sourceLabel: "Story",
      text: "The argument escalated.",
      purpose: "timeline",
      evidenceIds: ["ex1"]
    }
  ]
};

describe("pipeline schemas", () => {
  it("accepts a grounded triage/evidence result", () => {
    expect(TriageEvidenceResultSchema.parse(validTriage).storyFamily).toBe(
      "conflict-dispute"
    );
  });

  it("rejects excerpts without evidence references", () => {
    expect(() =>
      TriageEvidenceResultSchema.parse({
        ...validTriage,
        excerpts: [
          {
            id: "ex1",
            sourceLabel: "Story",
            text: "Unsupported",
            purpose: "bad",
            evidenceIds: []
          }
        ]
      })
    ).toThrow();
  });

  it("rejects planner modules without evidence references", () => {
    expect(() =>
      EditorialVisualPlanSchema.parse({
        readerJob: "Understand the dispute",
        thesis: "This is a values conflict.",
        sectionOrder: [
          {
            id: "s1",
            title: "Background",
            purpose: "Set context",
            evidenceIds: ["ex1"]
          }
        ],
        modules: [
          {
            id: "m1",
            type: "compare-cards",
            title: "Two sides",
            purpose: "Compare",
            evidenceIds: []
          }
        ],
        colorSemantics: [{ token: "blue", meaning: "Buyer perspective" }],
        interactionPlan: ["Toggle perspectives"],
        omissions: [],
        warnings: []
      })
    ).toThrow();
  });

  it("formats pipeline errors with status and app error", () => {
    const error = new PipelineError(422, {
      code: "UNSAFE_HTML",
      message: "Unsafe HTML",
      retryable: true
    });

    expect(error.status).toBe(422);
    expect(error.appError.code).toBe("UNSAFE_HTML");
  });
});
