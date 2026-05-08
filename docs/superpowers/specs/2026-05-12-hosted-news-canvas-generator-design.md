# Hosted News Canvas Generator Design

## Summary

Build a hosted web app that turns a news story into a one-shot, Canvas-style interactive HTML explainer. The user pastes an article or story, clicks generate, and receives a visible editorial plan, a sandboxed live preview, and the standalone HTML source for the generated demo.

The production runtime will use the OpenAI Agents SDK rather than the Codex SDK. The Codex SDK is designed for programmatically controlling local Codex agents from server-side applications and is a better fit for internal tools with local Codex infrastructure. A hosted app needs a normal server-side OpenAI integration that can run reliably in a deployment environment.

## Goals

- Accept a news/article story as input.
- Generate a concise visible editorial plan and interaction plan.
- Generate a standalone HTML document with inline CSS and JavaScript.
- Preview the generated HTML in a sandboxed iframe.
- Show the generated source code for inspection.
- Keep live OpenAI calls on the server only.
- Make the first version deployable as a normal hosted Next.js app.

## Non-Goals

- Do not expose hidden chain of thought. The app shows a concise editorial rationale and implementation plan instead.
- Do not build iterative chat refinement in v1.
- Do not generate React components in v1.
- Do not allow generated output to load external scripts, submit forms, navigate the top page, or call arbitrary network resources.
- Do not run live model calls in CI.

## Architecture

Use a hosted Next.js app with one primary page and one server-side generation endpoint.

The browser page collects article text and sends it to `POST /api/generate`. The API route validates the input, invokes a server-side `newsCanvasAgent`, parses the structured response, validates the generated HTML, and returns a JSON payload. The client renders the planning notes, generated source, and a sandboxed iframe preview.

The generation layer uses the OpenAI Agents SDK because the hosted server owns orchestration, state, validation, and future guardrail logic. A direct Responses API implementation is a viable fallback if the Agents SDK is too heavy for the first proof of concept, but the planned implementation should preserve an agent-runner interface so the runtime can be swapped without changing the UI.

The preview should render through iframe `srcDoc` with a restrictive sandbox. V1 may use `sandbox="allow-scripts"` so generated inline interactions work, but it must not grant `allow-same-origin`, `allow-forms`, `allow-popups`, or top-navigation permissions.

## Components

### `GeneratePage`

The main UI for the app.

Responsibilities:

- Render title, story textarea, optional story title/source fields, and generate button.
- Submit the story to `/api/generate`.
- Display loading, validation, success, and error states.
- Display visible planning notes from the agent.
- Render a sandboxed iframe preview from the returned HTML.
- Display generated HTML source in a read-only code panel.

### `POST /api/generate`

The server-side generation endpoint.

Responsibilities:

- Reject empty, too-short, or oversized stories before model calls.
- Call the generation agent through a narrow interface.
- Parse and normalize the structured agent output.
- Run deterministic HTML safety validation.
- Return a stable JSON response shape to the client.
- Keep detailed server errors out of client responses.

### `newsCanvasAgent`

The server-side agent wrapper.

Responsibilities:

- Use the OpenAI Agents SDK from server-side code only.
- Prompt the agent as an editorial interactive-demo builder.
- Request structured output with:
  - `summary`
  - `editorialPlan`
  - `interactionPlan`
  - `html`
  - `warnings`
- Instruct the agent to produce standalone HTML with inline CSS and JavaScript.
- Instruct the agent not to use external assets or external scripts.
- Instruct the agent to provide visible planning notes, not hidden reasoning.

The agent response must be a structured object, not prose or Markdown. The server should normalize it into this shape:

```ts
type GenerateResult = {
  summary: string;
  editorialPlan: string[];
  interactionPlan: string[];
  html: string;
  warnings: string[];
};
```

If the model returns fenced JSON or surrounding text, the parser may attempt one conservative extraction pass. If extraction fails, the API should return a generation-format error rather than guessing.

### `htmlSafety`

A deterministic safety gate for generated HTML.

Responsibilities:

- Reject external scripts and stylesheets.
- Reject network-loading elements and attributes.
- Reject forms.
- Reject storage APIs.
- Reject navigation and top-window access.
- Reject unsupported tags and suspicious event patterns.
- Return a clear failed rule for user-facing errors.

The safety gate is not a full HTML sanitizer. It is an allowlist validator for generated demos that are already isolated in a sandboxed iframe. The app should fail closed when the validator is unsure.

## Data Flow

1. User pastes a news story and clicks generate.
2. Client sends the story to `POST /api/generate`.
3. API route validates the story.
4. API route invokes `newsCanvasAgent`.
5. Agent returns structured JSON.
6. API route parses and normalizes the result.
7. API route validates `html` through `htmlSafety`.
8. API route returns the normalized result.
9. Client displays the plan, preview, and source.

## Error Handling

- Missing API key: return a server configuration error.
- Empty or too-short story: return a validation error without a model call.
- Model timeout or rate limit: return a retryable generation error.
- Malformed structured output: return a generation-format error.
- Unsafe HTML: block preview and return the failed safety rule.
- Unexpected server error: return a generic message and log details server-side.

## Testing

Automated tests should focus on deterministic behavior:

- Unit tests for story validation.
- Unit tests for structured output parsing.
- Unit tests for HTML safety rules.
- API route tests with a mocked agent runner.
- Component tests for loading, success, validation error, and unsafe HTML states.
- Playwright smoke test for paste story, generate, and preview appears, using a mocked API response.

Live OpenAI calls should be excluded from CI. A manual development script can be added later for real-agent verification.

## References

- Codex SDK docs: https://developers.openai.com/codex/sdk
- OpenAI Agents SDK guide: https://developers.openai.com/api/docs/guides/agents
