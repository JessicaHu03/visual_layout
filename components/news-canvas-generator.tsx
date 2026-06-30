"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorBanner } from "@/components/error-banner";
import { ResultView } from "@/components/result-view";
import type {
  AppError,
  GenerateApiResponse,
  GenerateResult,
  NewsCanvasDiagnostics
} from "@/lib/types";
import type { PipelineRunTrace } from "@/lib/pipeline/types";

export function NewsCanvasGenerator() {
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [story, setStory] = useState("");
  const [includeDiagnostics, setIncludeDiagnostics] = useState(false);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [diagnostics, setDiagnostics] =
    useState<NewsCanvasDiagnostics | null>(null);
  const [runTrace, setRunTrace] = useState<PipelineRunTrace | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setResult(null);
    setDiagnostics(null);
    setRunTrace(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, source, story, includeDiagnostics })
      });
      const body = (await response.json()) as GenerateApiResponse;

      if (!body.ok) {
        setError(body.error);
        return;
      }

      setResult(body.result);
      setDiagnostics(body.diagnostics ?? null);
      setRunTrace(body.runTrace ?? null);
    } catch {
      setError({
        code: "UNKNOWN_ERROR",
        message: "The request failed before the server returned a response.",
        retryable: true
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace-header">
        <div>
          <p className="eyebrow">News Canvas Generator</p>
          <h1>Turn a news story into an interactive HTML explainer</h1>
        </div>
      </section>

      <section className="workspace">
        <form className="input-panel" onSubmit={handleSubmit}>
          <label>
            <span>Story title</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <label>
            <span>Source</span>
            <input
              value={source}
              onChange={(event) => setSource(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <label>
            <span>Story</span>
            <textarea
              value={story}
              onChange={(event) => setStory(event.target.value)}
              rows={16}
            />
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={includeDiagnostics}
              onChange={(event) =>
                setIncludeDiagnostics(event.target.checked)
              }
            />
            <span>Reviewer diagnostics</span>
          </label>
          <button type="submit" disabled={isLoading}>
            {isLoading ? (
              <Loader2 className="spin" aria-hidden="true" size={18} />
            ) : (
              <Sparkles aria-hidden="true" size={18} />
            )}
            {isLoading ? "Generating" : "Generate"}
          </button>
        </form>

        <section className="output-panel">
          {error ? <ErrorBanner error={error} /> : null}
          {result ? (
            <ResultView
              result={result}
              diagnostics={diagnostics ?? undefined}
              runTrace={runTrace ?? undefined}
            />
          ) : null}
          {!error && !result ? (
            <div className="empty-state">
              <p>Generated planning notes and preview will appear here.</p>
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}
