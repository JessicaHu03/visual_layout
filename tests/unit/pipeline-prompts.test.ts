import { describe, expect, it } from "vitest";
import { buildNewsCanvasPrompt } from "@/lib/agent/prompt";
import { buildEditorialVisualPlannerPrompt } from "@/lib/pipeline/prompts/editorial-visual-planner";
import { buildHtmlComposerPrompt } from "@/lib/pipeline/prompts/html-composer";
import { buildHtmlRepairPrompt } from "@/lib/pipeline/prompts/html-repair";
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

  it("preserves the source story language across all generation prompts", () => {
    const promptInputs = [
      buildTriageEvidencePrompt({
        title: "தமிழ் செய்தி",
        source: "Test",
        story: "தமிழில் செய்தி உரை."
      }),
      buildEditorialVisualPlannerPrompt({
        triage,
        playbookInstructions: "Use timeline modules."
      }),
      buildHtmlComposerPrompt({
        triage,
        plan,
        playbookInstructions: "Use timeline modules."
      }),
      buildHtmlRepairPrompt({
        triage,
        plan,
        unsafeHtml: "<html><body><p>Unsafe</p></body></html>",
        safetyFailureReason: "Test safety issue."
      }),
      buildNewsCanvasPrompt({
        title: "தமிழ் செய்தி",
        source: "Test",
        story: "தமிழில் செய்தி உரை."
      })
    ];

    for (const prompt of promptInputs) {
      expect(prompt).toContain("same language as the source story");
      expect(prompt).toContain("Do not translate");
    }
  });
});
