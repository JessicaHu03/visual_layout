import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/benchmark/one-shot/route";
import { runOneShotBaseline } from "@/lib/evaluation/one-shot-baseline";

vi.mock("@/lib/evaluation/one-shot-baseline", () => ({
  runOneShotBaseline: vi.fn()
}));

describe("POST /api/benchmark/one-shot", () => {
  afterEach(() => {
    delete process.env.ENABLE_NEWS_CANVAS_BENCHMARK;
    vi.resetAllMocks();
  });

  it("is disabled unless benchmark env flag is enabled", async () => {
    const response = await POST(
      new Request("http://test.local/api/benchmark/one-shot", {
        method: "POST",
        body: JSON.stringify({
          story: "This article has enough detail. ".repeat(8)
        })
      })
    );

    expect(response.status).toBe(404);
    expect(runOneShotBaseline).not.toHaveBeenCalled();
  });

  it("withholds the preview when the generated document fails HTML validation", async () => {
    process.env.ENABLE_NEWS_CANVAS_BENCHMARK = "true";
    vi.mocked(runOneShotBaseline).mockResolvedValue({
      summary: "Baseline",
      editorialPlan: [],
      interactionPlan: [],
      html: "<html><body><form></form></body></html>",
      warnings: []
    });

    const response = await POST(
      new Request("http://test.local/api/benchmark/one-shot", {
        method: "POST",
        body: JSON.stringify({ story: "This article has enough detail. ".repeat(8) })
      })
    );

    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body).toMatchObject({ ok: false, error: { code: "UNSAFE_HTML" } });
    expect(body).not.toHaveProperty("result");
  });

  it("returns the one-shot baseline when enabled", async () => {
    process.env.ENABLE_NEWS_CANVAS_BENCHMARK = "true";
    vi.mocked(runOneShotBaseline).mockResolvedValue({
      summary: "Baseline",
      editorialPlan: ["Plan"],
      interactionPlan: ["Interaction"],
      html: "<!doctype html><html><body>Baseline</body></html>",
      warnings: []
    });

    const response = await POST(
      new Request("http://test.local/api/benchmark/one-shot", {
        method: "POST",
        body: JSON.stringify({
          story: "This article has enough detail. ".repeat(8)
        })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.summary).toBe("Baseline");
  });
});
