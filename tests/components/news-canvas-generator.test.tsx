import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NewsCanvasGenerator } from "@/components/news-canvas-generator";

const successResponse = {
  ok: true,
  result: {
    summary: "A timeline explainer.",
    editorialPlan: ["Lead with what changed"],
    interactionPlan: ["Clickable timeline"],
    html: "<!doctype html><html><body><button>Explore</button></body></html>",
    warnings: []
  }
};

const runTrace = {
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
  composed: successResponse.result,
  finalHtml: successResponse.result.html
};

describe("NewsCanvasGenerator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the input form", () => {
    render(<NewsCanvasGenerator />);

    expect(screen.getByLabelText(/^Story$/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /generate/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/source code/i)).not.toBeInTheDocument();
  });

  it("shows a result after generation", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => successResponse
    } as Response);

    render(<NewsCanvasGenerator />);
    fireEvent.change(screen.getByLabelText(/^Story$/i), {
      target: { value: "This article has enough detail. ".repeat(8) }
    });
    fireEvent.click(screen.getByRole("button", { name: /generate/i }));

    await waitFor(() => {
      expect(screen.getByText("A timeline explainer.")).toBeInTheDocument();
    });
    expect(screen.getByTitle("Generated interactive preview")).toHaveAttribute(
      "sandbox",
      "allow-scripts"
    );
    expect(
      screen.queryByRole("heading", { name: /html source/i })
    ).not.toBeInTheDocument();
  });

  it("shows API errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      json: async () => ({
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "Story is too short." }
      })
    } as Response);

    render(<NewsCanvasGenerator />);
    fireEvent.change(screen.getByLabelText(/^Story$/i), {
      target: { value: "short" }
    });
    fireEvent.click(screen.getByRole("button", { name: /generate/i }));

    await waitFor(() => {
      expect(screen.getByText("Story is too short.")).toBeInTheDocument();
    });
  });

  it("requests and displays reviewer diagnostics when enabled", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        ...successResponse,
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
        runTrace
      })
    } as Response);

    render(<NewsCanvasGenerator />);
    fireEvent.click(screen.getByLabelText(/reviewer diagnostics/i));
    fireEvent.change(screen.getByLabelText(/^Story$/i), {
      target: { value: "This article has enough detail. ".repeat(8) }
    });
    fireEvent.click(screen.getByRole("button", { name: /generate/i }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/generate",
        expect.objectContaining({
          body: expect.stringContaining('"includeDiagnostics":true')
        })
      );
    });
    expect(
      await screen.findByRole("button", { name: /reviewer diagnostics/i })
    ).toBeInTheDocument();
  });

  it("displays an expandable run trace when diagnostics include trace data", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        ...successResponse,
        runTrace
      })
    } as Response);

    render(<NewsCanvasGenerator />);
    fireEvent.change(screen.getByLabelText(/^Story$/i), {
      target: { value: runTrace.input.story }
    });
    fireEvent.click(screen.getByRole("button", { name: /generate/i }));

    fireEvent.click(await screen.findByRole("button", { name: /run trace/i }));

    expect(screen.getByText(/input request/i)).toBeInTheDocument();
    expect(screen.getByText(/triage \/ evidence/i)).toBeInTheDocument();
    expect(screen.getByText(/final html/i)).toBeInTheDocument();
    expect(screen.getByText(/A housing dispute escalated/i)).toBeInTheDocument();
    expect(screen.queryByText(/allow-scripts/i)).not.toBeInTheDocument();
  });
});
