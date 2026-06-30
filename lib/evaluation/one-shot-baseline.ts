import { newsCanvasAgentRunner } from "@/lib/agent/news-canvas-agent";
import type { GenerateRequest } from "@/lib/types";

export async function runOneShotBaseline(input: GenerateRequest) {
  return newsCanvasAgentRunner.generate(input);
}
