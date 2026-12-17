# News Canvas Generator Technical Documentation

Last updated: 2026-07-02

## 1. Project Summary

News Canvas Generator is a hosted Next.js application that turns a pasted news story into a standalone interactive HTML explainer. The current implementation uses a staged multiagent pipeline instead of a single broad prompt. Each stage has a narrow editorial responsibility, returns structured data, and passes only the required data to the next stage.

The normal user experience is simple:

1. Paste a news story into the form.
2. Optionally provide a story title and source.
3. Optionally enable reviewer diagnostics.
4. Generate an interactive HTML canvas.
5. Review the editorial plan, interaction plan, sandboxed preview, and optional diagnostics/run trace.

The product boundary remains a `GenerateResult`:

```ts
type GenerateResult = {
  summary: string;
  editorialPlan: string[];
  interactionPlan: string[];
  html: string;
  warnings: string[];
};
```

The staged pipeline improves quality and debuggability by separating evidence extraction, visual planning, HTML composition, and HTML repair.

## 2. Technology Stack

- Framework: Next.js App Router
- UI: React, TypeScript, plain CSS
- Icons: `lucide-react`
- Model orchestration: `@openai/agents`
- Structured validation: Zod
- Unit/component tests: Vitest, React Testing Library, jsdom
- Browser tests: Playwright
- Runtime: Node.js 22 or newer

Important environment variables:

```bash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.5
ENABLE_NEWS_CANVAS_BENCHMARK=false
```

`OPENAI_API_KEY` is required for live generation. `OPENAI_MODEL` defaults to `gpt-5.5` if not set. `ENABLE_NEWS_CANVAS_BENCHMARK=true` enables the one-shot baseline comparison route and benchmark page.

## 3. Repository Structure

The most important directories and files are:

```text
app/
  page.tsx                         Main generator page
  layout.tsx                       App metadata and global layout
  globals.css                      Global UI styles
  api/generate/route.ts            Main generation API
  benchmark/page.tsx               Manual benchmark page
  api/benchmark/one-shot/route.ts  Env-gated one-shot baseline API

components/
  news-canvas-generator.tsx        Main form and client state
  result-view.tsx                  Editorial plan, preview, diagnostics slots
  diagnostics-panel.tsx            Compact reviewer diagnostics
  run-trace-panel.tsx              Expandable pipeline trace
  error-banner.tsx                 Client error display
  benchmark/benchmark-reviewer.tsx Manual staged-vs-baseline reviewer UI

lib/
  types.ts                         Public request/result/error types
  story-validation.ts              Request-level story validation
  parse-generate-result.ts         Agent result parser and schema guard
  html-safety.ts                   Deterministic generated HTML safety gate
  pipeline/
    news-canvas-pipeline.ts        Main staged orchestration
    types.ts                       Stage schemas and pipeline contracts
    agents/                        OpenAI Agents SDK wrappers
    prompts/                       Prompt builders for each stage
    playbooks/                     Story-family playbook registry
  agent/                           Older one-shot generator baseline
  evaluation/                      Benchmark article fixtures and baseline wrapper

tests/
  unit/                            Schema, parser, playbook, pipeline tests
  api/                             API route tests
  components/                      React component tests
  e2e/                             Playwright browser tests

docs/
  superpowers/                     Earlier design and implementation planning docs
  news-canvas-technical-documentation.md
```

## 4. Main User Flow

The main UI is implemented by `components/news-canvas-generator.tsx`.

Step by step:

1. The user enters:
   - optional `title`
   - optional `source`
   - required `story`
   - optional `includeDiagnostics`
2. The client sends:

```ts
POST /api/generate
Content-Type: application/json

{
  "title": "...",
  "source": "...",
  "story": "...",
  "includeDiagnostics": true
}
```

3. The API route validates and normalizes the request.
4. The route calls `runNewsCanvasPipeline`.
5. The pipeline returns:
   - `result`
   - optional `diagnostics`
   - optional `runTrace`
6. The client renders:
   - editorial summary and plans
   - sandboxed iframe preview
   - optional reviewer diagnostics panel
   - optional run trace panel

## 5. Server Request Flow

The generation endpoint is `app/api/generate/route.ts`.

It performs these steps:

1. Parse JSON from the request.
2. Validate request shape with `GenerateRequestSchema`.
3. Validate story length and trim fields with `validateStoryInput`.
4. Run `runNewsCanvasPipeline`.
5. Return a typed `GenerateApiResponse`.
6. Convert known `PipelineError`s into stable app errors.
7. Convert missing `OPENAI_API_KEY` into `CONFIGURATION_ERROR`.
8. Convert unknown generation failures into retryable `GENERATION_ERROR`.

Story validation lives in `lib/story-validation.ts`:

- Empty story: rejected.
- Minimum story length: 120 characters.
- Maximum story length: 20,000 characters.
- Title and source are trimmed and normalized to `undefined` when empty.

## 6. Multiagent Pipeline Overview

The core orchestrator is `lib/pipeline/news-canvas-pipeline.ts`.

Pipeline steps:

1. Run triage/evidence extraction.
2. Select a story-family playbook.
3. Run editorial/visual planning.
4. Run HTML composition.
5. Parse and validate the generated result.
6. Validate generated HTML.
7. If HTML is safe, return it.
8. If HTML is unsafe, run one repair attempt.
9. Validate repaired HTML.
10. Return repaired HTML or fail closed with `UNSAFE_HTML`.

High-level flow:

```mermaid
flowchart TD
  A[Client form] --> B[POST /api/generate]
  B --> C[GenerateRequestSchema]
  C --> D[validateStoryInput]
  D --> E[Triage / evidence agent]
  E --> F[selectPlaybook]
  F --> G[Editorial / visual planner agent]
  G --> H[HTML composer agent]
  H --> I[parseGenerateResult]
  I --> J[validateGeneratedHtml]
  J -->|safe| K[Return result]
  J -->|unsafe| L[HTML repair agent]
  L --> M[parse repaired result]
  M --> N[validate repaired HTML]
  N -->|safe| K
  N -->|unsafe| O[UNSAFE_HTML]
```

## 7. Agent Stages

All live model stages use `runStructuredAgent` in `lib/pipeline/agents/run-structured-agent.ts`.

The wrapper:

- Requires `OPENAI_API_KEY`.
- Uses `OPENAI_MODEL` or `gpt-5.5`.
- Creates an `Agent` with a Zod `outputType`.
- Calls `run(agent, prompt)`.
- Parses `result.finalOutput` through the Zod schema.

### 7.1 Triage / Evidence Agent

File: `lib/pipeline/agents/triage-evidence-agent.ts`

Prompt builder: `lib/pipeline/prompts/triage-evidence.ts`

This is the only staged agent that receives the full raw story.

Responsibilities:

- Classify the story family.
- Identify beat and sensitivity.
- Estimate confidence.
- Decide whether fallback should be used.
- Extract grounded actors, events, numbers, claims, quotes, caveats, unknowns, and excerpts.
- Attach evidence IDs to every extracted item that requires grounding.

Output schema: `TriageEvidenceResultSchema`.

### 7.2 Playbook Selector

File: `lib/pipeline/playbooks/index.ts`

The selector chooses a story-family playbook using the triage output.

Supported playbooks:

- `conflict-dispute`
- `crisis-incident`
- `policy-money`
- `investigation-accountability`
- `generic-fallback`

The selector falls back to `generic-fallback` when:

- `triage.useFallback` is true
- `triage.confidence` is below `0.65`
- `triage.storyFamily` is already `generic-fallback`

Each playbook includes:

- `id`
- `label`
- `instructions`
- `preferredModules`
- `risks`

### 7.3 Editorial / Visual Planner Agent

File: `lib/pipeline/agents/editorial-visual-planner-agent.ts`

Prompt builder: `lib/pipeline/prompts/editorial-visual-planner.ts`

Inputs:

- triage/evidence output
- selected playbook instructions

Responsibilities:

- Define the reader job.
- Define the thesis.
- Create section order.
- Choose visual modules.
- Define color semantics.
- Define interaction plan.
- List omissions and warnings.
- Attach evidence IDs to every planned section and module.

Output schema: `EditorialVisualPlanSchema`.

Supported module types:

- `hero-summary`
- `compare-cards`
- `timeline`
- `number-breakdown`
- `claim-response`
- `status-board`
- `decision-tree`
- `quote-strip`
- `context-block`
- `next-steps`

### 7.4 HTML Composer Agent

File: `lib/pipeline/agents/html-composer-agent.ts`

Prompt builder: `lib/pipeline/prompts/html-composer.ts`

Inputs:

- structured evidence
- editorial/visual plan
- selected playbook instructions

The composer does not receive the full raw story. This keeps the final rendering stage grounded in the structured evidence and selected excerpts.

Responsibilities:

- Produce the final `GenerateResult`.
- Generate a complete standalone HTML document.
- Use inline CSS and inline JavaScript only.
- Avoid external resources, forms, storage, network calls, popups, and top-window navigation.
- Keep user-visible text in the same language as the source story.

Output schema: `HtmlComposerOutputSchema`.

### 7.5 HTML Repair Agent

File: `lib/pipeline/agents/html-repair-agent.ts`

Prompt builder: `lib/pipeline/prompts/html-repair.ts`

The repair agent runs only when `validateGeneratedHtml` rejects the first HTML output.

Inputs:

- triage/evidence output
- editorial/visual plan
- unsafe HTML
- safety failure reason

Responsibilities:

- Remove or replace unsafe constructs.
- Preserve the planned editorial structure where possible.
- Preserve same-language output.
- Return a new structured `HtmlComposerOutput`.

The pipeline allows exactly one repair attempt. If the repaired HTML is still unsafe, the request fails closed with `UNSAFE_HTML`.

## 8. Prompt Design

Prompt builders live in `lib/pipeline/prompts/`.

Shared prompt utilities live in `lib/pipeline/prompts/shared.ts`.

The shared source-language rule is:

```text
Preserve language: all user-visible text you write must use the same language as the source story. Do not translate to English unless the source story is English.
```

This rule is included in:

- triage/evidence prompt
- editorial/visual planner prompt
- HTML composer prompt
- HTML repair prompt
- one-shot baseline prompt

Important grounding choices:

- The triage/evidence prompt sees the full story.
- Later stages see structured evidence, excerpts, and plans.
- The composer is explicitly told not to infer facts beyond evidence IDs and excerpts.
- Every stage is told to return only the structured schema output.
- Stages are told not to reveal hidden chain of thought.

## 9. Data Contracts

### 9.1 Public Request

Defined in `lib/types.ts`.

```ts
type GenerateRequest = {
  title?: string;
  source?: string;
  story: string;
  includeDiagnostics?: boolean;
};
```

### 9.2 Public Success Response

```ts
type ApiSuccess = {
  ok: true;
  result: GenerateResult;
  diagnostics?: NewsCanvasDiagnostics;
  runTrace?: PipelineRunTrace;
};
```

`diagnostics` and `runTrace` are returned only when requested by setting `includeDiagnostics`.

### 9.3 Public Failure Response

```ts
type ApiFailure = {
  ok: false;
  error: {
    code:
      | "VALIDATION_ERROR"
      | "CONFIGURATION_ERROR"
      | "GENERATION_ERROR"
      | "GENERATION_FORMAT_ERROR"
      | "UNSAFE_HTML"
      | "UNKNOWN_ERROR";
    message: string;
    retryable?: boolean;
    detail?: string;
  };
};
```

### 9.4 Reviewer Diagnostics

```ts
type NewsCanvasDiagnostics = {
  storyFamily: StoryFamily;
  confidence: number;
  selectedPlaybook: string;
  usedFallback: boolean;
  fallbackReason?: string;
  evidenceCounts: {
    actors: number;
    timelineEvents: number;
    numbers: number;
    claims: number;
    quotes: number;
    excerpts: number;
  };
  repairedHtml: boolean;
  safetyFailureReason?: string;
  stageTimingsMs: {
    triageEvidence: number;
    editorialVisualPlan: number;
    htmlComposition: number;
    htmlRepair?: number;
  };
};
```

### 9.5 Run Trace

Defined in `lib/pipeline/types.ts`.

```ts
type PipelineRunTrace = {
  input: PipelineInput;
  triage: TriageEvidenceResult;
  selectedPlaybook: string;
  usedFallback: boolean;
  plan: EditorialVisualPlan;
  composed: HtmlComposerOutput;
  repair?: {
    safetyFailureReason: string;
    output: HtmlComposerOutput;
  };
  finalHtml: string;
};
```

The run trace is for debugging and review. It exposes structured stage outputs and final HTML, but not hidden chain of thought.

## 10. HTML Safety Model

Generated HTML is treated as untrusted. It is validated server-side before being returned to the client and rendered inside a sandboxed iframe.

The validator is `lib/html-safety.ts`.

It rejects:

- empty HTML
- forms
- iframes, objects, embeds, frames
- base tags
- `meta http-equiv`
- external script tags
- external stylesheet/preload links
- network or data URL loading attributes
- network-loading CSS URLs
- `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`
- browser storage APIs such as `localStorage` and `indexedDB`
- top-window navigation
- popup/navigation APIs such as `window.open` and `location.assign`
- `onsubmit`, `onload`, and `onerror` inline handlers
- active media/resource tags such as `audio`, `video`, `source`, `picture`, `track`

It allows:

- common semantic HTML
- inline scripts without external loading
- inline styles
- local controls such as buttons, selects, textareas, outputs, and canvas
- static SVG helper tags and gradients
- inert generated wrapper tags such as `contentpanels` or `storycard`

The inert wrapper tag behavior prevents harmless LLM-invented container tags from blocking generation while still blocking known browser-active/resource-loading tags.

Rendering happens in:

```tsx
<iframe
  title="Generated interactive preview"
  sandbox="allow-scripts"
  srcDoc={result.html}
/>
```

The iframe can run inline scripts for local interactions, but it cannot navigate or access privileged parent page capabilities.

## 11. Final Display

The final display is implemented by:

- `components/news-canvas-generator.tsx`
- `components/result-view.tsx`
- `components/diagnostics-panel.tsx`
- `components/run-trace-panel.tsx`
- `app/globals.css`

### 11.1 Page Layout

The page uses a two-column work surface on desktop:

```text
+---------------------------+--------------------------------------------+
| Input panel               | Output panel                               |
|                           |                                            |
| Story title               | +----------------+ +---------------------+ |
| Source                    | | Editorial Plan | | Preview iframe      | |
| Story textarea            | | Summary        | | Generated HTML app  | |
| Reviewer diagnostics      | | Story plan     | |                     | |
| Generate button           | | Interaction    | |                     | |
|                           | +----------------+ +---------------------+ |
|                           |                                            |
|                           | Reviewer diagnostics, when present         |
|                           | Run trace, when present                    |
+---------------------------+--------------------------------------------+
```

At widths below `980px`, the layout stacks into a single column.

### 11.2 Input Panel

The input panel contains:

- story title input
- source input
- story textarea
- reviewer diagnostics checkbox
- generate button

While a request is running, the button shows a spinner and the label changes to `Generating`.

### 11.3 Editorial Plan Panel

The left result panel displays:

- `result.summary`
- `result.editorialPlan` as "Story Structure"
- `result.interactionPlan` as "Interaction Plan"
- `result.warnings`, when any exist

This is visible planning information for the user and reviewer. It is not hidden chain of thought.

### 11.4 Preview Panel

The right result panel displays `result.html` inside the sandboxed iframe.

This is the final generated interactive canvas. It is intended to be self-contained:

- complete HTML document
- inline CSS
- inline JavaScript
- no external assets
- no network calls

### 11.5 Reviewer Diagnostics Panel

When `includeDiagnostics` is true and diagnostics are returned, the UI renders an expandable `Reviewer diagnostics` panel.

It shows:

- story family
- confidence
- selected playbook
- fallback status and fallback reason
- repair status
- safety failure reason, if repair was needed
- evidence counts

### 11.6 Run Trace Panel

When `includeDiagnostics` is true and `runTrace` is returned, the UI renders an expandable `Run trace` panel.

It shows:

- input request
- triage/evidence output
- selected playbook and fallback status
- editorial/visual plan
- HTML composer output
- HTML repair output, if used
- final HTML source

This panel is the primary way to inspect what happened at each step of the multiagent workflow.

## 12. Benchmark And Evaluation Path

The normal app uses the staged pipeline.

The older one-shot generator remains available only as a benchmark baseline:

- `lib/agent/news-canvas-agent.ts`
- `lib/agent/prompt.ts`
- `lib/evaluation/one-shot-baseline.ts`
- `app/api/benchmark/one-shot/route.ts`
- `app/benchmark/page.tsx`
- `components/benchmark/benchmark-reviewer.tsx`

The benchmark route is disabled unless:

```bash
ENABLE_NEWS_CANVAS_BENCHMARK=true
```

The benchmark page compares:

- staged pipeline output
- one-shot baseline output

It uses curated fixture stories from `lib/evaluation/benchmark-articles.ts`.

This is intended for manual qualitative comparison, not automated scoring.

## 13. Error Handling

Errors are normalized into `AppError`.

Common cases:

- Invalid request shape: `VALIDATION_ERROR`
- Empty/short/long story: `VALIDATION_ERROR`
- Missing API key: `CONFIGURATION_ERROR`
- Agent output cannot be parsed: `GENERATION_FORMAT_ERROR`
- Safety validator blocks HTML after repair: `UNSAFE_HTML`
- Unknown model/service failure: `GENERATION_ERROR`
- Client fetch failure before server response: `UNKNOWN_ERROR`

The UI renders errors through `components/error-banner.tsx`.

The pipeline uses `PipelineError` to carry HTTP status and public error data out to the API route.

## 14. Testing Strategy

The project intentionally avoids live OpenAI calls in CI-oriented tests.

### Unit Tests

Located in `tests/unit/`.

Covered areas include:

- request and response schemas
- story validation
- result parsing
- HTML safety validator
- playbook selection
- prompt boundaries
- stage schemas
- pipeline orchestration with mocked agents

### API Tests

Located in `tests/api/`.

Covered areas include:

- `/api/generate` validation
- pipeline success response
- diagnostics forwarding
- run-trace forwarding
- pipeline error mapping
- benchmark one-shot route gating

### Component Tests

Located in `tests/components/`.

Covered areas include:

- input form rendering
- generation state handling
- API error display
- diagnostics request and expansion
- run-trace expansion
- benchmark reviewer behavior

### End-to-End Tests

Located in `tests/e2e/`.

Playwright tests mock API responses and verify:

- generated preview rendering inside the iframe
- diagnostics expansion
- run-trace expansion

### Verification Commands

```bash
npm run test
npm run build
npm run test:e2e
npm run verify
```

`npm run verify` runs tests, production build, and Playwright tests.

## 15. Local Development

Setup:

```bash
npm install
cp .env.example .env.local
```

Set:

```bash
OPENAI_API_KEY=...
```

Run the app:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Enable the benchmark page:

```bash
ENABLE_NEWS_CANVAS_BENCHMARK=true
npm run dev
```

Open:

```text
http://localhost:3000/benchmark
```

## 16. Current Strengths

- Staged responsibilities reduce the burden on one large prompt.
- Only the first stage receives the raw story.
- Later stages are grounded in structured evidence and excerpts.
- Zod schemas enforce stable contracts at model boundaries.
- Playbook selection makes story framing explicit.
- Safety validation fails closed and attempts only one repair.
- The final preview is sandboxed.
- Reviewer diagnostics expose high-level pipeline state.
- Run trace exposes stage outputs and final HTML for debugging.
- One-shot baseline remains available for manual comparison without affecting normal generation.

## 17. Known Limitations And Future Improvements

Current limitations:

- Live model outputs can still vary between runs.
- The safety validator is regex-based and conservative rather than a full DOM sanitizer.
- The run trace is returned in the response only for the current run; it is not persisted server-side.
- The benchmark page is manual and qualitative.
- The final HTML is inspectable in the run trace, but the normal user view prioritizes preview over source.
- The system does not yet provide automated scoring for factual grounding or visual quality.

Potential future improvements:

- Persist run traces for reviewer sessions.
- Add downloadable trace artifacts for debugging.
- Add an explicit "copy final HTML" control.
- Add automated rubric-based benchmark scoring.
- Add a structured audit of evidence IDs used in final HTML.
- Add DOM-based sanitization in addition to the current safety rules.
- Add richer visual regression tests for generated preview containers.

## 18. Implementation Milestones

Recent feature milestones on the current branch:

1. Added staged multiagent orchestration.
2. Routed `/api/generate` through the staged pipeline.
3. Added reviewer diagnostics.
4. Added benchmark review surface and one-shot baseline route.
5. Expanded HTML safety allowlist for safe semantic tags.
6. Allowed generated line breaks and inert wrapper tags.
7. Added source-language preservation prompts.
8. Added run-trace response and UI panel.

## 19. Operational Notes

- Do not expose hidden chain of thought. The displayed plans and traces are structured outputs intended for review.
- Keep `includeDiagnostics` optional because run traces can be large.
- Keep the one-shot baseline out of the normal product route.
- When changing prompts, update prompt boundary tests.
- When changing HTML safety rules, add validator tests for both allowed and blocked examples.
- When changing response types, update API and component tests together.
- When changing display behavior, run the Playwright suite.
