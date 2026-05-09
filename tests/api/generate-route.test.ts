import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/generate/route";
import { newsCanvasAgentRunner } from "@/lib/agent/news-canvas-agent";

vi.mock("@/lib/agent/news-canvas-agent", () => ({
  newsCanvasAgentRunner: {
    generate: vi.fn()
  }
}));

const safeHtml =
  "<!doctype html><html><body><button>Next</button><script>document.querySelector('button')?.addEventListener('click',()=>{})</script></body></html>";

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects invalid story input before running the agent", async () => {
    const response = await POST(
      new Request("http://test.local/api/generate", {
        method: "POST",
        body: JSON.stringify({ story: "short" })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(newsCanvasAgentRunner.generate).not.toHaveBeenCalled();
  });

  it("returns a generated result for safe html", async () => {
    vi.mocked(newsCanvasAgentRunner.generate).mockResolvedValue({
      summary: "Explainer",
      editorialPlan: ["Plan"],
      interactionPlan: ["Interaction"],
      html: safeHtml,
      warnings: []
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

  it("blocks unsafe html", async () => {
    vi.mocked(newsCanvasAgentRunner.generate).mockResolvedValue({
      summary: "Explainer",
      editorialPlan: ["Plan"],
      interactionPlan: ["Interaction"],
      html: '<script src="https://example.com/app.js"></script>',
      warnings: []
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

    expect(response.status).toBe(422);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("UNSAFE_HTML");
  });
});
