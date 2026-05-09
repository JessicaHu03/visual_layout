import type { GenerateRequest, GenerateResult } from "@/lib/types";

export type AgentRunner = {
  generate(input: GenerateRequest): Promise<GenerateResult>;
};
