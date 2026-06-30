import { describe, expect, it } from "vitest";
import { validateGeneratedHtml } from "@/lib/html-safety";

describe("validateGeneratedHtml", () => {
  it("accepts standalone inline interactive HTML", () => {
    const result = validateGeneratedHtml(`
      <!doctype html>
      <html>
        <head><style>button { color: red; }</style></head>
        <body>
          <button id="next">Next</button>
          <script>document.getElementById("next")?.addEventListener("click", () => {});</script>
        </body>
      </html>
    `);

    expect(result.ok).toBe(true);
  });

  it("accepts safe document metadata", () => {
    const result = validateGeneratedHtml(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Story explainer</title>
        </head>
        <body><main><h1>Story explainer</h1></main></body>
      </html>
    `);

    expect(result.ok).toBe(true);
  });

  it("accepts simple line breaks", () => {
    const result = validateGeneratedHtml(
      `<html><body><p>First line<br>Second line</p></body></html>`
    );

    expect(result.ok).toBe(true);
  });

  it("rejects external scripts", () => {
    const result = validateGeneratedHtml(
      `<script src="https://example.com/app.js"></script>`
    );

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("external script")
    });
  });

  it("rejects network loading attributes", () => {
    const result = validateGeneratedHtml(
      `<img src="https://example.com/photo.jpg" alt="">`
    );

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("network")
    });
  });

  it("rejects forms", () => {
    const result = validateGeneratedHtml(`<form><input name="email"></form>`);

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("forms")
    });
  });

  it("rejects HTTP-equivalent meta tags", () => {
    const result = validateGeneratedHtml(
      `<meta http-equiv="refresh" content="0;url=https://example.com">`
    );

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("HTTP-equivalent")
    });
  });

  it("rejects storage APIs", () => {
    const result = validateGeneratedHtml(
      `<script>localStorage.setItem("x", "y")</script>`
    );

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("storage")
    });
  });

  it("rejects navigation attempts", () => {
    const result = validateGeneratedHtml(
      `<script>window.top.location = "https://example.com"</script>`
    );

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("navigation")
    });
  });

  it("accepts local open helpers that do not call popup APIs", () => {
    const result = validateGeneratedHtml(`
      <html>
        <body>
          <button id="one">Open section</button>
          <section id="panel" hidden>Details</section>
          <script>
            function open(id) {
              document.getElementById(id)?.removeAttribute("hidden");
            }
            document.getElementById("one")?.addEventListener("click", () => open("panel"));
          </script>
        </body>
      </html>
    `);

    expect(result.ok).toBe(true);
  });

  it("accepts editorial location labels", () => {
    const result = validateGeneratedHtml(
      `<html><body><p>Location = Singapore newsroom</p></body></html>`
    );

    expect(result.ok).toBe(true);
  });

  it("rejects explicit popup calls", () => {
    const result = validateGeneratedHtml(
      `<script>window.open("https://example.com")</script>`
    );

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("navigation")
    });
  });

  it("rejects unsupported tags", () => {
    const result = validateGeneratedHtml(`<video src="clip.mp4"></video>`);

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("Unsupported")
    });
  });
});
