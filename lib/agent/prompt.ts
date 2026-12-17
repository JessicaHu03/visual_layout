import type { GenerateRequest } from "@/lib/types";

const SOURCE_LANGUAGE_INSTRUCTION =
  "Preserve language: all user-visible text you write must use the same language as the source story. Do not translate to English unless the source story is English.";

export function buildNewsCanvasPrompt(input: GenerateRequest): string {
  const title = input.title ? `Title: ${input.title}\n` : "";
  const source = input.source ? `Source: ${input.source}\n` : "";

  return [
    "Create a one-shot interactive HTML explainer for this news story.",
    "",
    "Requirements:",
    "- Return only the structured output requested by the agent schema.",
    "- Do not reveal hidden chain of thought.",
    "- Provide concise visible editorial planning notes.",
    "- Generate a complete standalone HTML document.",
    "- Use inline CSS and inline JavaScript only.",
    "- Do not use external scripts, external stylesheets, images, fonts, network requests, forms, storage APIs, popups, or top-window navigation.",
    "- Prefer editorial formats such as timelines, explainers, compare cards, decision trees, checklists, annotated numbers, or mini quizzes.",
    "- Make the HTML accessible with semantic headings, buttons, and readable focus states.",
    `- ${SOURCE_LANGUAGE_INSTRUCTION}`,
    "",
    `${title}${source}Story:\n${input.story}`
  ].join("\n");
}
