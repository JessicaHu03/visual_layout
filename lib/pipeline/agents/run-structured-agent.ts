import { Agent, run } from "@openai/agents";
import type { z } from "zod";

type StructuredOutputSchema = z.ZodObject;

type RunStructuredAgentInput<TSchema extends StructuredOutputSchema> = {
  name: string;
  instructions: string;
  prompt: string;
  outputType: TSchema;
};

export async function runStructuredAgent<
  TSchema extends StructuredOutputSchema
>({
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
