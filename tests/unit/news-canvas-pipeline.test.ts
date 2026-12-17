import { describe, expect, it, vi } from "vitest";
import { runNewsCanvasPipeline } from "@/lib/pipeline/news-canvas-pipeline";
import {
  PipelineError,
  type EditorialVisualPlan,
  type TriageEvidenceResult
} from "@/lib/pipeline/types";

const safeHtml =
  "<!doctype html><html><body><button>Next</button></body></html>";

const triage: TriageEvidenceResult = {
  storyFamily: "conflict-dispute",
  beat: "housing",
  sensitivity: "medium",
  confidence: 0.91,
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

describe("runNewsCanvasPipeline", () => {
  it("returns a result and diagnostics when requested", async () => {
    const inputStory = "This article has enough detail. ".repeat(8);
    const composed = {
      summary: "Explainer",
      editorialPlan: ["Plan"],
      interactionPlan: ["Interaction"],
      html: safeHtml,
      warnings: []
    };
    const result = await runNewsCanvasPipeline(
      {
        story: inputStory,
        includeDiagnostics: true
      },
      {
        triageEvidence: vi.fn().mockResolvedValue(triage),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue(composed),
        htmlRepair: vi.fn()
      }
    );

    expect(result.result.html).toBe(safeHtml);
    expect(result.diagnostics?.storyFamily).toBe("conflict-dispute");
    expect(result.diagnostics?.selectedPlaybook).toBe("conflict-dispute");
    expect(result.runTrace?.input.story).toBe(inputStory);
    expect(result.runTrace?.triage.summary).toBe(triage.summary);
    expect(result.runTrace?.plan.readerJob).toBe(plan.readerJob);
    expect(result.runTrace?.composed.html).toBe(safeHtml);
    expect(result.runTrace?.finalHtml).toBe(safeHtml);
    expect(result.runTrace?.repair).toBeUndefined();
  });

  it("omits run trace when diagnostics are not requested", async () => {
    const result = await runNewsCanvasPipeline(
      {
        story: "This article has enough detail. ".repeat(8)
      },
      {
        triageEvidence: vi.fn().mockResolvedValue(triage),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue({
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: safeHtml,
          warnings: []
        }),
        htmlRepair: vi.fn()
      }
    );

    expect(result.runTrace).toBeUndefined();
  });

  it("uses generic fallback diagnostics for low confidence", async () => {
    const result = await runNewsCanvasPipeline(
      {
        story: "This article has enough detail. ".repeat(8),
        includeDiagnostics: true
      },
      {
        triageEvidence: vi
          .fn()
          .mockResolvedValue({ ...triage, confidence: 0.3, useFallback: false }),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue({
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: safeHtml,
          warnings: []
        }),
        htmlRepair: vi.fn()
      }
    );

    expect(result.result.warnings.join(" ")).toContain("generic fallback");
    expect(result.diagnostics?.usedFallback).toBe(true);
  });

  it("repairs unsafe HTML exactly once", async () => {
    const repair = vi.fn().mockResolvedValue({
      summary: "Explainer",
      editorialPlan: ["Plan"],
      interactionPlan: ["Interaction"],
      html: safeHtml,
      warnings: ["Repaired unsafe HTML."]
    });

    const result = await runNewsCanvasPipeline(
      {
        story: "This article has enough detail. ".repeat(8),
        includeDiagnostics: true
      },
      {
        triageEvidence: vi.fn().mockResolvedValue(triage),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue({
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: '<script src="https://example.com/app.js"></script>',
          warnings: []
        }),
        htmlRepair: repair
      }
    );

    expect(repair).toHaveBeenCalledTimes(1);
    expect(result.result.html).toBe(safeHtml);
    expect(result.diagnostics?.repairedHtml).toBe(true);
    expect(result.runTrace?.composed.html).toContain("example.com");
    expect(result.runTrace?.repair?.safetyFailureReason).toContain(
      "external script"
    );
    expect(result.runTrace?.repair?.output.html).toBe(safeHtml);
    expect(result.runTrace?.finalHtml).toBe(safeHtml);
  });

  it("throws UNSAFE_HTML when repair remains unsafe", async () => {
    await expect(
      runNewsCanvasPipeline(
        {
          story: "This article has enough detail. ".repeat(8),
          includeDiagnostics: true
        },
        {
          triageEvidence: vi.fn().mockResolvedValue(triage),
          editorialVisualPlan: vi.fn().mockResolvedValue(plan),
          htmlCompose: vi.fn().mockResolvedValue({
            summary: "Explainer",
            editorialPlan: ["Plan"],
            interactionPlan: ["Interaction"],
            html: '<script src="https://example.com/app.js"></script>',
            warnings: []
          }),
          htmlRepair: vi.fn().mockResolvedValue({
            summary: "Explainer",
            editorialPlan: ["Plan"],
            interactionPlan: ["Interaction"],
            html: '<script src="https://example.com/app.js"></script>',
            warnings: []
          })
        }
      )
    ).rejects.toMatchObject({
      status: 422,
      appError: { code: "UNSAFE_HTML" }
    } satisfies Partial<PipelineError>);
  });
});
