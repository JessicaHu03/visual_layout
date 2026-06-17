import { describe, expect, it } from "vitest";
import { buildHtmlComposerPrompt } from "@/lib/pipeline/prompts/html-composer";
import { buildTriageEvidencePrompt } from "@/lib/pipeline/prompts/triage-evidence";
import type {
  EditorialVisualPlan,
  TriageEvidenceResult
} from "@/lib/pipeline/types";

const triage: TriageEvidenceResult = {
  storyFamily: "conflict-dispute",
  beat: "housing",
  sensitivity: "medium",
  confidence: 0.9,
  useFallback: false,
  summary: "A housing dispute escalated.",
  actors: [{ name: "Buyer", role: "prospective owner" }],
  timelineEvents: [{ label: "Argument escalated", evidenceIds: ["ex1"] }],
  numbers: [],
  claims: [],
  quotes: [],
  unknowns: [],
  sourceCaveats: [],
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

const plan: EditorialVisualPlan = {
  readerJob: "Understand the dispute",
  thesis: "The dispute is about risk and respect.",
  sectionOrder: [
    {
      id: "s1",
      title: "What happened",
      purpose: "Context",
      evidenceIds: ["ex1"]
    }
  ],
  modules: [
    {
      id: "m1",
      type: "timeline",
      title: "Escalation",
      purpose: "Show sequence",
      evidenceIds: ["ex1"]
    }
  ],
  colorSemantics: [{ token: "blue", meaning: "Buyer perspective" }],
  interactionPlan: ["Reveal timeline details"],
  omissions: [],
  warnings: []
};

describe("pipeline prompts", () => {
  it("triage prompt includes the full story", () => {
    const prompt = buildTriageEvidencePrompt({
      title: "Housing dispute",
      source: "Test",
      story: "FULL RAW STORY TEXT"
    });

    expect(prompt).toContain("FULL RAW STORY TEXT");
  });

  it("composer prompt uses excerpts and does not accept raw story text", () => {
    const prompt = buildHtmlComposerPrompt({
      triage,
      plan,
      playbookInstructions: "Use timeline modules."
    });

    expect(prompt).toContain("The argument escalated.");
    expect(prompt).toContain("Use timeline modules.");
    expect(prompt).not.toContain("FULL RAW STORY TEXT");
  });
});
