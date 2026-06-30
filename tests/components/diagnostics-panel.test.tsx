import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DiagnosticsPanel } from "@/components/diagnostics-panel";
import type { NewsCanvasDiagnostics } from "@/lib/types";

const diagnostics: NewsCanvasDiagnostics = {
  storyFamily: "conflict-dispute",
  confidence: 0.88,
  selectedPlaybook: "conflict-dispute",
  usedFallback: false,
  evidenceCounts: {
    actors: 2,
    timelineEvents: 1,
    numbers: 0,
    claims: 2,
    quotes: 1,
    excerpts: 4
  },
  repairedHtml: true,
  safetyFailureReason: "Generated HTML cannot include external script tags.",
  stageTimingsMs: {
    triageEvidence: 100,
    editorialVisualPlan: 120,
    htmlComposition: 200,
    htmlRepair: 80
  }
};

describe("DiagnosticsPanel", () => {
  it("is collapsed by default and expands details", () => {
    render(<DiagnosticsPanel diagnostics={diagnostics} />);

    expect(
      screen.getByRole("button", { name: /reviewer diagnostics/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/conflict-dispute/i)).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /reviewer diagnostics/i })
    );

    expect(screen.getByText("conflict-dispute")).toBeInTheDocument();
    expect(screen.getByText(/88%/)).toBeInTheDocument();
    expect(screen.getByText(/external script/i)).toBeInTheDocument();
  });
});
