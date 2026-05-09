import { describe, expect, it } from "vitest";
import { parseGenerateResult } from "@/lib/parse-generate-result";

const validObject = {
  summary: "A flood response explainer.",
  editorialPlan: ["Explain the timeline", "Show what residents should do"],
  interactionPlan: ["Clickable timeline", "Preparedness checklist"],
  html: "<!doctype html><html><body><button>Start</button></body></html>",
  warnings: []
};

describe("parseGenerateResult", () => {
  it("accepts a valid object", () => {
    const result = parseGenerateResult(validObject);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.summary).toBe(validObject.summary);
    }
  });

  it("extracts fenced JSON once", () => {
    const result = parseGenerateResult(
      `Here is the result:\n\`\`\`json\n${JSON.stringify(validObject)}\n\`\`\``
    );

    expect(result.ok).toBe(true);
  });

  it("rejects missing html", () => {
    const result = parseGenerateResult({ ...validObject, html: "" });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "GENERATION_FORMAT_ERROR" }
    });
  });

  it("rejects non-json strings", () => {
    const result = parseGenerateResult("not json");

    expect(result).toMatchObject({
      ok: false,
      error: { code: "GENERATION_FORMAT_ERROR" }
    });
  });
});
