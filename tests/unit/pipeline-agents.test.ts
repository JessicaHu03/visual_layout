import { afterEach, describe, expect, it, vi } from "vitest";
import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { TriageEvidenceResultSchema } from "@/lib/pipeline/types";

vi.mock("@openai/agents", () => ({
  Agent: vi.fn().mockImplementation(function Agent(config) {
    return { config };
  }),
  run: vi.fn().mockResolvedValue({
    finalOutput: {
      storyFamily: "generic-fallback",
      beat: "general",
      sensitivity: "low",
      confidence: 0.5,
      useFallback: true,
      fallbackReason: "Low confidence",
      summary: "Generic story",
      actors: [],
      timelineEvents: [{ label: "Event", evidenceIds: ["ex1"] }],
      numbers: [],
      claims: [],
      quotes: [],
      unknowns: [],
      sourceCaveats: [],
      excerpts: [
        {
          id: "ex1",
          sourceLabel: "Story",
          text: "Event happened.",
          purpose: "summary",
          evidenceIds: ["ex1"]
        }
      ]
    }
  })
}));

describe("runStructuredAgent", () => {
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    vi.clearAllMocks();
  });

  it("requires OPENAI_API_KEY", async () => {
    await expect(
      runStructuredAgent({
        name: "Test",
        instructions: "Test",
        prompt: "Test",
        outputType: TriageEvidenceResultSchema
      })
    ).rejects.toThrow(/OPENAI_API_KEY/);
  });

  it("parses finalOutput through the provided schema", async () => {
    process.env.OPENAI_API_KEY = "test-key";

    const result = await runStructuredAgent({
      name: "Test",
      instructions: "Test",
      prompt: "Test",
      outputType: TriageEvidenceResultSchema
    });

    expect(result.storyFamily).toBe("generic-fallback");
  });
});
