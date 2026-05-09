import { describe, expect, it } from "vitest";
import { validateStoryInput } from "@/lib/story-validation";

describe("validateStoryInput", () => {
  it("rejects an empty story", () => {
    const result = validateStoryInput({ story: "" });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" }
    });
  });

  it("rejects a story that is too short", () => {
    const result = validateStoryInput({ story: "Short note." });

    expect(result).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("at least") }
    });
  });

  it("rejects a story that is too long", () => {
    const result = validateStoryInput({ story: "x".repeat(20_001) });

    expect(result).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("20,000") }
    });
  });

  it("normalizes valid story input", () => {
    const result = validateStoryInput({
      title: "  Flood response  ",
      source: "  CNA  ",
      story: "This is a sufficiently detailed article body. ".repeat(4)
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.title).toBe("Flood response");
      expect(result.value.source).toBe("CNA");
      expect(result.value.story.length).toBeGreaterThan(120);
    }
  });
});
