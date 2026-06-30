import { z } from "zod";
import type { PipelineRunTrace } from "@/lib/pipeline/types";

export const GenerateRequestSchema = z.object({
  title: z.string().optional(),
  source: z.string().optional(),
  story: z.string(),
  includeDiagnostics: z.boolean().optional()
});

export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

export const StoryFamilySchema = z.enum([
  "conflict-dispute",
  "crisis-incident",
  "policy-money",
  "investigation-accountability",
  "generic-fallback"
]);

export type StoryFamily = z.infer<typeof StoryFamilySchema>;

export const GenerateResultSchema = z.object({
  summary: z.string().min(1),
  editorialPlan: z.array(z.string().min(1)).min(1),
  interactionPlan: z.array(z.string().min(1)).min(1),
  html: z.string().min(1),
  warnings: z.array(z.string()).default([])
});

export type GenerateResult = z.infer<typeof GenerateResultSchema>;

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

export type NewsCanvasDiagnostics = z.infer<
  typeof NewsCanvasDiagnosticsSchema
>;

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
  diagnostics?: NewsCanvasDiagnostics;
  runTrace?: PipelineRunTrace;
};

export type ApiFailure = {
  ok: false;
  error: AppError;
};

export type GenerateApiResponse = ApiSuccess | ApiFailure;
