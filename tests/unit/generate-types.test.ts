import { describe, expect, it } from "vitest";
import {
  GenerateRequestSchema,
  NewsCanvasDiagnosticsSchema
} from "@/lib/types";

describe("GenerateRequestSchema", () => {
  it("accepts an optional diagnostics flag", () => {
    const result = GenerateRequestSchema.parse({
      story: "This article has enough detail. ".repeat(8),
      includeDiagnostics: true
    });

    expect(result.includeDiagnostics).toBe(true);
  });
});

describe("NewsCanvasDiagnosticsSchema", () => {
  it("accepts public reviewer diagnostics", () => {
    const result = NewsCanvasDiagnosticsSchema.parse({
      storyFamily: "conflict-dispute",
      confidence: 0.86,
      selectedPlaybook: "conflict-dispute",
      usedFallback: false,
      evidenceCounts: {
        actors: 2,
        timelineEvents: 1,
        numbers: 1,
        claims: 2,
        quotes: 1,
        excerpts: 4
      },
      repairedHtml: false,
      stageTimingsMs: {
        triageEvidence: 100,
        editorialVisualPlan: 120,
        htmlComposition: 200
      }
    });

    expect(result.storyFamily).toBe("conflict-dispute");
  });
});
