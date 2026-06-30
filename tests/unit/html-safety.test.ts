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

  it("accepts common semantic and formatting tags", () => {
    const result = validateGeneratedHtml(`
      <html>
        <body>
          <aside>
            <blockquote>
              <p><cite>Agency report</cite> filed on <time>2026-06-30</time>.</p>
            </blockquote>
          </aside>
          <hr>
          <dl><dt>Impact</dt><dd><mark>High</mark></dd></dl>
          <details><summary>Method</summary><pre><code>No external data</code></pre></details>
          <p>CO<sub>2</sub> and 10<sup>th</sup> percentile</p>
        </body>
      </html>
    `);

    expect(result.ok).toBe(true);
  });

  it("accepts singular detail containers as inert generated markup", () => {
    const result = validateGeneratedHtml(
      `<html><body><detail><summary>Context</summary><p>More detail.</p></detail></body></html>`
    );

    expect(result.ok).toBe(true);
  });

  it("accepts inert generated wrapper tags", () => {
    const result = validateGeneratedHtml(`
      <html>
        <body>
          <contentpanels>
            <storycard>
              <h2>Key moment</h2>
              <p>The explanation stays local to the generated view.</p>
            </storycard>
          </contentpanels>
        </body>
      </html>
    `);

    expect(result.ok).toBe(true);
  });

  it("accepts local controls and canvas without form submission", () => {
    const result = validateGeneratedHtml(`
      <html>
        <body>
          <label for="view">View</label>
          <select id="view"><optgroup label="Modes"><option>Timeline</option></optgroup></select>
          <textarea readonly>Reporter note</textarea>
          <output>Ready</output>
          <canvas id="chart" width="320" height="180"></canvas>
        </body>
      </html>
    `);

    expect(result.ok).toBe(true);
  });

  it("accepts static SVG definitions and gradients", () => {
    const result = validateGeneratedHtml(`
      <html>
        <body>
          <svg viewBox="0 0 100 100">
            <desc>Simple status marker</desc>
            <defs>
              <linearGradient id="status" x1="0" x2="1">
                <stop offset="0%" stop-color="#0b6f6a"></stop>
                <stop offset="100%" stop-color="#17202a"></stop>
              </linearGradient>
              <clipPath id="clip"><rect width="100" height="100"></rect></clipPath>
            </defs>
            <ellipse cx="50" cy="50" rx="40" ry="20" fill="url(#status)"></ellipse>
          </svg>
        </body>
      </html>
    `);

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

  it("rejects active media and resource tags even with local URLs", () => {
    const result = validateGeneratedHtml(`
      <picture>
        <source srcset="clip.webp">
        <img src="clip.jpg" alt="">
      </picture>
    `);

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("Unsupported")
    });
  });
});
