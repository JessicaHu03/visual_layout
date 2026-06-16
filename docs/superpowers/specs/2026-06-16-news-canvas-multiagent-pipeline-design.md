# News Canvas Multiagent Pipeline Design

## Summary

Replace the current one-shot news canvas generator with a news-specific staged agent pipeline that improves editorial quality, debuggability, and grounding while keeping the product output as a standalone HTML explainer.

The design is intentionally not a reusable multiagent framework. It should be implemented inside the current hosted news canvas app and should optimize the existing app's article-to-HTML workflow first. Reusable orchestration helpers are acceptable only when they directly simplify this pipeline.

## Goals

- Improve generated news-canvas quality through staged model responsibilities instead of one broad prompt.
- Keep the normal user-facing output as standalone HTML rendered through the existing sandbox and safety validator.
- Support a narrow V1 set of high-value story families:
  - conflict or dispute
  - crisis or incident
  - policy or money explainer
  - investigation or accountability
- Use a generic fallback explainer path for low-confidence or unsupported stories.
- Use separate OpenAI Agents SDK agents for each stage, with Zod structured outputs at every handoff.
- Keep the final HTML composer grounded by giving it structured stage outputs plus selected evidence-backed excerpts, not the full raw story.
- Add a reviewer/debug diagnostics view without making pipeline traces the default user experience.
- Keep the current one-shot generator as an evaluation-only baseline for manual benchmark comparison.

## Non-Goals

- Do not build a general-purpose multiagent framework.
- Do not reintroduce the older dual-track schema-versus-HTML comparison into the normal product flow.
- Do not expose hidden chain of thought.
- Do not let the HTML composer read the full raw story by default.
- Do not add automated rubric scoring in V1.
- Do not run live model calls in CI.
- Do not relax the existing generated HTML safety model.

## Current Baseline

The current app has one server-side generation route, `POST /api/generate`, which validates the request, calls `newsCanvasAgentRunner.generate`, parses the structured result, validates generated HTML, and returns the result to the client.

The current `GenerateResult` shape is still a good product boundary:

```ts
type GenerateResult = {
  summary: string;
  editorialPlan: string[];
  interactionPlan: string[];
  html: string;
  warnings: string[];
};
```

The new pipeline should preserve this result shape for the normal client path, then add optional diagnostics for reviewer/debug use.

## Architecture

The request flow becomes:

1. Validate story input using the existing request validation.
2. Run `triageEvidenceAgent`.
3. Select a story-family playbook or the generic fallback playbook.
4. Run `editorialVisualPlannerAgent`.
5. Run `htmlComposerAgent`.
6. Validate generated HTML using the existing deterministic safety gate.
7. If validation fails, run one `htmlRepairAgent` attempt with the failed HTML, failed safety rule, and plan.
8. Validate repaired HTML.
9. Return the generated result, or fail closed with `UNSAFE_HTML` if repair still fails.

Each stage should be implemented as a named OpenAI Agents SDK agent with a Zod output schema. The pipeline runner owns orchestration, timings, fallback selection, repair limits, and response normalization.

The Agents SDK is a good fit because the workflow has specialized agents, structured outputs, guardrail-like validation, and traceable runs. OpenAI's current guidance recommends Agents SDK patterns for agentic systems that need orchestration, tracing, handoffs, and state management. Its tracing support can capture model calls, handoffs, guardrails, and custom spans for debugging.

## Components

### `lib/pipeline/news-canvas-pipeline.ts`

The server-side orchestration boundary used by the API route.

Responsibilities:

- Accept a validated `GenerateRequest`.
- Run stages in order.
- Select playbooks.
- Track stage timings and metadata.
- Enforce the one-repair-attempt limit.
- Normalize the final result into the existing `GenerateResult` shape.
- Return optional diagnostics for reviewer/debug display.

### `lib/pipeline/types.ts`

Shared Zod schemas and TypeScript types for all stage contracts.

Responsibilities:

- Define pipeline request, stage output, diagnostics, and error types.
- Keep schemas close to the handoff boundaries.
- Prevent downstream code from depending on raw model responses.

### `lib/pipeline/agents/triage-evidence-agent.ts`

The only model stage that receives the full story.

Responsibilities:

- Classify the story family.
- Identify topic beat and sensitivity.
- Assign confidence.
- Decide whether fallback is needed.
- Extract grounded evidence:
  - actors
  - timeline events
  - numbers
  - claims and counterclaims
  - quotes
  - unknowns
  - source caveats
  - selected source excerpts

### `lib/pipeline/agents/editorial-visual-planner-agent.ts`

The planning stage.

Responsibilities:

- Receive triage/evidence output and the selected playbook.
- Choose the reader job, thesis, and explanatory frame.
- Produce section order.
- Choose visual modules and interactions.
- Define color semantics.
- Identify omissions and warnings.
- Attach evidence references to every planned module.

### `lib/pipeline/agents/html-composer-agent.ts`

The final generation stage for normal output.

Responsibilities:

- Receive only structured evidence, selected excerpts, and the editorial/visual plan.
- Generate a complete standalone HTML document.
- Use inline CSS and inline JavaScript only.
- Avoid external scripts, external stylesheets, forms, storage APIs, network requests, popups, and top-window navigation.
- Preserve the planned evidence grounding, section order, visual semantics, and interaction plan.

### `lib/pipeline/agents/html-repair-agent.ts`

The single-attempt safety repair stage.

Responsibilities:

- Receive the unsafe HTML, failed validator reason, generated result metadata, and original plan.
- Return repaired standalone HTML only.
- Preserve the planned editorial structure and interactions where possible.
- Remove or replace unsafe constructs instead of introducing new functionality.

### `lib/pipeline/playbooks/*`

Story-family playbook files or modules.

Responsibilities:

- Encode family-specific extraction priorities and visual strategies.
- Provide examples of suitable modules and interactions.
- Define family-specific risks and omissions.
- Include a generic fallback playbook for unsupported or low-confidence stories.

V1 playbooks:

- `conflict-dispute`
- `crisis-incident`
- `policy-money`
- `investigation-accountability`
- `generic-fallback`

### `app/api/generate/route.ts`

The public generation endpoint.

Responsibilities:

- Keep the existing request validation and error response pattern.
- Call the new pipeline runner instead of the one-shot agent runner.
- Accept an optional `includeDiagnostics` request flag for reviewer/debug use.
- Return the existing success shape plus optional diagnostics when `includeDiagnostics` is true.
- Keep detailed server errors out of client responses.

### Reviewer Diagnostics UI

The normal UI should still foreground the final editorial plan, interaction plan, and HTML preview. A collapsible diagnostics panel should expose pipeline details for review.

Diagnostics should include:

- selected story family
- confidence
- fallback status and reason
- selected playbook
- evidence counts
- warnings
- repair status
- safety failure reason, when applicable
- stage timings

Diagnostics should not show hidden chain of thought or raw model internals.

## Stage Contracts

### `TriageEvidenceResult`

```ts
type StoryFamily =
  | "conflict-dispute"
  | "crisis-incident"
  | "policy-money"
  | "investigation-accountability"
  | "generic-fallback";

type TriageEvidenceResult = {
  storyFamily: StoryFamily;
  beat: string;
  sensitivity: "low" | "medium" | "high";
  confidence: number;
  useFallback: boolean;
  fallbackReason?: string;
  summary: string;
  actors: Array<{
    name: string;
    role: string;
    stance?: string;
  }>;
  timelineEvents: Array<{
    label: string;
    date?: string;
    evidenceIds: string[];
  }>;
  numbers: Array<{
    label: string;
    value: string;
    context: string;
    evidenceIds: string[];
  }>;
  claims: Array<{
    claimant: string;
    claim: string;
    status: "supported" | "disputed" | "unclear";
    evidenceIds: string[];
  }>;
  quotes: Array<{
    speaker?: string;
    quote: string;
    evidenceIds: string[];
  }>;
  unknowns: string[];
  sourceCaveats: string[];
  excerpts: Array<{
    id: string;
    sourceLabel: string;
    text: string;
    purpose: string;
    evidenceIds: string[];
  }>;
};
```

`confidence` should be normalized from `0` to `1`. If confidence is below the implementation threshold, the pipeline should use the generic fallback playbook even if a closest family is present.

### `EditorialVisualPlan`

```ts
type EditorialVisualPlan = {
  readerJob: string;
  thesis: string;
  sectionOrder: Array<{
    id: string;
    title: string;
    purpose: string;
    evidenceIds: string[];
  }>;
  modules: Array<{
    id: string;
    type:
      | "hero-summary"
      | "compare-cards"
      | "timeline"
      | "number-breakdown"
      | "claim-response"
      | "status-board"
      | "decision-tree"
      | "quote-strip"
      | "context-block"
      | "next-steps";
    title: string;
    purpose: string;
    evidenceIds: string[];
  }>;
  colorSemantics: Array<{
    token: string;
    meaning: string;
  }>;
  interactionPlan: string[];
  omissions: string[];
  warnings: string[];
};
```

Every section and module must include evidence references. The planner should fail validation if it proposes modules that cannot be grounded in the extracted evidence.

### `PipelineResult`

```ts
type PipelineResult = {
  result: GenerateResult;
  diagnostics?: NewsCanvasDiagnostics;
};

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

## Data Flow

`triageEvidenceAgent` receives the full validated request. It is the only stage that sees the complete story text.

`editorialVisualPlannerAgent` receives:

- `TriageEvidenceResult`
- selected playbook instructions

`htmlComposerAgent` receives:

- `TriageEvidenceResult`
- `EditorialVisualPlan`
- selected excerpts from `TriageEvidenceResult`

`htmlRepairAgent` receives:

- unsafe generated HTML
- failed safety validator reason
- `TriageEvidenceResult`
- `EditorialVisualPlan`

The composer and repair agents should not receive the full raw story by default. This keeps the final output grounded in extracted evidence and makes failures traceable to the stage that introduced them.

## Error Handling

- Invalid input: return the existing validation error without a model call.
- Triage/evidence malformed output: return `GENERATION_FORMAT_ERROR`.
- Triage low confidence: use generic fallback playbook and add a warning.
- Planner malformed output: return `GENERATION_FORMAT_ERROR`.
- Planner proposes ungrounded modules: return `GENERATION_FORMAT_ERROR`.
- Composer malformed output: return `GENERATION_FORMAT_ERROR`.
- Unsafe composer HTML: run one repair attempt.
- Unsafe repaired HTML: return `UNSAFE_HTML` and do not preview the output.
- Model timeout or rate limit: return retryable `GENERATION_ERROR`.
- Missing API key: return `CONFIGURATION_ERROR`.
- Unexpected server error: log server details and return a generic retryable generation error.

The API should fail closed when parsing, grounding, or safety validation is uncertain.

## Playbook Behavior

### Conflict Or Dispute

Emphasize actors, positions, stakes, competing values, escalation timeline, disputed claims, and possible resolution paths. Strong modules include compare cards, claim-response, timeline, and decision tree.

### Crisis Or Incident

Emphasize latest known facts, impact, affected groups, responders, timeline, unknowns, and what happens next. Strong modules include status board, timeline, number breakdown, and next steps.

### Policy Or Money Explainer

Emphasize rules, costs, who gains or loses, dates, thresholds, practical implications, and uncertainty. Strong modules include number breakdown, compare cards, context block, and decision tree.

### Investigation Or Accountability

Emphasize allegations, evidence trail, institutional actors, responses, chronology, unanswered questions, and accountability status. Strong modules include timeline, claim-response, quote strip, status board, and context block.

### Generic Fallback

Use a conservative explainer pattern. Prefer hero summary, what happened, why it matters, timeline if supported, key numbers if supported, unknowns, and next steps. Avoid forcing unsupported visual metaphors.

## One-Shot Baseline

The current one-shot generator should remain available only for manual evaluation. It should not be part of the normal `POST /api/generate` path after the staged pipeline is enabled.

The baseline can live behind a test-only or benchmark-only helper. It should accept the same article input and return the current `GenerateResult` shape so reviewers can compare:

- one-shot output
- staged output
- staged diagnostics
- final HTML previews

## Testing

Automated tests should cover deterministic behavior and avoid live model calls.

Unit tests:

- `TriageEvidenceResult` schema accepts valid output and rejects missing evidence.
- `EditorialVisualPlan` schema rejects modules without evidence references.
- Playbook selector chooses the correct playbook for supported families.
- Low-confidence triage selects `generic-fallback`.
- Pipeline orchestration passes only structured stage outputs and selected excerpts to the composer.
- HTML safety failure triggers exactly one repair attempt.
- Repair failure returns `UNSAFE_HTML`.
- Parser failures return `GENERATION_FORMAT_ERROR`.

API tests:

- Invalid story input is rejected before model calls.
- Successful staged runner output returns the existing result shape.
- Diagnostics are included only when requested or when reviewer mode is enabled.
- Unsafe HTML after repair returns `UNSAFE_HTML`.

Component tests:

- Normal result display still shows summary, editorial plan, interaction plan, and preview.
- Diagnostics panel is collapsed by default.
- Diagnostics panel expands to show story family, confidence, fallback, repair, safety, evidence counts, and stage timings.

End-to-end tests:

- Keep the existing mocked generation smoke flow.
- Add a mocked flow that expands diagnostics after generation.

## Manual Evaluation

Add a manual benchmark harness for editorial review. It should use a small curated article set covering the four V1 story families.

The harness should show, for each article:

- article title and source metadata
- current one-shot baseline output
- staged pipeline output
- staged diagnostics
- final HTML previews
- warnings and fallback/repair status

Reviewers should judge grounding, clarity, module fit, visual structure, interaction usefulness, and whether the staged output is visibly better than the baseline. V1 should not add automated rubric scoring.

## Implementation Notes

- Keep the public app path simple: one input, one generated HTML result.
- Preserve server-only model calls.
- Preserve the restrictive iframe sandbox.
- Keep live model calls out of CI.
- Prefer small prompt/playbook files over one large prompt string.
- Keep stage schemas strict enough to reject ungrounded plans.
- Use existing `GenerateResult`, `AppError`, parsing, and HTML safety patterns where possible.
- Use Agents SDK tracing for development/debugging, but do not expose raw traces in the app UI.

## References

- Current app design: `docs/superpowers/specs/2026-05-12-hosted-news-canvas-generator-design.md`
- Prior brainstorm: `.superpowers/brainstorm/1210-1779777084/multiagent-roles-v1.html`
- Prior brainstorm: `.superpowers/brainstorm/1210-1779777084/approach-c-pipeline-v1.html`
- OpenAI Agents SDK tracing: https://developers.openai.com/api/docs/guides/agents/integrations-observability#tracing
- OpenAI current model guidance for agentic systems and structured outputs: https://developers.openai.com/api/docs/guides/latest-model#using-reasoning-models
