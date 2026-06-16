# News Canvas Multiagent Pipeline Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current one-shot generator path with a news-specific staged Agents SDK pipeline that keeps standalone HTML output, adds reviewer diagnostics, and preserves the one-shot agent as an evaluation-only baseline.

**Architecture:** The public generation route validates input, calls a pipeline runner, and returns the existing `GenerateResult` shape with optional diagnostics. The runner executes triage/evidence, editorial/visual planning, HTML composition, one optional HTML repair pass, and final HTML validation. The benchmark path is env-gated and separate from the normal `/api/generate` flow.

**Tech Stack:** Next.js App Router, React, TypeScript, OpenAI Agents SDK (`@openai/agents`), Zod, Vitest, React Testing Library, Playwright, plain CSS, lucide-react icons.

---

## References

- Design spec: `docs/superpowers/specs/2026-06-16-news-canvas-multiagent-pipeline-design.md`
- Current route: `app/api/generate/route.ts`
- Current one-shot agent: `lib/agent/news-canvas-agent.ts`
- Current result UI: `components/news-canvas-generator.tsx`, `components/result-view.tsx`
- Existing tests: `tests/api/generate-route.test.ts`, `tests/components/news-canvas-generator.test.tsx`, `tests/e2e/generate.spec.ts`
- OpenAI Agents SDK tracing: https://developers.openai.com/api/docs/guides/agents/integrations-observability#tracing
- OpenAI current model guidance: https://developers.openai.com/api/docs/guides/latest-model#using-reasoning-models

## File Structure

### Create

- `lib/pipeline/types.ts` - stage schemas, pipeline output types, and pipeline error helper.
- `lib/pipeline/playbooks/types.ts` - playbook type contract.
- `lib/pipeline/playbooks/conflict-dispute.ts` - conflict/dispute playbook text and guidance.
- `lib/pipeline/playbooks/crisis-incident.ts` - crisis/incident playbook text and guidance.
- `lib/pipeline/playbooks/policy-money.ts` - policy/money playbook text and guidance.
- `lib/pipeline/playbooks/investigation-accountability.ts` - investigation/accountability playbook text and guidance.
- `lib/pipeline/playbooks/generic-fallback.ts` - conservative fallback playbook text and guidance.
- `lib/pipeline/playbooks/index.ts` - playbook registry and selector.
- `lib/pipeline/prompts/shared.ts` - shared prompt serialization helpers.
- `lib/pipeline/prompts/triage-evidence.ts` - triage/evidence prompt builder.
- `lib/pipeline/prompts/editorial-visual-planner.ts` - planner prompt builder.
- `lib/pipeline/prompts/html-composer.ts` - HTML composer prompt builder.
- `lib/pipeline/prompts/html-repair.ts` - HTML repair prompt builder.
- `lib/pipeline/agents/run-structured-agent.ts` - small Agents SDK wrapper for structured outputs.
- `lib/pipeline/agents/triage-evidence-agent.ts` - triage/evidence agent wrapper.
- `lib/pipeline/agents/editorial-visual-planner-agent.ts` - planner agent wrapper.
- `lib/pipeline/agents/html-composer-agent.ts` - HTML composer agent wrapper.
- `lib/pipeline/agents/html-repair-agent.ts` - HTML repair agent wrapper.
- `lib/pipeline/news-canvas-pipeline.ts` - pipeline orchestration boundary.
- `components/diagnostics-panel.tsx` - collapsed reviewer/debug diagnostics UI.
- `lib/evaluation/one-shot-baseline.ts` - evaluation-only baseline wrapper around the old agent.
- `lib/evaluation/benchmark-articles.ts` - small curated benchmark article set.
- `app/benchmark/page.tsx` - env-gated manual review page shell.
- `components/benchmark/benchmark-reviewer.tsx` - benchmark UI that compares one-shot and staged outputs.
- `app/api/benchmark/one-shot/route.ts` - env-gated one-shot baseline API.
- `tests/unit/pipeline-types.test.ts` - stage schema tests.
- `tests/unit/playbook-selector.test.ts` - playbook selection tests.
- `tests/unit/pipeline-prompts.test.ts` - prompt boundary tests.
- `tests/unit/news-canvas-pipeline.test.ts` - orchestration tests with mocked stages.
- `tests/components/diagnostics-panel.test.tsx` - diagnostics UI tests.
- `tests/api/benchmark-one-shot-route.test.ts` - env-gated baseline route tests.

### Modify

- `lib/types.ts` - add `includeDiagnostics` request flag and public diagnostics response type.
- `app/api/generate/route.ts` - call the staged pipeline instead of the one-shot agent and rely on the pipeline for HTML validation/repair.
- `components/news-canvas-generator.tsx` - add reviewer diagnostics toggle and store returned diagnostics.
- `components/result-view.tsx` - accept optional diagnostics and render `DiagnosticsPanel`.
- `app/globals.css` - add compact diagnostics and benchmark styles.
- `tests/api/generate-route.test.ts` - mock the pipeline runner instead of the one-shot agent.
- `tests/components/news-canvas-generator.test.tsx` - cover diagnostics toggle and panel.
- `tests/e2e/generate.spec.ts` - keep current mocked preview flow and add mocked diagnostics expansion.
- `.env.example` - add `ENABLE_NEWS_CANVAS_BENCHMARK=false`.
- `README.md` - document staged pipeline, diagnostics, and benchmark enablement.

---

## Chunk 1: Public Types, Stage Contracts, And Playbooks

### Task 1: Extend Public API Types For Diagnostics

**Files:**
- Modify: `lib/types.ts`
- Test: `tests/unit/generate-types.test.ts`

- [ ] **Step 1: Write the failing type/schema tests**

Create `tests/unit/generate-types.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { GenerateRequestSchema, NewsCanvasDiagnosticsSchema } from "@/lib/types";

describe("GenerateRequestSchema", () => {
  it("accepts an optional diagnostics flag", () => {
    const result = GenerateRequestSchema.parse({
      story: "This article has enough detail. ".repeat(8),
      includeDiagnostics: true
    });

    expect(result.includeDiagnostics).toBe(true);
  });
});

describe("NewsCanvasDiagnosticsSchema", () => {
  it("accepts public reviewer diagnostics", () => {
    const result = NewsCanvasDiagnosticsSchema.parse({
      storyFamily: "conflict-dispute",
      confidence: 0.86,
      selectedPlaybook: "conflict-dispute",
      usedFallback: false,
      evidenceCounts: {
        actors: 2,
        timelineEvents: 1,
        numbers: 1,
        claims: 2,
        quotes: 1,
        excerpts: 4
      },
      repairedHtml: false,
      stageTimingsMs: {
        triageEvidence: 100,
        editorialVisualPlan: 120,
        htmlComposition: 200
      }
    });

    expect(result.storyFamily).toBe("conflict-dispute");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/unit/generate-types.test.ts`

Expected: FAIL because `NewsCanvasDiagnosticsSchema` and `includeDiagnostics` do not exist.

- [ ] **Step 3: Update the public types**

Modify `lib/types.ts`:

```ts
export const StoryFamilySchema = z.enum([
  "conflict-dispute",
  "crisis-incident",
  "policy-money",
  "investigation-accountability",
  "generic-fallback"
]);

export type StoryFamily = z.infer<typeof StoryFamilySchema>;

export const GenerateRequestSchema = z.object({
  title: z.string().optional(),
  source: z.string().optional(),
  story: z.string(),
  includeDiagnostics: z.boolean().optional()
});

export const NewsCanvasDiagnosticsSchema = z.object({
  storyFamily: StoryFamilySchema,
  confidence: z.number().min(0).max(1),
  selectedPlaybook: z.string().min(1),
  usedFallback: z.boolean(),
  fallbackReason: z.string().optional(),
  evidenceCounts: z.object({
    actors: z.number().int().min(0),
    timelineEvents: z.number().int().min(0),
    numbers: z.number().int().min(0),
    claims: z.number().int().min(0),
    quotes: z.number().int().min(0),
    excerpts: z.number().int().min(0)
  }),
  repairedHtml: z.boolean(),
  safetyFailureReason: z.string().optional(),
  stageTimingsMs: z.object({
    triageEvidence: z.number().min(0),
    editorialVisualPlan: z.number().min(0),
    htmlComposition: z.number().min(0),
    htmlRepair: z.number().min(0).optional()
  })
});

export type NewsCanvasDiagnostics = z.infer<typeof NewsCanvasDiagnosticsSchema>;

export type ApiSuccess = {
  ok: true;
  result: GenerateResult;
  diagnostics?: NewsCanvasDiagnostics;
};
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/unit/generate-types.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/types.ts tests/unit/generate-types.test.ts
git commit -m "feat: add news canvas diagnostics types"
```

### Task 2: Add Pipeline Stage Schemas

**Files:**
- Create: `lib/pipeline/types.ts`
- Test: `tests/unit/pipeline-types.test.ts`

- [ ] **Step 1: Write failing schema tests**

Create `tests/unit/pipeline-types.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  EditorialVisualPlanSchema,
  PipelineError,
  TriageEvidenceResultSchema
} from "@/lib/pipeline/types";

const validTriage = {
  storyFamily: "conflict-dispute",
  beat: "housing",
  sensitivity: "medium",
  confidence: 0.9,
  useFallback: false,
  summary: "A housing dispute escalated over finances and family expectations.",
  actors: [{ name: "Buyer", role: "prospective owner", stance: "wants city unit" }],
  timelineEvents: [{ label: "Argument escalated", evidenceIds: ["ex1"] }],
  numbers: [{ label: "Price gap", value: "$200,000", context: "budget shortfall", evidenceIds: ["ex2"] }],
  claims: [{ claimant: "Buyer", claim: "The unit is unaffordable.", status: "supported", evidenceIds: ["ex2"] }],
  quotes: [{ speaker: "Buyer", quote: "We cannot afford this.", evidenceIds: ["ex2"] }],
  unknowns: ["Whether financing is approved"],
  sourceCaveats: ["Single-source account"],
  excerpts: [{ id: "ex1", sourceLabel: "Story", text: "The argument escalated.", purpose: "timeline", evidenceIds: ["ex1"] }]
};

describe("pipeline schemas", () => {
  it("accepts a grounded triage/evidence result", () => {
    expect(TriageEvidenceResultSchema.parse(validTriage).storyFamily).toBe("conflict-dispute");
  });

  it("rejects excerpts without evidence references", () => {
    expect(() =>
      TriageEvidenceResultSchema.parse({
        ...validTriage,
        excerpts: [{ id: "ex1", sourceLabel: "Story", text: "Unsupported", purpose: "bad", evidenceIds: [] }]
      })
    ).toThrow();
  });

  it("rejects planner modules without evidence references", () => {
    expect(() =>
      EditorialVisualPlanSchema.parse({
        readerJob: "Understand the dispute",
        thesis: "This is a values conflict.",
        sectionOrder: [{ id: "s1", title: "Background", purpose: "Set context", evidenceIds: ["ex1"] }],
        modules: [{ id: "m1", type: "compare-cards", title: "Two sides", purpose: "Compare", evidenceIds: [] }],
        colorSemantics: [{ token: "blue", meaning: "Buyer perspective" }],
        interactionPlan: ["Toggle perspectives"],
        omissions: [],
        warnings: []
      })
    ).toThrow();
  });

  it("formats pipeline errors with status and app error", () => {
    const error = new PipelineError(422, {
      code: "UNSAFE_HTML",
      message: "Unsafe HTML",
      retryable: true
    });

    expect(error.status).toBe(422);
    expect(error.appError.code).toBe("UNSAFE_HTML");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/unit/pipeline-types.test.ts`

Expected: FAIL because `lib/pipeline/types.ts` does not exist.

- [ ] **Step 3: Implement the schemas and pipeline error**

Create `lib/pipeline/types.ts`:

```ts
import { z } from "zod";
import {
  GenerateResultSchema,
  NewsCanvasDiagnosticsSchema,
  StoryFamilySchema,
  type AppError,
  type GenerateRequest,
  type GenerateResult,
  type NewsCanvasDiagnostics,
  type StoryFamily
} from "@/lib/types";

const EvidenceIdArray = z.array(z.string().min(1)).min(1);

export const TriageEvidenceResultSchema = z.object({
  storyFamily: StoryFamilySchema,
  beat: z.string().min(1),
  sensitivity: z.enum(["low", "medium", "high"]),
  confidence: z.number().min(0).max(1),
  useFallback: z.boolean(),
  fallbackReason: z.string().optional(),
  summary: z.string().min(1),
  actors: z.array(z.object({
    name: z.string().min(1),
    role: z.string().min(1),
    stance: z.string().optional()
  })),
  timelineEvents: z.array(z.object({
    label: z.string().min(1),
    date: z.string().optional(),
    evidenceIds: EvidenceIdArray
  })),
  numbers: z.array(z.object({
    label: z.string().min(1),
    value: z.string().min(1),
    context: z.string().min(1),
    evidenceIds: EvidenceIdArray
  })),
  claims: z.array(z.object({
    claimant: z.string().min(1),
    claim: z.string().min(1),
    status: z.enum(["supported", "disputed", "unclear"]),
    evidenceIds: EvidenceIdArray
  })),
  quotes: z.array(z.object({
    speaker: z.string().optional(),
    quote: z.string().min(1),
    evidenceIds: EvidenceIdArray
  })),
  unknowns: z.array(z.string()),
  sourceCaveats: z.array(z.string()),
  excerpts: z.array(z.object({
    id: z.string().min(1),
    sourceLabel: z.string().min(1),
    text: z.string().min(1),
    purpose: z.string().min(1),
    evidenceIds: EvidenceIdArray
  })).min(1)
});

export type TriageEvidenceResult = z.infer<typeof TriageEvidenceResultSchema>;

export const EditorialVisualPlanSchema = z.object({
  readerJob: z.string().min(1),
  thesis: z.string().min(1),
  sectionOrder: z.array(z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    purpose: z.string().min(1),
    evidenceIds: EvidenceIdArray
  })).min(1),
  modules: z.array(z.object({
    id: z.string().min(1),
    type: z.enum([
      "hero-summary",
      "compare-cards",
      "timeline",
      "number-breakdown",
      "claim-response",
      "status-board",
      "decision-tree",
      "quote-strip",
      "context-block",
      "next-steps"
    ]),
    title: z.string().min(1),
    purpose: z.string().min(1),
    evidenceIds: EvidenceIdArray
  })).min(1),
  colorSemantics: z.array(z.object({
    token: z.string().min(1),
    meaning: z.string().min(1)
  })),
  interactionPlan: z.array(z.string().min(1)).min(1),
  omissions: z.array(z.string()),
  warnings: z.array(z.string())
});

export type EditorialVisualPlan = z.infer<typeof EditorialVisualPlanSchema>;

export const HtmlComposerOutputSchema = GenerateResultSchema.extend({
  editorialPlan: z.array(z.string().min(1)).min(1).max(10),
  interactionPlan: z.array(z.string().min(1)).min(1).max(10),
  warnings: z.array(z.string()).max(10).default([])
});

export type HtmlComposerOutput = z.infer<typeof HtmlComposerOutputSchema>;

export type PipelineInput = GenerateRequest;

export type PipelineResult = {
  result: GenerateResult;
  diagnostics?: NewsCanvasDiagnostics;
};

export class PipelineError extends Error {
  constructor(
    public readonly status: number,
    public readonly appError: AppError
  ) {
    super(appError.message);
    this.name = "PipelineError";
  }
}

export type { GenerateResult, NewsCanvasDiagnostics, StoryFamily };
export { GenerateResultSchema, NewsCanvasDiagnosticsSchema, StoryFamilySchema };
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/unit/pipeline-types.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/pipeline/types.ts tests/unit/pipeline-types.test.ts
git commit -m "feat: define news canvas pipeline contracts"
```

### Task 3: Add Family Playbooks And Selector

**Files:**
- Create: `lib/pipeline/playbooks/types.ts`
- Create: `lib/pipeline/playbooks/conflict-dispute.ts`
- Create: `lib/pipeline/playbooks/crisis-incident.ts`
- Create: `lib/pipeline/playbooks/policy-money.ts`
- Create: `lib/pipeline/playbooks/investigation-accountability.ts`
- Create: `lib/pipeline/playbooks/generic-fallback.ts`
- Create: `lib/pipeline/playbooks/index.ts`
- Test: `tests/unit/playbook-selector.test.ts`

- [ ] **Step 1: Write failing playbook tests**

Create `tests/unit/playbook-selector.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { selectPlaybook } from "@/lib/pipeline/playbooks";
import type { TriageEvidenceResult } from "@/lib/pipeline/types";

const baseTriage: TriageEvidenceResult = {
  storyFamily: "policy-money",
  beat: "cost of living",
  sensitivity: "low",
  confidence: 0.88,
  useFallback: false,
  summary: "A budget measure changes household costs.",
  actors: [],
  timelineEvents: [{ label: "Policy starts", evidenceIds: ["ex1"] }],
  numbers: [{ label: "Rebate", value: "$300", context: "household support", evidenceIds: ["ex1"] }],
  claims: [],
  quotes: [],
  unknowns: [],
  sourceCaveats: [],
  excerpts: [{ id: "ex1", sourceLabel: "Story", text: "Households get $300.", purpose: "number", evidenceIds: ["ex1"] }]
};

describe("selectPlaybook", () => {
  it("selects the family playbook when confidence is high", () => {
    const playbook = selectPlaybook(baseTriage);

    expect(playbook.id).toBe("policy-money");
    expect(playbook.instructions).toContain("who gains or loses");
  });

  it("selects fallback when confidence is low", () => {
    const playbook = selectPlaybook({ ...baseTriage, confidence: 0.4 });

    expect(playbook.id).toBe("generic-fallback");
  });

  it("selects fallback when triage requests fallback", () => {
    const playbook = selectPlaybook({
      ...baseTriage,
      useFallback: true,
      fallbackReason: "Unsupported story family"
    });

    expect(playbook.id).toBe("generic-fallback");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/unit/playbook-selector.test.ts`

Expected: FAIL because the playbook modules do not exist.

- [ ] **Step 3: Implement playbook modules**

Create `lib/pipeline/playbooks/types.ts`:

```ts
import type { StoryFamily } from "@/lib/types";

export type NewsCanvasPlaybook = {
  id: StoryFamily;
  label: string;
  instructions: string;
  preferredModules: string[];
  risks: string[];
};
```

Create `lib/pipeline/playbooks/conflict-dispute.ts`:

```ts
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const conflictDisputePlaybook: NewsCanvasPlaybook = {
  id: "conflict-dispute",
  label: "Conflict or dispute",
  instructions:
    "Explain actors, positions, stakes, competing values, escalation timeline, disputed claims, and possible resolution paths. Avoid declaring a winner unless the evidence clearly supports it.",
  preferredModules: [
    "hero-summary",
    "compare-cards",
    "claim-response",
    "timeline",
    "decision-tree"
  ],
  risks: [
    "False balance between supported and unsupported claims",
    "Overstating motives",
    "Missing what each side wants"
  ]
};
```

Create `lib/pipeline/playbooks/crisis-incident.ts`:

```ts
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const crisisIncidentPlaybook: NewsCanvasPlaybook = {
  id: "crisis-incident",
  label: "Crisis or incident",
  instructions:
    "Explain latest known facts, impact, affected groups, responders, timeline, unknowns, and what happens next. Preserve uncertainty and avoid unsupported casualty, blame, or risk claims.",
  preferredModules: [
    "hero-summary",
    "status-board",
    "timeline",
    "number-breakdown",
    "next-steps"
  ],
  risks: [
    "Outdated latest-fact framing",
    "Unsupported cause or blame",
    "Missing unknowns and next official update"
  ]
};
```

Create `lib/pipeline/playbooks/policy-money.ts`:

```ts
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const policyMoneyPlaybook: NewsCanvasPlaybook = {
  id: "policy-money",
  label: "Policy or money explainer",
  instructions:
    "Explain rules, costs, who gains or loses, dates, thresholds, practical implications, and uncertainty. Do not infer financial advice beyond the story.",
  preferredModules: [
    "hero-summary",
    "number-breakdown",
    "compare-cards",
    "context-block",
    "decision-tree"
  ],
  risks: [
    "Unsupported financial advice",
    "Unclear dates or eligibility thresholds",
    "Missing who-gains-or-loses framing"
  ]
};
```

Create `lib/pipeline/playbooks/investigation-accountability.ts`:

```ts
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const investigationAccountabilityPlaybook: NewsCanvasPlaybook = {
  id: "investigation-accountability",
  label: "Investigation or accountability",
  instructions:
    "Explain allegations, evidence trail, institutional actors, responses, chronology, unanswered questions, and accountability status. Distinguish allegation, evidence, response, and proven fact.",
  preferredModules: [
    "hero-summary",
    "timeline",
    "claim-response",
    "quote-strip",
    "status-board",
    "context-block"
  ],
  risks: [
    "Treating allegations as findings",
    "Omitting responses from named parties",
    "Blurring evidence and interpretation"
  ]
};
```

Create `lib/pipeline/playbooks/generic-fallback.ts`:

```ts
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";

export const genericFallbackPlaybook: NewsCanvasPlaybook = {
  id: "generic-fallback",
  label: "Generic fallback explainer",
  instructions:
    "Use a conservative explainer pattern: what happened, why it matters, supported timeline if available, key numbers if available, unknowns, and next steps. Do not force unsupported visual metaphors.",
  preferredModules: [
    "hero-summary",
    "context-block",
    "timeline",
    "number-breakdown",
    "next-steps"
  ],
  risks: [
    "Overfitting an unsupported family",
    "Inventing narrative tension",
    "Using visuals without evidence support"
  ]
};
```

Create `lib/pipeline/playbooks/index.ts`:

```ts
import type { StoryFamily } from "@/lib/types";
import type { TriageEvidenceResult } from "@/lib/pipeline/types";
import type { NewsCanvasPlaybook } from "@/lib/pipeline/playbooks/types";
import { conflictDisputePlaybook } from "@/lib/pipeline/playbooks/conflict-dispute";
import { crisisIncidentPlaybook } from "@/lib/pipeline/playbooks/crisis-incident";
import { genericFallbackPlaybook } from "@/lib/pipeline/playbooks/generic-fallback";
import { investigationAccountabilityPlaybook } from "@/lib/pipeline/playbooks/investigation-accountability";
import { policyMoneyPlaybook } from "@/lib/pipeline/playbooks/policy-money";

const MIN_FAMILY_CONFIDENCE = 0.65;

export const playbooks: Record<StoryFamily, NewsCanvasPlaybook> = {
  "conflict-dispute": conflictDisputePlaybook,
  "crisis-incident": crisisIncidentPlaybook,
  "policy-money": policyMoneyPlaybook,
  "investigation-accountability": investigationAccountabilityPlaybook,
  "generic-fallback": genericFallbackPlaybook
};

export function selectPlaybook(triage: TriageEvidenceResult): NewsCanvasPlaybook {
  if (
    triage.useFallback ||
    triage.confidence < MIN_FAMILY_CONFIDENCE ||
    triage.storyFamily === "generic-fallback"
  ) {
    return genericFallbackPlaybook;
  }

  return playbooks[triage.storyFamily];
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/unit/playbook-selector.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/pipeline/playbooks tests/unit/playbook-selector.test.ts
git commit -m "feat: add news canvas story playbooks"
```

## Chunk 2: Prompt Builders And Stage Agents

### Task 4: Add Prompt Builders With Explicit Context Boundaries

**Files:**
- Create: `lib/pipeline/prompts/shared.ts`
- Create: `lib/pipeline/prompts/triage-evidence.ts`
- Create: `lib/pipeline/prompts/editorial-visual-planner.ts`
- Create: `lib/pipeline/prompts/html-composer.ts`
- Create: `lib/pipeline/prompts/html-repair.ts`
- Test: `tests/unit/pipeline-prompts.test.ts`

- [ ] **Step 1: Write failing prompt boundary tests**

Create `tests/unit/pipeline-prompts.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildHtmlComposerPrompt } from "@/lib/pipeline/prompts/html-composer";
import { buildTriageEvidencePrompt } from "@/lib/pipeline/prompts/triage-evidence";
import type { EditorialVisualPlan, TriageEvidenceResult } from "@/lib/pipeline/types";

const triage: TriageEvidenceResult = {
  storyFamily: "conflict-dispute",
  beat: "housing",
  sensitivity: "medium",
  confidence: 0.9,
  useFallback: false,
  summary: "A housing dispute escalated.",
  actors: [{ name: "Buyer", role: "prospective owner" }],
  timelineEvents: [{ label: "Argument escalated", evidenceIds: ["ex1"] }],
  numbers: [],
  claims: [],
  quotes: [],
  unknowns: [],
  sourceCaveats: [],
  excerpts: [{ id: "ex1", sourceLabel: "Story", text: "The argument escalated.", purpose: "timeline", evidenceIds: ["ex1"] }]
};

const plan: EditorialVisualPlan = {
  readerJob: "Understand the dispute",
  thesis: "The dispute is about risk and respect.",
  sectionOrder: [{ id: "s1", title: "What happened", purpose: "Context", evidenceIds: ["ex1"] }],
  modules: [{ id: "m1", type: "timeline", title: "Escalation", purpose: "Show sequence", evidenceIds: ["ex1"] }],
  colorSemantics: [{ token: "blue", meaning: "Buyer perspective" }],
  interactionPlan: ["Reveal timeline details"],
  omissions: [],
  warnings: []
};

describe("pipeline prompts", () => {
  it("triage prompt includes the full story", () => {
    const prompt = buildTriageEvidencePrompt({
      title: "Housing dispute",
      source: "Test",
      story: "FULL RAW STORY TEXT"
    });

    expect(prompt).toContain("FULL RAW STORY TEXT");
  });

  it("composer prompt uses excerpts and does not accept raw story text", () => {
    const prompt = buildHtmlComposerPrompt({
      triage,
      plan,
      playbookInstructions: "Use timeline modules."
    });

    expect(prompt).toContain("The argument escalated.");
    expect(prompt).toContain("Use timeline modules.");
    expect(prompt).not.toContain("FULL RAW STORY TEXT");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/unit/pipeline-prompts.test.ts`

Expected: FAIL because prompt builders do not exist.

- [ ] **Step 3: Implement prompt builders**

Create `lib/pipeline/prompts/shared.ts`:

```ts
import type { EditorialVisualPlan, TriageEvidenceResult } from "@/lib/pipeline/types";

export function formatEvidenceForPrompt(triage: TriageEvidenceResult): string {
  return JSON.stringify({
    storyFamily: triage.storyFamily,
    beat: triage.beat,
    sensitivity: triage.sensitivity,
    confidence: triage.confidence,
    summary: triage.summary,
    actors: triage.actors,
    timelineEvents: triage.timelineEvents,
    numbers: triage.numbers,
    claims: triage.claims,
    quotes: triage.quotes,
    unknowns: triage.unknowns,
    sourceCaveats: triage.sourceCaveats,
    excerpts: triage.excerpts
  }, null, 2);
}

export function formatPlanForPrompt(plan: EditorialVisualPlan): string {
  return JSON.stringify(plan, null, 2);
}
```

Create `lib/pipeline/prompts/triage-evidence.ts`:

```ts
import type { GenerateRequest } from "@/lib/types";

export function buildTriageEvidencePrompt(input: GenerateRequest) {
  const title = input.title ? `Title: ${input.title}\n` : "";
  const source = input.source ? `Source: ${input.source}\n` : "";

  return [
    "Classify this news story and extract grounded evidence for a visual explainer.",
    "Supported V1 families: conflict-dispute, crisis-incident, policy-money, investigation-accountability.",
    "Use generic-fallback when confidence is low or the story does not fit.",
    "Return only the structured output requested by the schema.",
    "Every timeline event, number, claim, quote, and excerpt must include evidence IDs.",
    "",
    `${title}${source}Story:\n${input.story}`
  ].join("\n");
}
```

Create `lib/pipeline/prompts/editorial-visual-planner.ts`:

```ts
import type { TriageEvidenceResult } from "@/lib/pipeline/types";
import { formatEvidenceForPrompt } from "@/lib/pipeline/prompts/shared";

export function buildEditorialVisualPlannerPrompt(input: {
  triage: TriageEvidenceResult;
  playbookInstructions: string;
}) {
  return [
    "Create an editorial and visual plan for a standalone interactive news canvas.",
    "Use only the extracted evidence provided here.",
    "Every planned section and module must include evidence IDs.",
    "Return only the structured output requested by the schema.",
    "",
    `Playbook instructions:\n${input.playbookInstructions}`,
    "",
    `Evidence:\n${formatEvidenceForPrompt(input.triage)}`
  ].join("\n");
}
```

Create `lib/pipeline/prompts/html-composer.ts`:

```ts
export function buildHtmlComposerPrompt(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  playbookInstructions: string;
}) {
  return [
    "Create a complete standalone HTML document for this news canvas.",
    "Use only the structured evidence, selected excerpts, and editorial/visual plan provided here.",
    "Do not infer facts beyond the evidence IDs and excerpts.",
    "Use inline CSS and inline JavaScript only.",
    "Do not use external scripts, stylesheets, images, fonts, network requests, forms, storage APIs, popups, or top-window navigation.",
    "Return only the structured output requested by the schema.",
    "",
    `Playbook instructions:\n${input.playbookInstructions}`,
    "",
    `Evidence:\n${formatEvidenceForPrompt(input.triage)}`,
    "",
    `Plan:\n${formatPlanForPrompt(input.plan)}`
  ].join("\n");
}
```

Create `lib/pipeline/prompts/html-repair.ts`:

```ts
import type { EditorialVisualPlan, TriageEvidenceResult } from "@/lib/pipeline/types";
import { formatEvidenceForPrompt, formatPlanForPrompt } from "@/lib/pipeline/prompts/shared";

export function buildHtmlRepairPrompt(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  unsafeHtml: string;
  safetyFailureReason: string;
}) {
  return [
    "Repair the generated standalone HTML so it passes the safety validator.",
    "Remove or replace unsafe constructs. Do not add new external dependencies or new facts.",
    "Preserve the planned editorial structure and interactions where possible.",
    "Return only the structured output requested by the schema.",
    "",
    `Safety failure:\n${input.safetyFailureReason}`,
    "",
    `Evidence:\n${formatEvidenceForPrompt(input.triage)}`,
    "",
    `Plan:\n${formatPlanForPrompt(input.plan)}`,
    "",
    `Unsafe HTML:\n${input.unsafeHtml}`
  ].join("\n");
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/unit/pipeline-prompts.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/pipeline/prompts tests/unit/pipeline-prompts.test.ts
git commit -m "feat: add staged pipeline prompts"
```

### Task 5: Add Agents SDK Stage Wrappers

**Files:**
- Create: `lib/pipeline/agents/run-structured-agent.ts`
- Create: `lib/pipeline/agents/triage-evidence-agent.ts`
- Create: `lib/pipeline/agents/editorial-visual-planner-agent.ts`
- Create: `lib/pipeline/agents/html-composer-agent.ts`
- Create: `lib/pipeline/agents/html-repair-agent.ts`
- Test: `tests/unit/pipeline-agents.test.ts`

- [ ] **Step 1: Write failing agent wrapper tests**

Create `tests/unit/pipeline-agents.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { TriageEvidenceResultSchema } from "@/lib/pipeline/types";

vi.mock("@openai/agents", () => ({
  Agent: vi.fn().mockImplementation((config) => ({ config })),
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
      excerpts: [{ id: "ex1", sourceLabel: "Story", text: "Event happened.", purpose: "summary", evidenceIds: ["ex1"] }]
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/unit/pipeline-agents.test.ts`

Expected: FAIL because `run-structured-agent.ts` does not exist.

- [ ] **Step 3: Implement the Agents SDK helper and wrappers**

Create `lib/pipeline/agents/run-structured-agent.ts`:

```ts
import { Agent, run } from "@openai/agents";
import type { z } from "zod";

type RunStructuredAgentInput<TSchema extends z.ZodType> = {
  name: string;
  instructions: string;
  prompt: string;
  outputType: TSchema;
};

export async function runStructuredAgent<TSchema extends z.ZodType>({
  name,
  instructions,
  prompt,
  outputType
}: RunStructuredAgentInput<TSchema>): Promise<z.infer<TSchema>> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const agent = new Agent({
    name,
    model: process.env.OPENAI_MODEL || "gpt-5.5",
    instructions,
    outputType
  });

  const result = await run(agent, prompt);
  return outputType.parse(result.finalOutput);
}
```

Create `lib/pipeline/agents/triage-evidence-agent.ts`:

```ts
import type { GenerateRequest } from "@/lib/types";
import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildTriageEvidencePrompt } from "@/lib/pipeline/prompts/triage-evidence";
import { TriageEvidenceResultSchema } from "@/lib/pipeline/types";

export async function runTriageEvidenceAgent(input: GenerateRequest) {
  return runStructuredAgent({
    name: "News Canvas Triage Evidence Agent",
    instructions:
      "Classify the story and extract only grounded evidence. Return structured output only. Do not reveal hidden chain of thought.",
    prompt: buildTriageEvidencePrompt(input),
    outputType: TriageEvidenceResultSchema
  });
}
```

Create `lib/pipeline/agents/editorial-visual-planner-agent.ts`:

```ts
import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildEditorialVisualPlannerPrompt } from "@/lib/pipeline/prompts/editorial-visual-planner";
import { EditorialVisualPlanSchema, type TriageEvidenceResult } from "@/lib/pipeline/types";

export async function runEditorialVisualPlannerAgent(input: {
  triage: TriageEvidenceResult;
  playbookInstructions: string;
}) {
  return runStructuredAgent({
    name: "News Canvas Editorial Visual Planner Agent",
    instructions:
      "Plan the reader job, thesis, sections, modules, visual semantics, and interactions. Ground every module in evidence IDs. Return structured output only.",
    prompt: buildEditorialVisualPlannerPrompt(input),
    outputType: EditorialVisualPlanSchema
  });
}
```

Create `lib/pipeline/agents/html-composer-agent.ts`:

```ts
import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildHtmlComposerPrompt } from "@/lib/pipeline/prompts/html-composer";
import { HtmlComposerOutputSchema, type EditorialVisualPlan, type TriageEvidenceResult } from "@/lib/pipeline/types";

export async function runHtmlComposerAgent(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  playbookInstructions: string;
}) {
  return runStructuredAgent({
    name: "News Canvas HTML Composer Agent",
    instructions:
      "Generate safe standalone HTML from structured evidence and plan only. Return structured output only. Never reveal hidden chain of thought.",
    prompt: buildHtmlComposerPrompt(input),
    outputType: HtmlComposerOutputSchema
  });
}
```

Create `lib/pipeline/agents/html-repair-agent.ts`:

```ts
import { runStructuredAgent } from "@/lib/pipeline/agents/run-structured-agent";
import { buildHtmlRepairPrompt } from "@/lib/pipeline/prompts/html-repair";
import { HtmlComposerOutputSchema, type EditorialVisualPlan, type TriageEvidenceResult } from "@/lib/pipeline/types";

export async function runHtmlRepairAgent(input: {
  triage: TriageEvidenceResult;
  plan: EditorialVisualPlan;
  unsafeHtml: string;
  safetyFailureReason: string;
}) {
  return runStructuredAgent({
    name: "News Canvas HTML Repair Agent",
    instructions:
      "Repair unsafe generated HTML while preserving the editorial plan. Return structured output only.",
    prompt: buildHtmlRepairPrompt(input),
    outputType: HtmlComposerOutputSchema
  });
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/unit/pipeline-agents.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/pipeline/agents tests/unit/pipeline-agents.test.ts
git commit -m "feat: add staged news canvas agents"
```

## Chunk 3: Pipeline Orchestration

### Task 6: Implement The Pipeline Runner

**Files:**
- Create: `lib/pipeline/news-canvas-pipeline.ts`
- Test: `tests/unit/news-canvas-pipeline.test.ts`

- [ ] **Step 1: Write failing orchestration tests**

Create `tests/unit/news-canvas-pipeline.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { runNewsCanvasPipeline } from "@/lib/pipeline/news-canvas-pipeline";
import { PipelineError, type EditorialVisualPlan, type TriageEvidenceResult } from "@/lib/pipeline/types";

const safeHtml = "<!doctype html><html><body><button>Next</button></body></html>";

const triage: TriageEvidenceResult = {
  storyFamily: "conflict-dispute",
  beat: "housing",
  sensitivity: "medium",
  confidence: 0.91,
  useFallback: false,
  summary: "A housing dispute escalated.",
  actors: [{ name: "Buyer", role: "prospective owner" }],
  timelineEvents: [{ label: "Argument escalated", evidenceIds: ["ex1"] }],
  numbers: [],
  claims: [],
  quotes: [],
  unknowns: [],
  sourceCaveats: [],
  excerpts: [{ id: "ex1", sourceLabel: "Story", text: "The argument escalated.", purpose: "timeline", evidenceIds: ["ex1"] }]
};

const plan: EditorialVisualPlan = {
  readerJob: "Understand the dispute",
  thesis: "The dispute is about risk and respect.",
  sectionOrder: [{ id: "s1", title: "What happened", purpose: "Context", evidenceIds: ["ex1"] }],
  modules: [{ id: "m1", type: "timeline", title: "Escalation", purpose: "Show sequence", evidenceIds: ["ex1"] }],
  colorSemantics: [{ token: "blue", meaning: "Buyer perspective" }],
  interactionPlan: ["Reveal timeline details"],
  omissions: [],
  warnings: []
};

describe("runNewsCanvasPipeline", () => {
  it("returns a result and diagnostics when requested", async () => {
    const result = await runNewsCanvasPipeline(
      { story: "This article has enough detail. ".repeat(8), includeDiagnostics: true },
      {
        triageEvidence: vi.fn().mockResolvedValue(triage),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue({
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: safeHtml,
          warnings: []
        }),
        htmlRepair: vi.fn()
      }
    );

    expect(result.result.html).toBe(safeHtml);
    expect(result.diagnostics?.storyFamily).toBe("conflict-dispute");
    expect(result.diagnostics?.selectedPlaybook).toBe("conflict-dispute");
  });

  it("uses generic fallback diagnostics for low confidence", async () => {
    const result = await runNewsCanvasPipeline(
      { story: "This article has enough detail. ".repeat(8), includeDiagnostics: true },
      {
        triageEvidence: vi.fn().mockResolvedValue({ ...triage, confidence: 0.3, useFallback: false }),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue({
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: safeHtml,
          warnings: []
        }),
        htmlRepair: vi.fn()
      }
    );

    expect(result.result.warnings.join(" ")).toContain("generic fallback");
    expect(result.diagnostics?.usedFallback).toBe(true);
  });

  it("repairs unsafe HTML exactly once", async () => {
    const repair = vi.fn().mockResolvedValue({
      summary: "Explainer",
      editorialPlan: ["Plan"],
      interactionPlan: ["Interaction"],
      html: safeHtml,
      warnings: ["Repaired unsafe HTML."]
    });

    const result = await runNewsCanvasPipeline(
      { story: "This article has enough detail. ".repeat(8), includeDiagnostics: true },
      {
        triageEvidence: vi.fn().mockResolvedValue(triage),
        editorialVisualPlan: vi.fn().mockResolvedValue(plan),
        htmlCompose: vi.fn().mockResolvedValue({
          summary: "Explainer",
          editorialPlan: ["Plan"],
          interactionPlan: ["Interaction"],
          html: '<script src="https://example.com/app.js"></script>',
          warnings: []
        }),
        htmlRepair: repair
      }
    );

    expect(repair).toHaveBeenCalledTimes(1);
    expect(result.result.html).toBe(safeHtml);
    expect(result.diagnostics?.repairedHtml).toBe(true);
  });

  it("throws UNSAFE_HTML when repair remains unsafe", async () => {
    await expect(
      runNewsCanvasPipeline(
        { story: "This article has enough detail. ".repeat(8), includeDiagnostics: true },
        {
          triageEvidence: vi.fn().mockResolvedValue(triage),
          editorialVisualPlan: vi.fn().mockResolvedValue(plan),
          htmlCompose: vi.fn().mockResolvedValue({
            summary: "Explainer",
            editorialPlan: ["Plan"],
            interactionPlan: ["Interaction"],
            html: '<script src="https://example.com/app.js"></script>',
            warnings: []
          }),
          htmlRepair: vi.fn().mockResolvedValue({
            summary: "Explainer",
            editorialPlan: ["Plan"],
            interactionPlan: ["Interaction"],
            html: '<script src="https://example.com/app.js"></script>',
            warnings: []
          })
        }
      )
    ).rejects.toMatchObject({
      status: 422,
      appError: { code: "UNSAFE_HTML" }
    } satisfies Partial<PipelineError>);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/unit/news-canvas-pipeline.test.ts`

Expected: FAIL because `news-canvas-pipeline.ts` does not exist.

- [ ] **Step 3: Implement the pipeline runner**

Create `lib/pipeline/news-canvas-pipeline.ts`:

```ts
import { validateGeneratedHtml } from "@/lib/html-safety";
import { parseGenerateResult } from "@/lib/parse-generate-result";
import { runEditorialVisualPlannerAgent } from "@/lib/pipeline/agents/editorial-visual-planner-agent";
import { runHtmlComposerAgent } from "@/lib/pipeline/agents/html-composer-agent";
import { runHtmlRepairAgent } from "@/lib/pipeline/agents/html-repair-agent";
import { runTriageEvidenceAgent } from "@/lib/pipeline/agents/triage-evidence-agent";
import { selectPlaybook } from "@/lib/pipeline/playbooks";
import { PipelineError, type EditorialVisualPlan, type HtmlComposerOutput, type PipelineInput, type PipelineResult, type TriageEvidenceResult } from "@/lib/pipeline/types";

type PipelineDeps = {
  triageEvidence?: (input: PipelineInput) => Promise<TriageEvidenceResult>;
  editorialVisualPlan?: (input: {
    triage: TriageEvidenceResult;
    playbookInstructions: string;
  }) => Promise<EditorialVisualPlan>;
  htmlCompose?: (input: {
    triage: TriageEvidenceResult;
    plan: EditorialVisualPlan;
    playbookInstructions: string;
  }) => Promise<HtmlComposerOutput>;
  htmlRepair?: (input: {
    triage: TriageEvidenceResult;
    plan: EditorialVisualPlan;
    unsafeHtml: string;
    safetyFailureReason: string;
  }) => Promise<HtmlComposerOutput>;
};

export async function runNewsCanvasPipeline(
  input: PipelineInput,
  deps: PipelineDeps = {}
): Promise<PipelineResult> {
  const triageRunner = deps.triageEvidence ?? runTriageEvidenceAgent;
  const plannerRunner = deps.editorialVisualPlan ?? runEditorialVisualPlannerAgent;
  const composerRunner = deps.htmlCompose ?? runHtmlComposerAgent;
  const repairRunner = deps.htmlRepair ?? runHtmlRepairAgent;

  const timings = {
    triageEvidence: 0,
    editorialVisualPlan: 0,
    htmlComposition: 0,
    htmlRepair: undefined as number | undefined
  };

  const triage = await timed((ms) => { timings.triageEvidence = ms; }, () => triageRunner(input));
  const playbook = selectPlaybook(triage);
  const usedFallback = playbook.id === "generic-fallback";

  const plan = await timed(
    (ms) => { timings.editorialVisualPlan = ms; },
    () => plannerRunner({ triage, playbookInstructions: playbook.instructions })
  );

  const composed = await timed(
    (ms) => { timings.htmlComposition = ms; },
    () => composerRunner({ triage, plan, playbookInstructions: playbook.instructions })
  );

  const parsed = parseGenerateResult(composed);
  if (!parsed.ok) {
    throw new PipelineError(502, parsed.error);
  }

  const fallbackWarning = usedFallback
    ? [`Used generic fallback playbook${triage.fallbackReason ? `: ${triage.fallbackReason}` : "."}`]
    : [];

  const firstSafety = validateGeneratedHtml(parsed.value.html);
  if (firstSafety.ok) {
    return {
      result: {
        ...parsed.value,
        warnings: [...fallbackWarning, ...parsed.value.warnings]
      },
      diagnostics: input.includeDiagnostics
        ? buildDiagnostics(triage, playbook.id, usedFallback, false, timings)
        : undefined
    };
  }

  const repaired = await timed(
    (ms) => { timings.htmlRepair = ms; },
    () => repairRunner({
      triage,
      plan,
      unsafeHtml: parsed.value.html,
      safetyFailureReason: firstSafety.reason
    })
  );

  const repairedParsed = parseGenerateResult(repaired);
  if (!repairedParsed.ok) {
    throw new PipelineError(502, repairedParsed.error);
  }

  const secondSafety = validateGeneratedHtml(repairedParsed.value.html);
  if (!secondSafety.ok) {
    throw new PipelineError(422, {
      code: "UNSAFE_HTML",
      message: "Generated HTML was blocked by the safety validator.",
      detail: secondSafety.reason,
      retryable: true
    });
  }

  return {
    result: {
      ...repairedParsed.value,
      warnings: [...fallbackWarning, ...repairedParsed.value.warnings]
    },
    diagnostics: input.includeDiagnostics
      ? buildDiagnostics(triage, playbook.id, usedFallback, true, timings, firstSafety.reason)
      : undefined
  };
}

async function timed<T>(record: (ms: number) => void, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    return await fn();
  } finally {
    record(Date.now() - started);
  }
}
```

Add this `buildDiagnostics` helper in the same file:

```ts
function buildDiagnostics(
  triage: TriageEvidenceResult,
  selectedPlaybook: string,
  usedFallback: boolean,
  repairedHtml: boolean,
  stageTimingsMs: {
    triageEvidence: number;
    editorialVisualPlan: number;
    htmlComposition: number;
    htmlRepair?: number;
  },
  safetyFailureReason?: string
) {
  return {
    storyFamily: triage.storyFamily,
    confidence: triage.confidence,
    selectedPlaybook,
    usedFallback,
    fallbackReason: usedFallback ? triage.fallbackReason ?? "Low confidence or unsupported story family." : undefined,
    evidenceCounts: {
      actors: triage.actors.length,
      timelineEvents: triage.timelineEvents.length,
      numbers: triage.numbers.length,
      claims: triage.claims.length,
      quotes: triage.quotes.length,
      excerpts: triage.excerpts.length
    },
    repairedHtml,
    safetyFailureReason,
    stageTimingsMs
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/unit/news-canvas-pipeline.test.ts`

Expected: PASS.

- [ ] **Step 5: Run all pipeline unit tests**

Run: `npm run test -- tests/unit/generate-types.test.ts tests/unit/pipeline-types.test.ts tests/unit/playbook-selector.test.ts tests/unit/pipeline-prompts.test.ts tests/unit/pipeline-agents.test.ts tests/unit/news-canvas-pipeline.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add lib/pipeline tests/unit
git commit -m "feat: orchestrate news canvas pipeline"
```

## Chunk 4: Public API Route Integration

### Task 7: Switch `/api/generate` To The Pipeline

**Files:**
- Modify: `app/api/generate/route.ts`
- Modify: `tests/api/generate-route.test.ts`

- [ ] **Step 1: Update API tests to mock the pipeline**

Modify `tests/api/generate-route.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/generate/route";
import { runNewsCanvasPipeline } from "@/lib/pipeline/news-canvas-pipeline";
import { PipelineError } from "@/lib/pipeline/types";

vi.mock("@/lib/pipeline/news-canvas-pipeline", () => ({
  runNewsCanvasPipeline: vi.fn()
}));

const safeHtml =
  "<!doctype html><html><body><button>Next</button><script>document.querySelector('button')?.addEventListener('click',()=>{})</script></body></html>";

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects invalid story input before running the pipeline", async () => {
    const response = await POST(new Request("http://test.local/api/generate", {
      method: "POST",
      body: JSON.stringify({ story: "short" })
    }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(runNewsCanvasPipeline).not.toHaveBeenCalled();
  });

  it("returns a staged result for safe html", async () => {
    vi.mocked(runNewsCanvasPipeline).mockResolvedValue({
      result: {
        summary: "Explainer",
        editorialPlan: ["Plan"],
        interactionPlan: ["Interaction"],
        html: safeHtml,
        warnings: []
      }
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

  it("returns diagnostics when requested", async () => {
    vi.mocked(runNewsCanvasPipeline).mockResolvedValue({
      result: {
        summary: "Explainer",
        editorialPlan: ["Plan"],
        interactionPlan: ["Interaction"],
        html: safeHtml,
        warnings: []
      },
      diagnostics: {
        storyFamily: "conflict-dispute",
        confidence: 0.9,
        selectedPlaybook: "conflict-dispute",
        usedFallback: false,
        evidenceCounts: { actors: 1, timelineEvents: 1, numbers: 0, claims: 0, quotes: 0, excerpts: 1 },
        repairedHtml: false,
        stageTimingsMs: { triageEvidence: 1, editorialVisualPlan: 1, htmlComposition: 1 }
      }
    });

    const response = await POST(new Request("http://test.local/api/generate", {
      method: "POST",
      body: JSON.stringify({
        story: "This article has enough detail. ".repeat(8),
        includeDiagnostics: true
      })
    }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.diagnostics.storyFamily).toBe("conflict-dispute");
  });

  it("surfaces pipeline errors", async () => {
    vi.mocked(runNewsCanvasPipeline).mockRejectedValue(new PipelineError(422, {
      code: "UNSAFE_HTML",
      message: "Generated HTML was blocked by the safety validator.",
      retryable: true
    }));

    const response = await POST(new Request("http://test.local/api/generate", {
      method: "POST",
      body: JSON.stringify({ story: "This article has enough detail. ".repeat(8) })
    }));
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.error.code).toBe("UNSAFE_HTML");
  });
});
```

- [ ] **Step 2: Run the API test to verify it fails**

Run: `npm run test -- tests/api/generate-route.test.ts`

Expected: FAIL because the route still imports `newsCanvasAgentRunner`.

- [ ] **Step 3: Update the route**

Modify `app/api/generate/route.ts`:

```ts
import { NextResponse } from "next/server";
import { runNewsCanvasPipeline } from "@/lib/pipeline/news-canvas-pipeline";
import { PipelineError } from "@/lib/pipeline/types";
import { validateStoryInput } from "@/lib/story-validation";
import {
  GenerateRequestSchema,
  type AppError,
  type GenerateApiResponse
} from "@/lib/types";

export const runtime = "nodejs";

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

    const pipelineResult = await runNewsCanvasPipeline(validation.value);

    return NextResponse.json<GenerateApiResponse>({
      ok: true,
      result: pipelineResult.result,
      diagnostics: pipelineResult.diagnostics
    });
  } catch (error) {
    if (error instanceof PipelineError) {
      return errorResponse(error.status, error.appError);
    }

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

- [ ] **Step 4: Run the API test to verify it passes**

Run: `npm run test -- tests/api/generate-route.test.ts`

Expected: PASS.

- [ ] **Step 5: Run related tests**

Run: `npm run test -- tests/api/generate-route.test.ts tests/unit/story-validation.test.ts tests/unit/html-safety.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/api/generate/route.ts tests/api/generate-route.test.ts
git commit -m "feat: route generation through staged pipeline"
```

## Chunk 5: Reviewer Diagnostics UI

### Task 8: Add Collapsed Diagnostics Panel

**Files:**
- Create: `components/diagnostics-panel.tsx`
- Modify: `components/result-view.tsx`
- Modify: `app/globals.css`
- Test: `tests/components/diagnostics-panel.test.tsx`

- [ ] **Step 1: Write failing diagnostics panel tests**

Create `tests/components/diagnostics-panel.test.tsx`:

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DiagnosticsPanel } from "@/components/diagnostics-panel";
import type { NewsCanvasDiagnostics } from "@/lib/types";

const diagnostics: NewsCanvasDiagnostics = {
  storyFamily: "conflict-dispute",
  confidence: 0.88,
  selectedPlaybook: "conflict-dispute",
  usedFallback: false,
  evidenceCounts: {
    actors: 2,
    timelineEvents: 1,
    numbers: 0,
    claims: 2,
    quotes: 1,
    excerpts: 4
  },
  repairedHtml: true,
  safetyFailureReason: "Generated HTML cannot include external script tags.",
  stageTimingsMs: {
    triageEvidence: 100,
    editorialVisualPlan: 120,
    htmlComposition: 200,
    htmlRepair: 80
  }
};

describe("DiagnosticsPanel", () => {
  it("is collapsed by default and expands details", () => {
    render(<DiagnosticsPanel diagnostics={diagnostics} />);

    expect(screen.getByRole("button", { name: /reviewer diagnostics/i })).toBeInTheDocument();
    expect(screen.queryByText(/conflict-dispute/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /reviewer diagnostics/i }));

    expect(screen.getByText("conflict-dispute")).toBeInTheDocument();
    expect(screen.getByText(/88%/)).toBeInTheDocument();
    expect(screen.getByText(/external script/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/components/diagnostics-panel.test.tsx`

Expected: FAIL because `DiagnosticsPanel` does not exist.

- [ ] **Step 3: Implement the component and render it from `ResultView`**

Create `components/diagnostics-panel.tsx`:

```tsx
"use client";

import { Bug, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import type { NewsCanvasDiagnostics } from "@/lib/types";

type DiagnosticsPanelProps = {
  diagnostics: NewsCanvasDiagnostics;
};

export function DiagnosticsPanel({ diagnostics }: DiagnosticsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const confidence = `${Math.round(diagnostics.confidence * 100)}%`;

  return (
    <section className="panel diagnostics-panel">
      <button
        type="button"
        className="diagnostics-toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        {isOpen ? <ChevronDown aria-hidden="true" size={18} /> : <ChevronRight aria-hidden="true" size={18} />}
        <Bug aria-hidden="true" size={18} />
        Reviewer diagnostics
      </button>

      {isOpen ? (
        <div className="diagnostics-grid">
          <div><strong>Family</strong><span>{diagnostics.storyFamily}</span></div>
          <div><strong>Confidence</strong><span>{confidence}</span></div>
          <div><strong>Playbook</strong><span>{diagnostics.selectedPlaybook}</span></div>
          <div><strong>Fallback</strong><span>{diagnostics.usedFallback ? diagnostics.fallbackReason ?? "Yes" : "No"}</span></div>
          <div><strong>Repair</strong><span>{diagnostics.repairedHtml ? "Used" : "Not used"}</span></div>
          {diagnostics.safetyFailureReason ? (
            <div className="diagnostics-wide">
              <strong>Safety rule</strong>
              <span>{diagnostics.safetyFailureReason}</span>
            </div>
          ) : null}
          <div className="diagnostics-wide">
            <strong>Evidence</strong>
            <span>
              {diagnostics.evidenceCounts.actors} actors, {diagnostics.evidenceCounts.timelineEvents} events, {diagnostics.evidenceCounts.numbers} numbers, {diagnostics.evidenceCounts.claims} claims, {diagnostics.evidenceCounts.quotes} quotes, {diagnostics.evidenceCounts.excerpts} excerpts
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
```

Modify `components/result-view.tsx` to accept `diagnostics?: NewsCanvasDiagnostics` and render `<DiagnosticsPanel diagnostics={diagnostics} />` below the result grid when provided.

Add compact CSS classes in `app/globals.css` for `.diagnostics-panel`, `.diagnostics-toggle`, `.diagnostics-grid`, and `.diagnostics-wide`.

- [ ] **Step 4: Run the component test to verify it passes**

Run: `npm run test -- tests/components/diagnostics-panel.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/diagnostics-panel.tsx components/result-view.tsx app/globals.css tests/components/diagnostics-panel.test.tsx
git commit -m "feat: add reviewer diagnostics panel"
```

### Task 9: Wire Diagnostics Toggle Through The Generator UI

**Files:**
- Modify: `components/news-canvas-generator.tsx`
- Modify: `tests/components/news-canvas-generator.test.tsx`
- Modify: `tests/e2e/generate.spec.ts`

- [ ] **Step 1: Add failing UI tests for requesting diagnostics**

Modify `tests/components/news-canvas-generator.test.tsx`:

```tsx
it("requests and displays reviewer diagnostics when enabled", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => ({
      ...successResponse,
      diagnostics: {
        storyFamily: "conflict-dispute",
        confidence: 0.9,
        selectedPlaybook: "conflict-dispute",
        usedFallback: false,
        evidenceCounts: { actors: 1, timelineEvents: 1, numbers: 0, claims: 0, quotes: 0, excerpts: 1 },
        repairedHtml: false,
        stageTimingsMs: { triageEvidence: 1, editorialVisualPlan: 1, htmlComposition: 1 }
      }
    })
  } as Response);

  render(<NewsCanvasGenerator />);
  fireEvent.click(screen.getByLabelText(/reviewer diagnostics/i));
  fireEvent.change(screen.getByLabelText(/^Story$/i), {
    target: { value: "This article has enough detail. ".repeat(8) }
  });
  fireEvent.click(screen.getByRole("button", { name: /generate/i }));

  await waitFor(() => {
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/generate",
      expect.objectContaining({
        body: expect.stringContaining('"includeDiagnostics":true')
      })
    );
  });
  expect(await screen.findByRole("button", { name: /reviewer diagnostics/i })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the component test to verify it fails**

Run: `npm run test -- tests/components/news-canvas-generator.test.tsx`

Expected: FAIL because the UI does not have a diagnostics checkbox.

- [ ] **Step 3: Implement diagnostics state and request flag**

Modify `components/news-canvas-generator.tsx`:

```tsx
const [includeDiagnostics, setIncludeDiagnostics] = useState(false);
const [diagnostics, setDiagnostics] = useState<NewsCanvasDiagnostics | null>(null);
```

Send the flag:

```tsx
body: JSON.stringify({ title, source, story, includeDiagnostics })
```

Store returned diagnostics:

```tsx
setResult(body.result);
setDiagnostics(body.diagnostics ?? null);
```

Reset diagnostics when starting a request and render:

```tsx
{result ? <ResultView result={result} diagnostics={diagnostics ?? undefined} /> : null}
```

Add a checkbox in the form:

```tsx
<label className="checkbox-label">
  <input
    type="checkbox"
    checked={includeDiagnostics}
    onChange={(event) => setIncludeDiagnostics(event.target.checked)}
  />
  <span>Reviewer diagnostics</span>
</label>
```

- [ ] **Step 4: Add mocked diagnostics E2E coverage**

Modify `tests/e2e/generate.spec.ts` by adding a second test that checks the checkbox, mocks `diagnostics`, expands the diagnostics panel, and expects the story family to be visible.

Run: `npm run test:e2e -- tests/e2e/generate.spec.ts`

Expected: PASS after implementation.

- [ ] **Step 5: Run UI tests**

Run: `npm run test -- tests/components/news-canvas-generator.test.tsx tests/components/diagnostics-panel.test.tsx`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add components/news-canvas-generator.tsx tests/components/news-canvas-generator.test.tsx tests/e2e/generate.spec.ts
git commit -m "feat: request reviewer diagnostics from generator"
```

## Chunk 6: Evaluation-Only One-Shot Baseline And Benchmark Harness

### Task 10: Add Env-Gated One-Shot Baseline API

**Files:**
- Create: `lib/evaluation/one-shot-baseline.ts`
- Create: `app/api/benchmark/one-shot/route.ts`
- Modify: `.env.example`
- Test: `tests/api/benchmark-one-shot-route.test.ts`

- [ ] **Step 1: Write failing benchmark route tests**

Create `tests/api/benchmark-one-shot-route.test.ts`:

```ts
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
    const response = await POST(new Request("http://test.local/api/benchmark/one-shot", {
      method: "POST",
      body: JSON.stringify({ story: "This article has enough detail. ".repeat(8) })
    }));

    expect(response.status).toBe(404);
    expect(runOneShotBaseline).not.toHaveBeenCalled();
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

    const response = await POST(new Request("http://test.local/api/benchmark/one-shot", {
      method: "POST",
      body: JSON.stringify({ story: "This article has enough detail. ".repeat(8) })
    }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.summary).toBe("Baseline");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/api/benchmark-one-shot-route.test.ts`

Expected: FAIL because the route and helper do not exist.

- [ ] **Step 3: Implement the baseline helper and route**

Create `lib/evaluation/one-shot-baseline.ts`:

```ts
import { newsCanvasAgentRunner } from "@/lib/agent/news-canvas-agent";
import type { GenerateRequest } from "@/lib/types";

export async function runOneShotBaseline(input: GenerateRequest) {
  return newsCanvasAgentRunner.generate(input);
}
```

Create `app/api/benchmark/one-shot/route.ts`:

```ts
import { NextResponse } from "next/server";
import { runOneShotBaseline } from "@/lib/evaluation/one-shot-baseline";
import { validateStoryInput } from "@/lib/story-validation";
import { GenerateRequestSchema } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.ENABLE_NEWS_CANVAS_BENCHMARK !== "true") {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const json = await request.json();
  const parsed = GenerateRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const validation = validateStoryInput(parsed.data);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, error: validation.error }, { status: 400 });
  }

  const result = await runOneShotBaseline(validation.value);
  return NextResponse.json({ ok: true, result });
}
```

Modify `.env.example`:

```env
ENABLE_NEWS_CANVAS_BENCHMARK=false
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- tests/api/benchmark-one-shot-route.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/evaluation/one-shot-baseline.ts app/api/benchmark/one-shot/route.ts .env.example tests/api/benchmark-one-shot-route.test.ts
git commit -m "feat: add evaluation-only baseline route"
```

### Task 11: Add Manual Benchmark Review Surface

**Files:**
- Create: `lib/evaluation/benchmark-articles.ts`
- Create: `app/benchmark/page.tsx`
- Create: `components/benchmark/benchmark-reviewer.tsx`
- Modify: `app/globals.css`
- Modify: `README.md`

- [ ] **Step 1: Add a failing component smoke test**

Create `tests/components/benchmark-reviewer.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BenchmarkReviewer } from "@/components/benchmark/benchmark-reviewer";

describe("BenchmarkReviewer", () => {
  it("renders benchmark article choices and disabled notice", () => {
    render(<BenchmarkReviewer benchmarkEnabled={false} />);

    expect(screen.getByRole("heading", { name: /benchmark review/i })).toBeInTheDocument();
    expect(screen.getByText(/ENABLE_NEWS_CANVAS_BENCHMARK/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- tests/components/benchmark-reviewer.test.tsx`

Expected: FAIL because `BenchmarkReviewer` does not exist.

- [ ] **Step 3: Add benchmark fixtures**

Create `lib/evaluation/benchmark-articles.ts`:

```ts
export type BenchmarkArticle = {
  id: string;
  family: string;
  title: string;
  source: string;
  story: string;
};

export const benchmarkArticles: BenchmarkArticle[] = [
  {
    id: "conflict-dispute-sample",
    family: "conflict-dispute",
    title: "Housing dispute sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story for a two-sided dispute. ".repeat(8)
  },
  {
    id: "crisis-incident-sample",
    family: "crisis-incident",
    title: "Incident update sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story for a fast-moving incident. ".repeat(8)
  },
  {
    id: "policy-money-sample",
    family: "policy-money",
    title: "Policy cost sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story about household costs and eligibility. ".repeat(8)
  },
  {
    id: "investigation-accountability-sample",
    family: "investigation-accountability",
    title: "Accountability sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story about allegations, responses, and evidence. ".repeat(8)
  }
];
```

- [ ] **Step 4: Add benchmark reviewer page and component**

Create `app/benchmark/page.tsx`:

```tsx
import { BenchmarkReviewer } from "@/components/benchmark/benchmark-reviewer";

export default function BenchmarkPage() {
  return (
    <BenchmarkReviewer
      benchmarkEnabled={process.env.ENABLE_NEWS_CANVAS_BENCHMARK === "true"}
    />
  );
}
```

Create `components/benchmark/benchmark-reviewer.tsx`:

```tsx
"use client";

import { useState } from "react";
import { DiagnosticsPanel } from "@/components/diagnostics-panel";
import { benchmarkArticles, type BenchmarkArticle } from "@/lib/evaluation/benchmark-articles";
import type { GenerateApiResponse, GenerateResult, NewsCanvasDiagnostics } from "@/lib/types";

type BenchmarkReviewerProps = {
  benchmarkEnabled: boolean;
};

type BenchmarkRun = {
  staged?: {
    result: GenerateResult;
    diagnostics?: NewsCanvasDiagnostics;
  };
  baseline?: GenerateResult;
  error?: string;
};

export function BenchmarkReviewer({ benchmarkEnabled }: BenchmarkReviewerProps) {
  const [selectedId, setSelectedId] = useState(benchmarkArticles[0]?.id ?? "");
  const [run, setRun] = useState<BenchmarkRun>({});
  const [isLoading, setIsLoading] = useState(false);
  const selected = benchmarkArticles.find((article) => article.id === selectedId) ?? benchmarkArticles[0];

  async function handleRun() {
    if (!selected) return;
    setIsLoading(true);
    setRun({});

    try {
      const staged = await requestStaged(selected);
      const baseline = benchmarkEnabled ? await requestBaseline(selected) : undefined;
      setRun({ staged, baseline });
    } catch (error) {
      setRun({ error: error instanceof Error ? error.message : "Benchmark run failed." });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app-shell benchmark-shell">
      <section className="workspace-header">
        <p className="eyebrow">News Canvas</p>
        <h1>Benchmark Review</h1>
        {!benchmarkEnabled ? (
          <p className="muted">Set ENABLE_NEWS_CANVAS_BENCHMARK=true to enable one-shot baseline comparison.</p>
        ) : null}
      </section>

      <section className="benchmark-controls">
        <label>
          <span>Benchmark article</span>
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {benchmarkArticles.map((article) => (
              <option key={article.id} value={article.id}>
                {article.family}: {article.title}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={handleRun} disabled={isLoading || !selected}>
          {isLoading ? "Running" : "Run benchmark"}
        </button>
      </section>

      {run.error ? <p className="error-banner">{run.error}</p> : null}

      <section className="benchmark-grid">
        <BenchmarkColumn title="Staged pipeline" result={run.staged?.result} />
        <BenchmarkColumn title="One-shot baseline" result={run.baseline} disabled={!benchmarkEnabled} />
      </section>

      {run.staged?.diagnostics ? <DiagnosticsPanel diagnostics={run.staged.diagnostics} /> : null}
    </main>
  );
}

function BenchmarkColumn({
  title,
  result,
  disabled
}: {
  title: string;
  result?: GenerateResult;
  disabled?: boolean;
}) {
  return (
    <section className="panel benchmark-column">
      <h2>{title}</h2>
      {disabled ? <p className="muted">Baseline disabled.</p> : null}
      {result ? (
        <>
          <p>{result.summary}</p>
          <iframe title={`${title} preview`} sandbox="allow-scripts" srcDoc={result.html} />
        </>
      ) : null}
    </section>
  );
}

async function requestStaged(article: BenchmarkArticle) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: article.title,
      source: article.source,
      story: article.story,
      includeDiagnostics: true
    })
  });
  const body = (await response.json()) as GenerateApiResponse;
  if (!body.ok) throw new Error(body.error.message);
  return { result: body.result, diagnostics: body.diagnostics };
}

async function requestBaseline(article: BenchmarkArticle) {
  const response = await fetch("/api/benchmark/one-shot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: article.title,
      source: article.source,
      story: article.story
    })
  });
  const body = await response.json();
  if (!body.ok) throw new Error(body.error?.message ?? "Baseline failed.");
  return body.result as GenerateResult;
}
```

Keep the component direct and small. If it grows past about 250 lines during implementation, split preview rendering into `components/benchmark/benchmark-result-column.tsx`.

- [ ] **Step 5: Document benchmark enablement**

Modify `README.md`:

````md
## Benchmark Review

The normal app uses the staged news canvas pipeline. To compare it against the old one-shot agent, set:

```bash
ENABLE_NEWS_CANVAS_BENCHMARK=true
```

Then start the app and open `/benchmark`. The benchmark route is disabled unless this flag is set.
````

- [ ] **Step 6: Run tests**

Run: `npm run test -- tests/components/benchmark-reviewer.test.tsx tests/api/benchmark-one-shot-route.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/evaluation/benchmark-articles.ts app/benchmark/page.tsx components/benchmark README.md app/globals.css tests/components/benchmark-reviewer.test.tsx
git commit -m "feat: add manual benchmark review surface"
```

## Chunk 7: Final Verification

### Task 12: Full Verification And Cleanup

**Files:**
- Modify only if verification finds narrow issues.

- [ ] **Step 1: Run unit and component tests**

Run: `npm run test`

Expected: PASS.

- [ ] **Step 2: Run production build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 3: Run Playwright smoke tests**

Run: `npm run test:e2e`

Expected: PASS.

- [ ] **Step 4: Inspect git status**

Run: `git status --short`

Expected: only intentional source/test/doc changes are present. Existing unrelated `anysearch-skill.zip` may still appear untracked and should not be staged unless the user asks.

- [ ] **Step 5: Commit final verification notes if needed**

If verification required small fixes:

```bash
git add app app/globals.css components lib tests README.md .env.example
git commit -m "test: verify staged news canvas pipeline"
```

If no changes were needed after previous commits, do not create an empty commit.

## Execution Notes

- Use @test-driven-development during implementation.
- Use @verification-before-completion before claiming the implementation is done.
- Keep the normal `/api/generate` path focused on one generated HTML result.
- Keep the one-shot baseline reachable only through the env-gated benchmark path.
- Do not expose hidden chain of thought or raw OpenAI traces in the UI.
- Do not run live model calls in CI; all automated tests should mock staged agents, baseline generation, and API responses.
