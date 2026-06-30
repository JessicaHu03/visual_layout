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
  actors: z.array(
    z.object({
      name: z.string().min(1),
      role: z.string().min(1),
      stance: z.string().optional()
    })
  ),
  timelineEvents: z.array(
    z.object({
      label: z.string().min(1),
      date: z.string().optional(),
      evidenceIds: EvidenceIdArray
    })
  ),
  numbers: z.array(
    z.object({
      label: z.string().min(1),
      value: z.string().min(1),
      context: z.string().min(1),
      evidenceIds: EvidenceIdArray
    })
  ),
  claims: z.array(
    z.object({
      claimant: z.string().min(1),
      claim: z.string().min(1),
      status: z.enum(["supported", "disputed", "unclear"]),
      evidenceIds: EvidenceIdArray
    })
  ),
  quotes: z.array(
    z.object({
      speaker: z.string().optional(),
      quote: z.string().min(1),
      evidenceIds: EvidenceIdArray
    })
  ),
  unknowns: z.array(z.string()),
  sourceCaveats: z.array(z.string()),
  excerpts: z
    .array(
      z.object({
        id: z.string().min(1),
        sourceLabel: z.string().min(1),
        text: z.string().min(1),
        purpose: z.string().min(1),
        evidenceIds: EvidenceIdArray
      })
    )
    .min(1)
});

export type TriageEvidenceResult = z.infer<typeof TriageEvidenceResultSchema>;

export const EditorialVisualPlanSchema = z.object({
  readerJob: z.string().min(1),
  thesis: z.string().min(1),
  sectionOrder: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        purpose: z.string().min(1),
        evidenceIds: EvidenceIdArray
      })
    )
    .min(1),
  modules: z
    .array(
      z.object({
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
      })
    )
    .min(1),
  colorSemantics: z.array(
    z.object({
      token: z.string().min(1),
      meaning: z.string().min(1)
    })
  ),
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

export type PipelineRunTrace = {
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

export type PipelineResult = {
  result: GenerateResult;
  diagnostics?: NewsCanvasDiagnostics;
  runTrace?: PipelineRunTrace;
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
