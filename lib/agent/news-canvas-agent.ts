import { Agent, run } from "@openai/agents";
import { z } from "zod";
import { buildNewsCanvasPrompt } from "@/lib/agent/prompt";
import type { AgentRunner } from "@/lib/agent/runner";
import {
  GenerateResultSchema,
  type GenerateRequest,
  type GenerateResult
} from "@/lib/types";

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
    return NewsCanvasOutput.parse(result.finalOutput);
  }
}

export const newsCanvasAgentRunner = new NewsCanvasAgentRunner();
