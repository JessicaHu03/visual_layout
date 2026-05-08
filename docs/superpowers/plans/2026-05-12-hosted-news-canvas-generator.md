# Hosted News Canvas Generator Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a hosted Next.js web app that turns a pasted news story into a one-shot Canvas-style interactive HTML explainer with visible planning notes, source code, and a sandboxed preview.

**Architecture:** The browser submits story text to a server-side Next.js route. The route validates input, runs an OpenAI Agents SDK agent with Zod structured output, validates the returned HTML with a deterministic allowlist gate, and returns a stable JSON result. The client renders planning notes, source, and an iframe `srcDoc` preview using `sandbox="allow-scripts"` only.

**Tech Stack:** Next.js App Router, React, TypeScript, OpenAI Agents SDK (`@openai/agents`), Zod, Vitest, React Testing Library, Playwright, plain CSS, lucide-react icons.

---

## References

- Spec: `docs/superpowers/specs/2026-05-12-hosted-news-canvas-generator-design.md`
- OpenAI Agents SDK overview: https://developers.openai.com/api/docs/guides/agents
- OpenAI Agents SDK TypeScript quickstart: https://openai.github.io/openai-agents-js/guides/quickstart/
- OpenAI Agents SDK output types: https://openai.github.io/openai-agents-js/guides/agents/
- Latest OpenAI model guide checked on 2026-05-12: https://developers.openai.com/api/docs/guides/latest-model

## File Structure

- Create `package.json` - scripts, runtime dependencies, and dev dependencies.
- Create `tsconfig.json` - strict TypeScript config with `@/*` path alias.
- Create `next.config.ts` - minimal Next.js config.
- Create `next-env.d.ts` - Next.js generated type reference placeholder.
- Create `vitest.config.ts` - unit/component test config with jsdom.
- Create `vitest.setup.ts` - Testing Library matchers.
- Create `playwright.config.ts` - E2E config.
- Create `.env.example` - hosted runtime environment variables.
- Modify `.gitignore` - add app/test/build artifacts already expected by this project.
- Create `app/layout.tsx` - root HTML shell and metadata.
- Create `app/page.tsx` - server page rendering the client generator component.
- Create `app/globals.css` - work-focused UI styling.
- Create `app/api/generate/route.ts` - generation API route.
- Create `components/news-canvas-generator.tsx` - client form, fetch state, result rendering.
- Create `components/result-view.tsx` - planning/source/iframe result display.
- Create `components/error-banner.tsx` - consistent error surface.
- Create `lib/types.ts` - shared request/result/error types and schemas.
- Create `lib/story-validation.ts` - story length and required-field validation.
- Create `lib/parse-generate-result.ts` - defensive normalization for agent output.
- Create `lib/html-safety.ts` - allowlist validator for generated HTML.
- Create `lib/agent/prompt.ts` - editorial generator prompt.
- Create `lib/agent/news-canvas-agent.ts` - Agents SDK integration.
- Create `lib/agent/runner.ts` - injectable agent-runner interface.
- Create `tests/unit/story-validation.test.ts` - validation tests.
- Create `tests/unit/parse-generate-result.test.ts` - parser tests.
- Create `tests/unit/html-safety.test.ts` - safety validator tests.
- Create `tests/api/generate-route.test.ts` - API tests with mocked runner.
- Create `tests/components/news-canvas-generator.test.tsx` - UI state tests.
- Create `tests/e2e/generate.spec.ts` - mocked end-to-end smoke test.

## Chunk 1: Project Scaffold

### Task 1: Add Next.js/Test Tooling Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `next-env.d.ts`
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`
- Create: `playwright.config.ts`
- Create: `.env.example`
- Modify: `.gitignore`

- [ ] **Step 1: Create package manifest**

Create `package.json`:

```json
{
  "name": "hosted-news-canvas-generator",
  "version": "0.1.0",
  "private": true,
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "verify": "npm run test && npm run build && npm run test:e2e"
  }
}
```

- [ ] **Step 2: Create TypeScript config**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "es2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./*"]
    },
    "plugins": [
      {
        "name": "next"
      }
    ]
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create app/test config files**

Create `next.config.ts`:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

Create `next-env.d.ts`:

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />

// This file is maintained by Next.js.
```

Create `vitest.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"]
  },
  resolve: {
    alias: {
      "@": new URL(".", import.meta.url).pathname
    }
  }
});
```

Create `vitest.setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

Create `playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  },
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ]
});
```

- [ ] **Step 4: Create env example and update ignore file**

Create `.env.example`:

```bash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.5
```

Ensure `.gitignore` includes:

```gitignore
.superpowers/
node_modules/
.next/
coverage/
test-results/
playwright-report/
.env.local
```

- [ ] **Step 5: Install dependencies**

Run:

```bash
npm install next react react-dom @openai/agents zod lucide-react
npm install -D typescript @types/node @types/react @types/react-dom vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @playwright/test
```

Expected: `package-lock.json` is created, `package.json` is updated with resolved dependency versions, and dependencies install without errors. Do not hand-pin package versions unless the install exposes an incompatibility that needs a deliberate downgrade.

- [ ] **Step 6: Run initial tests**

Run:

```bash
npm run test
```

Expected: Vitest exits cleanly with no tests found or all discovered tests passing.

- [ ] **Step 7: Commit scaffold**

```bash
git add package.json package-lock.json tsconfig.json next.config.ts next-env.d.ts vitest.config.ts vitest.setup.ts playwright.config.ts .env.example .gitignore
git commit -m "chore: scaffold hosted news canvas app"
```

## Chunk 2: Shared Domain Contracts

### Task 2: Define Shared Types and Story Validation

**Files:**
- Create: `lib/types.ts`
- Create: `lib/story-validation.ts`
- Test: `tests/unit/story-validation.test.ts`

- [ ] **Step 1: Write failing validation tests**

Create `tests/unit/story-validation.test.ts`:

```ts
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
    const result = validateStoryInput({ story: "x".repeat(20001) });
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
```

- [ ] **Step 2: Run the failing test**

Run:

```bash
npm run test -- tests/unit/story-validation.test.ts
```

Expected: FAIL because `@/lib/story-validation` does not exist.

- [ ] **Step 3: Add shared types**

Create `lib/types.ts`:

```ts
import { z } from "zod";

export const GenerateRequestSchema = z.object({
  title: z.string().optional(),
  source: z.string().optional(),
  story: z.string()
});

export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

export const GenerateResultSchema = z.object({
  summary: z.string().min(1),
  editorialPlan: z.array(z.string().min(1)).min(1),
  interactionPlan: z.array(z.string().min(1)).min(1),
  html: z.string().min(1),
  warnings: z.array(z.string()).default([])
});

export type GenerateResult = z.infer<typeof GenerateResultSchema>;

export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "CONFIGURATION_ERROR"
  | "GENERATION_ERROR"
  | "GENERATION_FORMAT_ERROR"
  | "UNSAFE_HTML"
  | "UNKNOWN_ERROR";

export type AppError = {
  code: AppErrorCode;
  message: string;
  retryable?: boolean;
  detail?: string;
};

export type ApiSuccess = {
  ok: true;
  result: GenerateResult;
};

export type ApiFailure = {
  ok: false;
  error: AppError;
};

export type GenerateApiResponse = ApiSuccess | ApiFailure;
```

- [ ] **Step 4: Add story validation implementation**

Create `lib/story-validation.ts`:

```ts
import type { AppError, GenerateRequest } from "@/lib/types";

const MIN_STORY_LENGTH = 120;
const MAX_STORY_LENGTH = 20_000;

type ValidationResult =
  | { ok: true; value: GenerateRequest }
  | { ok: false; error: AppError };

export function validateStoryInput(input: GenerateRequest): ValidationResult {
  const story = input.story.trim();
  const title = input.title?.trim() || undefined;
  const source = input.source?.trim() || undefined;

  if (!story) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Paste a news story before generating a canvas."
      }
    };
  }

  if (story.length < MIN_STORY_LENGTH) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Story must be at least ${MIN_STORY_LENGTH} characters.`
      }
    };
  }

  if (story.length > MAX_STORY_LENGTH) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Story must be 20,000 characters or fewer."
      }
    };
  }

  return {
    ok: true,
    value: { title, source, story }
  };
}
```

- [ ] **Step 5: Run validation tests**

Run:

```bash
npm run test -- tests/unit/story-validation.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit validation contracts**

```bash
git add lib/types.ts lib/story-validation.ts tests/unit/story-validation.test.ts
git commit -m "feat: add story validation contracts"
```

### Task 3: Add Structured Result Parser

**Files:**
- Create: `lib/parse-generate-result.ts`
- Test: `tests/unit/parse-generate-result.test.ts`

- [ ] **Step 1: Write failing parser tests**

Create `tests/unit/parse-generate-result.test.ts`:

```ts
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
    const result = parseGenerateResult(`Here is the result:\n\`\`\`json\n${JSON.stringify(validObject)}\n\`\`\``);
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
```

- [ ] **Step 2: Run the failing parser tests**

Run:

```bash
npm run test -- tests/unit/parse-generate-result.test.ts
```

Expected: FAIL because `@/lib/parse-generate-result` does not exist.

- [ ] **Step 3: Implement parser**

Create `lib/parse-generate-result.ts`:

```ts
import { GenerateResultSchema, type AppError, type GenerateResult } from "@/lib/types";

type ParseResult =
  | { ok: true; value: GenerateResult }
  | { ok: false; error: AppError };

export function parseGenerateResult(input: unknown): ParseResult {
  const candidate = typeof input === "string" ? parseStringCandidate(input) : input;
  if (candidate === undefined) {
    return formatError("Agent returned text that was not valid JSON.");
  }

  const parsed = GenerateResultSchema.safeParse(candidate);
  if (!parsed.success) {
    return formatError("Agent output did not match the expected generation schema.");
  }

  return { ok: true, value: parsed.data };
}

function parseStringCandidate(value: string): unknown | undefined {
  const trimmed = value.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const jsonText = fenced?.[1] ?? trimmed;

  try {
    return JSON.parse(jsonText);
  } catch {
    return undefined;
  }
}

function formatError(message: string): ParseResult {
  return {
    ok: false,
    error: {
      code: "GENERATION_FORMAT_ERROR",
      message,
      retryable: true
    }
  };
}
```

- [ ] **Step 4: Run parser tests**

Run:

```bash
npm run test -- tests/unit/parse-generate-result.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit parser**

```bash
git add lib/parse-generate-result.ts tests/unit/parse-generate-result.test.ts
git commit -m "feat: parse structured canvas results"
```

## Chunk 3: HTML Safety Gate

### Task 4: Add Generated HTML Safety Validator

**Files:**
- Create: `lib/html-safety.ts`
- Test: `tests/unit/html-safety.test.ts`

- [ ] **Step 1: Write failing safety tests**

Create `tests/unit/html-safety.test.ts`:

```ts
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

  it("rejects external scripts", () => {
    const result = validateGeneratedHtml(`<script src="https://example.com/app.js"></script>`);
    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("external script")
    });
  });

  it("rejects network loading attributes", () => {
    const result = validateGeneratedHtml(`<img src="https://example.com/photo.jpg" alt="">`);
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

  it("rejects storage APIs", () => {
    const result = validateGeneratedHtml(`<script>localStorage.setItem("x", "y")</script>`);
    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("storage")
    });
  });

  it("rejects navigation attempts", () => {
    const result = validateGeneratedHtml(`<script>window.top.location = "https://example.com"</script>`);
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
```

- [ ] **Step 2: Run failing safety tests**

Run:

```bash
npm run test -- tests/unit/html-safety.test.ts
```

Expected: FAIL because `@/lib/html-safety` does not exist.

- [ ] **Step 3: Implement safety validator**

Create `lib/html-safety.ts`:

```ts
type HtmlSafetyResult =
  | { ok: true }
  | { ok: false; reason: string };

const FORBIDDEN_TAGS = [
  /<form[\s>]/i,
  /<iframe[\s>]/i,
  /<object[\s>]/i,
  /<embed[\s>]/i,
  /<base[\s>]/i,
  /<meta[^>]+http-equiv/i
];

const ALLOWED_TAGS = new Set([
  "a",
  "article",
  "body",
  "button",
  "caption",
  "circle",
  "div",
  "em",
  "figcaption",
  "figure",
  "footer",
  "g",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "html",
  "input",
  "label",
  "li",
  "line",
  "main",
  "nav",
  "ol",
  "p",
  "path",
  "polygon",
  "polyline",
  "rect",
  "script",
  "section",
  "small",
  "span",
  "strong",
  "style",
  "summary",
  "svg",
  "table",
  "tbody",
  "td",
  "text",
  "th",
  "thead",
  "tr",
  "ul"
]);

const FORBIDDEN_PATTERNS = [
  { pattern: /<script[^>]+\bsrc\s*=/i, reason: "Generated HTML cannot include external script tags." },
  { pattern: /<link[^>]+\bhref\s*=/i, reason: "Generated HTML cannot include external stylesheets or preload links." },
  { pattern: /\b(?:src|href|poster)\s*=\s*["']\s*(?:https?:|\/\/|data:)/i, reason: "Generated HTML cannot include network or data URL loading attributes." },
  { pattern: /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/i, reason: "Generated HTML cannot make network requests." },
  { pattern: /\b(?:localStorage|sessionStorage|indexedDB|caches)\b/i, reason: "Generated HTML cannot use browser storage APIs." },
  { pattern: /\b(?:window|globalThis|self)\.top\b/i, reason: "Generated HTML cannot access top-window navigation." },
  { pattern: /\b(?:location|open)\s*(?:=|\()/i, reason: "Generated HTML cannot trigger navigation or popups." },
  { pattern: /\bon(?:submit|load|error)\s*=/i, reason: "Generated HTML cannot use submit/load/error inline handlers." }
];

export function validateGeneratedHtml(html: string): HtmlSafetyResult {
  const value = html.trim();
  if (!value) {
    return { ok: false, reason: "Generated HTML is empty." };
  }

  for (const tag of FORBIDDEN_TAGS) {
    if (tag.test(value)) {
      return { ok: false, reason: "Generated HTML cannot include forms, nested frames, embeds, base tags, or HTTP-equivalent meta tags." };
    }
  }

  const unsupportedTag = findUnsupportedTag(value);
  if (unsupportedTag) {
    return { ok: false, reason: `Unsupported HTML tag: ${unsupportedTag}.` };
  }

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.pattern.test(value)) {
      return { ok: false, reason: rule.reason };
    }
  }

  return { ok: true };
}

function findUnsupportedTag(html: string): string | undefined {
  const tagPattern = /<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)\b/g;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(html)) !== null) {
    const tagName = match[1].toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) {
      return tagName;
    }
  }

  return undefined;
}
```

- [ ] **Step 4: Run safety tests**

Run:

```bash
npm run test -- tests/unit/html-safety.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit safety gate**

```bash
git add lib/html-safety.ts tests/unit/html-safety.test.ts
git commit -m "feat: validate generated html safety"
```

## Chunk 4: Agent Integration

### Task 5: Add Agents SDK Runner

**Files:**
- Create: `lib/agent/prompt.ts`
- Create: `lib/agent/runner.ts`
- Create: `lib/agent/news-canvas-agent.ts`

- [ ] **Step 1: Create prompt builder**

Create `lib/agent/prompt.ts`:

```ts
import type { GenerateRequest } from "@/lib/types";

export function buildNewsCanvasPrompt(input: GenerateRequest): string {
  const title = input.title ? `Title: ${input.title}\n` : "";
  const source = input.source ? `Source: ${input.source}\n` : "";

  return [
    "Create a one-shot interactive HTML explainer for this news story.",
    "",
    "Requirements:",
    "- Return only the structured output requested by the agent schema.",
    "- Do not reveal hidden chain of thought.",
    "- Provide concise visible editorial planning notes.",
    "- Generate a complete standalone HTML document.",
    "- Use inline CSS and inline JavaScript only.",
    "- Do not use external scripts, external stylesheets, images, fonts, network requests, forms, storage APIs, popups, or top-window navigation.",
    "- Prefer editorial formats such as timelines, explainers, compare cards, decision trees, checklists, annotated numbers, or mini quizzes.",
    "- Make the HTML accessible with semantic headings, buttons, and readable focus states.",
    "",
    `${title}${source}Story:\n${input.story}`
  ].join("\n");
}
```

- [ ] **Step 2: Create runner interface**

Create `lib/agent/runner.ts`:

```ts
import type { GenerateRequest, GenerateResult } from "@/lib/types";

export type AgentRunner = {
  generate(input: GenerateRequest): Promise<GenerateResult>;
};
```

- [ ] **Step 3: Create Agents SDK integration**

Create `lib/agent/news-canvas-agent.ts`:

```ts
import { Agent, run } from "@openai/agents";
import { z } from "zod";
import { buildNewsCanvasPrompt } from "@/lib/agent/prompt";
import type { AgentRunner } from "@/lib/agent/runner";
import { GenerateResultSchema, type GenerateRequest, type GenerateResult } from "@/lib/types";

const NewsCanvasOutput = GenerateResultSchema.extend({
  editorialPlan: z.array(z.string().min(1)).min(1).max(8),
  interactionPlan: z.array(z.string().min(1)).min(1).max(8),
  warnings: z.array(z.string()).max(6).default([])
});

export class NewsCanvasAgentRunner implements AgentRunner {
  async generate(input: GenerateRequest): Promise<GenerateResult> {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured.");
    }

    const agent = new Agent({
      name: "News Canvas Generator",
      model: process.env.OPENAI_MODEL || "gpt-5.5",
      instructions:
        "You are an editorial interactive-demo builder. Produce concise visible planning notes and safe standalone HTML for news explainers. Never reveal hidden chain of thought.",
      outputType: NewsCanvasOutput
    });

    const result = await run(agent, buildNewsCanvasPrompt(input));
    const parsed = NewsCanvasOutput.parse(result.finalOutput);

    return parsed;
  }
}

export const newsCanvasAgentRunner = new NewsCanvasAgentRunner();
```

- [ ] **Step 4: Type-check agent integration**

Run:

```bash
npm run build
```

Expected: build may fail because app files do not exist yet. If failure is only missing `app` entry files, proceed; TypeScript errors in `lib/agent/news-canvas-agent.ts` must be fixed before committing.

- [ ] **Step 5: Commit agent integration**

```bash
git add lib/agent/prompt.ts lib/agent/runner.ts lib/agent/news-canvas-agent.ts
git commit -m "feat: add news canvas agent runner"
```

## Chunk 5: Generation API

### Task 6: Add API Route With Mocked Tests

**Files:**
- Create: `app/api/generate/route.ts`
- Test: `tests/api/generate-route.test.ts`

- [ ] **Step 1: Write failing API tests**

Create `tests/api/generate-route.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/generate/route";
import { newsCanvasAgentRunner } from "@/lib/agent/news-canvas-agent";

vi.mock("@/lib/agent/news-canvas-agent", () => ({
  newsCanvasAgentRunner: {
    generate: vi.fn()
  }
}));

const safeHtml = "<!doctype html><html><body><button>Next</button><script>document.querySelector('button')?.addEventListener('click',()=>{})</script></body></html>";

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects invalid story input before running the agent", async () => {
    const response = await POST(new Request("http://test.local/api/generate", {
      method: "POST",
      body: JSON.stringify({ story: "short" })
    }));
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

    const response = await POST(new Request("http://test.local/api/generate", {
      method: "POST",
      body: JSON.stringify({ story: "This article has enough detail. ".repeat(8) })
    }));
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
      html: "<script src=\"https://example.com/app.js\"></script>",
      warnings: []
    });

    const response = await POST(new Request("http://test.local/api/generate", {
      method: "POST",
      body: JSON.stringify({ story: "This article has enough detail. ".repeat(8) })
    }));
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("UNSAFE_HTML");
  });
});
```

- [ ] **Step 2: Run failing API tests**

Run:

```bash
npm run test -- tests/api/generate-route.test.ts
```

Expected: FAIL because `app/api/generate/route.ts` does not exist.

- [ ] **Step 3: Implement API route**

Create `app/api/generate/route.ts`:

```ts
import { NextResponse } from "next/server";
import { newsCanvasAgentRunner } from "@/lib/agent/news-canvas-agent";
import { validateGeneratedHtml } from "@/lib/html-safety";
import { parseGenerateResult } from "@/lib/parse-generate-result";
import { validateStoryInput } from "@/lib/story-validation";
import { GenerateRequestSchema, type AppError, type GenerateApiResponse } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const requestParse = GenerateRequestSchema.safeParse(json);

    if (!requestParse.success) {
      return errorResponse(400, {
        code: "VALIDATION_ERROR",
        message: "Request body must include a story string."
      });
    }

    const validation = validateStoryInput(requestParse.data);
    if (!validation.ok) {
      return errorResponse(400, validation.error);
    }

    const generated = await newsCanvasAgentRunner.generate(validation.value);
    const parsed = parseGenerateResult(generated);
    if (!parsed.ok) {
      return errorResponse(502, parsed.error);
    }

    const safety = validateGeneratedHtml(parsed.value.html);
    if (!safety.ok) {
      return errorResponse(422, {
        code: "UNSAFE_HTML",
        message: "Generated HTML was blocked by the safety validator.",
        detail: safety.reason,
        retryable: true
      });
    }

    return NextResponse.json<GenerateApiResponse>({
      ok: true,
      result: parsed.value
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (message.includes("OPENAI_API_KEY")) {
      return errorResponse(500, {
        code: "CONFIGURATION_ERROR",
        message: "OpenAI API key is not configured on the server."
      });
    }

    return errorResponse(502, {
      code: "GENERATION_ERROR",
      message: "The generation service failed. Please retry.",
      retryable: true
    });
  }
}

function errorResponse(status: number, error: AppError) {
  return NextResponse.json<GenerateApiResponse>({ ok: false, error }, { status });
}
```

- [ ] **Step 4: Run API tests**

Run:

```bash
npm run test -- tests/api/generate-route.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit API route**

```bash
git add app/api/generate/route.ts tests/api/generate-route.test.ts
git commit -m "feat: add hosted generation api"
```

## Chunk 6: Frontend UI

### Task 7: Add Client Generator UI and Component Tests

**Files:**
- Create: `components/error-banner.tsx`
- Create: `components/result-view.tsx`
- Create: `components/news-canvas-generator.tsx`
- Test: `tests/components/news-canvas-generator.test.tsx`

- [ ] **Step 1: Write failing component tests**

Create `tests/components/news-canvas-generator.test.tsx`:

```tsx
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

describe("NewsCanvasGenerator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the input form", () => {
    render(<NewsCanvasGenerator />);
    expect(screen.getByLabelText(/^Story$/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /generate/i })).toBeInTheDocument();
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
    expect(screen.getByTitle("Generated interactive preview")).toHaveAttribute("sandbox", "allow-scripts");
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
});
```

- [ ] **Step 2: Run failing component tests**

Run:

```bash
npm run test -- tests/components/news-canvas-generator.test.tsx
```

Expected: FAIL because the component files do not exist.

- [ ] **Step 3: Add error banner**

Create `components/error-banner.tsx`:

```tsx
import { AlertTriangle } from "lucide-react";
import type { AppError } from "@/lib/types";

type ErrorBannerProps = {
  error: AppError;
};

export function ErrorBanner({ error }: ErrorBannerProps) {
  return (
    <section className="error-banner" role="alert">
      <AlertTriangle aria-hidden="true" size={18} />
      <div>
        <strong>{error.code.replaceAll("_", " ")}</strong>
        <p>{error.message}</p>
        {error.detail ? <p className="muted">{error.detail}</p> : null}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Add result view**

Create `components/result-view.tsx`:

```tsx
import { Code2, ListChecks, MonitorPlay } from "lucide-react";
import type { GenerateResult } from "@/lib/types";

type ResultViewProps = {
  result: GenerateResult;
};

export function ResultView({ result }: ResultViewProps) {
  return (
    <section className="result-grid" aria-label="Generated canvas result">
      <div className="panel notes-panel">
        <div className="panel-title">
          <ListChecks aria-hidden="true" size={18} />
          <h2>Editorial Plan</h2>
        </div>
        <p>{result.summary}</p>
        <h3>Story Structure</h3>
        <ul>
          {result.editorialPlan.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <h3>Interaction Plan</h3>
        <ul>
          {result.interactionPlan.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {result.warnings.length ? (
          <>
            <h3>Warnings</h3>
            <ul>
              {result.warnings.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <div className="panel preview-panel">
        <div className="panel-title">
          <MonitorPlay aria-hidden="true" size={18} />
          <h2>Preview</h2>
        </div>
        <iframe
          title="Generated interactive preview"
          sandbox="allow-scripts"
          srcDoc={result.html}
        />
      </div>

      <div className="panel source-panel">
        <div className="panel-title">
          <Code2 aria-hidden="true" size={18} />
          <h2>HTML Source</h2>
        </div>
        <pre>{result.html}</pre>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Add generator component**

Create `components/news-canvas-generator.tsx`:

```tsx
"use client";

import { Loader2, Sparkles } from "lucide-react";
import { FormEvent, useState } from "react";
import { ErrorBanner } from "@/components/error-banner";
import { ResultView } from "@/components/result-view";
import type { AppError, GenerateApiResponse, GenerateResult } from "@/lib/types";

export function NewsCanvasGenerator() {
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [story, setStory] = useState("");
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, source, story })
      });
      const body = (await response.json()) as GenerateApiResponse;

      if (!body.ok) {
        setError(body.error);
        return;
      }

      setResult(body.result);
    } catch {
      setError({
        code: "UNKNOWN_ERROR",
        message: "The request failed before the server returned a response.",
        retryable: true
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace-header">
        <div>
          <p className="eyebrow">News Canvas Generator</p>
          <h1>Turn a news story into an interactive HTML explainer</h1>
        </div>
      </section>

      <section className="workspace">
        <form className="input-panel" onSubmit={handleSubmit}>
          <label>
            <span>Story title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Optional" />
          </label>
          <label>
            <span>Source</span>
            <input value={source} onChange={(event) => setSource(event.target.value)} placeholder="Optional" />
          </label>
          <label>
            <span>Story</span>
            <textarea value={story} onChange={(event) => setStory(event.target.value)} rows={16} />
          </label>
          <button type="submit" disabled={isLoading}>
            {isLoading ? <Loader2 className="spin" aria-hidden="true" size={18} /> : <Sparkles aria-hidden="true" size={18} />}
            {isLoading ? "Generating" : "Generate"}
          </button>
        </form>

        <section className="output-panel">
          {error ? <ErrorBanner error={error} /> : null}
          {result ? <ResultView result={result} /> : null}
          {!error && !result ? (
            <div className="empty-state">
              <p>Generated planning notes, preview, and source code will appear here.</p>
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}
```

- [ ] **Step 6: Run component tests**

Run:

```bash
npm run test -- tests/components/news-canvas-generator.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit UI components**

```bash
git add components/error-banner.tsx components/result-view.tsx components/news-canvas-generator.tsx tests/components/news-canvas-generator.test.tsx
git commit -m "feat: add generator interface"
```

### Task 8: Add App Routes and Styling

**Files:**
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/globals.css`

- [ ] **Step 1: Add root layout**

Create `app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "News Canvas Generator",
  description: "Generate sandboxed interactive HTML explainers from news stories."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Add page route**

Create `app/page.tsx`:

```tsx
import { NewsCanvasGenerator } from "@/components/news-canvas-generator";

export default function Page() {
  return <NewsCanvasGenerator />;
}
```

- [ ] **Step 3: Add global CSS**

Create `app/globals.css` with a restrained operational-tool layout:

```css
:root {
  color-scheme: light;
  --bg: #f7f8fa;
  --surface: #ffffff;
  --surface-2: #eef1f5;
  --text: #17202a;
  --muted: #607080;
  --line: #d9e0e8;
  --accent: #0b6f6a;
  --accent-strong: #084f4b;
  --danger: #9f2f2f;
  --danger-bg: #fff0f0;
  --shadow: 0 10px 30px rgba(23, 32, 42, 0.08);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: Arial, Helvetica, sans-serif;
}

button,
input,
textarea {
  font: inherit;
}

.app-shell {
  min-height: 100vh;
  padding: 28px;
}

.workspace-header {
  max-width: 1440px;
  margin: 0 auto 18px;
}

.eyebrow {
  margin: 0 0 4px;
  color: var(--accent);
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: 1.7rem;
  letter-spacing: 0;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(320px, 420px) minmax(0, 1fr);
  gap: 18px;
  max-width: 1440px;
  margin: 0 auto;
  align-items: start;
}

.input-panel,
.panel,
.empty-state,
.error-banner {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: var(--shadow);
}

.input-panel {
  display: grid;
  gap: 14px;
  padding: 18px;
  position: sticky;
  top: 18px;
}

label {
  display: grid;
  gap: 6px;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 700;
}

input,
textarea {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 6px;
  color: var(--text);
  background: #fff;
}

input {
  min-height: 40px;
  padding: 8px 10px;
}

textarea {
  min-height: 280px;
  padding: 12px;
  resize: vertical;
  line-height: 1.5;
}

button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  border: 0;
  border-radius: 6px;
  color: #fff;
  background: var(--accent);
  font-weight: 700;
  cursor: pointer;
}

button:hover {
  background: var(--accent-strong);
}

button:disabled {
  opacity: 0.72;
  cursor: not-allowed;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.output-panel {
  min-width: 0;
}

.result-grid {
  display: grid;
  grid-template-columns: minmax(280px, 0.75fr) minmax(420px, 1.25fr);
  gap: 18px;
}

.panel {
  min-width: 0;
  padding: 16px;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.panel-title h2 {
  margin: 0;
  font-size: 1rem;
}

.notes-panel p,
.notes-panel li {
  line-height: 1.5;
}

.notes-panel h3 {
  margin: 18px 0 8px;
  font-size: 0.95rem;
}

.preview-panel iframe {
  width: 100%;
  min-height: 620px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
}

.source-panel {
  grid-column: 1 / -1;
}

pre {
  max-height: 380px;
  overflow: auto;
  margin: 0;
  padding: 14px;
  border-radius: 6px;
  background: #101820;
  color: #e9f0f7;
  font-size: 0.85rem;
  line-height: 1.5;
  white-space: pre-wrap;
}

.error-banner {
  display: flex;
  gap: 10px;
  padding: 14px;
  margin-bottom: 18px;
  color: var(--danger);
  background: var(--danger-bg);
}

.error-banner p {
  margin: 4px 0 0;
}

.muted {
  color: var(--muted);
}

.empty-state {
  display: grid;
  place-items: center;
  min-height: 380px;
  padding: 24px;
  color: var(--muted);
  text-align: center;
}

@media (max-width: 980px) {
  .app-shell {
    padding: 16px;
  }

  .workspace,
  .result-grid {
    grid-template-columns: 1fr;
  }

  .input-panel {
    position: static;
  }
}
```

- [ ] **Step 4: Run component tests and build**

Run:

```bash
npm run test -- tests/components/news-canvas-generator.test.tsx
npm run build
```

Expected: component tests pass and Next.js build completes.

- [ ] **Step 5: Commit app shell**

```bash
git add app/layout.tsx app/page.tsx app/globals.css
git commit -m "feat: add hosted app shell"
```

## Chunk 7: E2E Smoke Test and Verification

### Task 9: Add Mocked Playwright Smoke Test

**Files:**
- Create: `tests/e2e/generate.spec.ts`

- [ ] **Step 1: Write Playwright test**

Create `tests/e2e/generate.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

test("generates a preview from a mocked API response", async ({ page }) => {
  await page.route("**/api/generate", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        result: {
          summary: "A timeline explainer.",
          editorialPlan: ["Lead with the latest development"],
          interactionPlan: ["Use a clickable timeline"],
          html: "<!doctype html><html><body><h1>Interactive explainer</h1><button>Start</button></body></html>",
          warnings: []
        }
      })
    });
  });

  await page.goto("/");
  await page.getByLabel("Story", { exact: true }).fill("This article has enough detail. ".repeat(8));
  await page.getByRole("button", { name: /generate/i }).click();

  await expect(page.getByText("A timeline explainer.")).toBeVisible();
  await expect(page.frameLocator("iframe[title='Generated interactive preview']").getByText("Interactive explainer")).toBeVisible();
});
```

- [ ] **Step 2: Run E2E test**

Run:

```bash
npm run test:e2e
```

Expected: PASS in Chromium.

- [ ] **Step 3: Commit E2E test**

```bash
git add tests/e2e/generate.spec.ts
git commit -m "test: add mocked generation smoke test"
```

### Task 10: Add README Usage Notes

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update README**

Replace `README.md` contents with:

````md
# Hosted News Canvas Generator

A hosted Next.js app that turns a pasted news story into a one-shot interactive HTML explainer.

## Setup

```bash
npm install
cp .env.example .env.local
```

Set `OPENAI_API_KEY` in `.env.local`. `OPENAI_MODEL` defaults to `gpt-5.5`.

## Development

```bash
npm run dev
```

Open `http://localhost:3000`.

## Verification

```bash
npm run test
npm run build
npm run test:e2e
```

Live OpenAI calls are not used in CI-oriented tests. The API and browser flow are tested with mocked generation responses.
````

- [ ] **Step 2: Commit README**

```bash
git add README.md
git commit -m "docs: add hosted generator usage"
```

### Task 11: Final Verification

**Files:**
- No new files.

- [ ] **Step 1: Run unit and component tests**

Run:

```bash
npm run test
```

Expected: all Vitest tests pass.

- [ ] **Step 2: Run production build**

Run:

```bash
npm run build
```

Expected: Next.js production build succeeds.

- [ ] **Step 3: Run Playwright smoke test**

Run:

```bash
npm run test:e2e
```

Expected: mocked generation flow passes in Chromium.

- [ ] **Step 4: Check git status**

Run:

```bash
git status --short
```

Expected: clean worktree.

- [ ] **Step 5: Start dev server for manual review**

Run:

```bash
npm run dev
```

Expected: server starts, usually at `http://localhost:3000`. Keep the server running and report the URL.

## Plan Review Notes

- The plan keeps generated HTML isolated through `srcDoc` and `sandbox="allow-scripts"` only.
- The plan uses Zod `outputType` because the Agents SDK supports structured outputs through Zod schemas.
- The plan uses mocked API/agent responses in automated tests so CI does not depend on live model calls or credentials.
- Subagent plan review was not dispatched because the current Codex tool policy only permits subagents when the user explicitly asks for delegated/subagent work. A local review pass checked the plan against the approved spec and OpenAI SDK docs.
