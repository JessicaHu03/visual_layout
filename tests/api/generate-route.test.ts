import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/generate/route";
import { runNewsCanvasPipeline } from "@/lib/pipeline/news-canvas-pipeline";
import { PipelineError } from "@/lib/pipeline/types";

vi.mock("@/lib/pipeline/news-canvas-pipeline", () => ({
  runNewsCanvasPipeline: vi.fn()
}));

const safeHtml =
  "<!doctype html><html><body><button>Next</button><script>document.querySelector('button')?.addEventListener('click',()=>{})</script></body></html>";

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects invalid story input before running the pipeline", async () => {
    const response = await POST(
      new Request("http://test.local/api/generate", {
        method: "POST",
        body: JSON.stringify({ story: "short" })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(runNewsCanvasPipeline).not.toHaveBeenCalled();
  });

  it("returns a staged result for safe html", async () => {
    vi.mocked(runNewsCanvasPipeline).mockResolvedValue({
      result: {
        summary: "Explainer",
        editorialPlan: ["Plan"],
        interactionPlan: ["Interaction"],
        html: safeHtml,
        warnings: []
      }
    });

    const response = await POST(
      new Request("http://test.local/api/generate", {
        method: "POST",
        body: JSON.stringify({
          story: "This article has enough detail. ".repeat(8)
        })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.result.html).toBe(safeHtml);
  });

  it("returns diagnostics when requested", async () => {
    vi.mocked(runNewsCanvasPipeline).mockResolvedValue({
      result: {
        summary: "Explainer",
        editorialPlan: ["Plan"],
        interactionPlan: ["Interaction"],
        html: safeHtml,
        warnings: []
      },
      diagnostics: {
        storyFamily: "conflict-dispute",
        confidence: 0.9,
        selectedPlaybook: "conflict-dispute",
        usedFallback: false,
        evidenceCounts: {
          actors: 1,
          timelineEvents: 1,
          numbers: 0,
          claims: 0,
          quotes: 0,
          excerpts: 1
        },
        repairedHtml: false,
        stageTimingsMs: {
          triageEvidence: 1,
          editorialVisualPlan: 1,
          htmlComposition: 1
        }
      },
      runTrace: {
        input: {
          story: "This article has enough detail. ".repeat(8),
          includeDiagnostics: true
        },
        triage: {
          storyFamily: "conflict-dispute",
          beat: "housing",
          sensitivity: "medium",
          confidence: 0.9,
          useFallback: false,
          summary: "A housing dispute escalated.",
          actors: [{ name: "Buyer", role: "prospective owner" }],
          timelineEvents: [
            { label: "Argument escalated", evidenceIds: ["ex1"] }
          ],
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
        },
        selectedPlaybook: "conflict-dispute",
        usedFallback: false,
        plan: {
          readerJob: "Understand the dispute",
          thesis: "The dispute is about risk.",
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
        },
        composed: {
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: safeHtml,
          warnings: []
        },
        finalHtml: safeHtml
      }
    });

    const response = await POST(
      new Request("http://test.local/api/generate", {
        method: "POST",
        body: JSON.stringify({
          story: "This article has enough detail. ".repeat(8),
          includeDiagnostics: true
        })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.diagnostics.storyFamily).toBe("conflict-dispute");
    expect(body.runTrace.input.includeDiagnostics).toBe(true);
    expect(body.runTrace.triage.summary).toBe("A housing dispute escalated.");
    expect(body.runTrace.finalHtml).toBe(safeHtml);
  });

  it("surfaces pipeline errors", async () => {
    vi.mocked(runNewsCanvasPipeline).mockRejectedValue(
      new PipelineError(422, {
        code: "UNSAFE_HTML",
        message: "Generated HTML was blocked by the safety validator.",
        retryable: true
      })
    );

    const response = await POST(
      new Request("http://test.local/api/generate", {
        method: "POST",
        body: JSON.stringify({
          story: "This article has enough detail. ".repeat(8)
        })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.error.code).toBe("UNSAFE_HTML");
  });

  it("passes diagnostics preference through story validation", async () => {
    vi.mocked(runNewsCanvasPipeline).mockResolvedValue({
      result: {
        summary: "Explainer",
        editorialPlan: ["Plan"],
        interactionPlan: ["Interaction"],
        html: safeHtml,
        warnings: []
      }
    });

    const response = await POST(
      new Request("http://test.local/api/generate", {
        method: "POST",
        body: JSON.stringify({
          story: "This article has enough detail. ".repeat(8),
          includeDiagnostics: true
        })
      })
    );

    expect(response.status).toBe(200);
    expect(runNewsCanvasPipeline).toHaveBeenCalledWith(
      expect.objectContaining({ includeDiagnostics: true })
    );
  });
});
