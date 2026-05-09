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
