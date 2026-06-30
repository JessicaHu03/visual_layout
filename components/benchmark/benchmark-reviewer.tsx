"use client";

import { useState } from "react";
import { DiagnosticsPanel } from "@/components/diagnostics-panel";
import {
  benchmarkArticles,
  type BenchmarkArticle
} from "@/lib/evaluation/benchmark-articles";
import type {
  GenerateApiResponse,
  GenerateResult,
  NewsCanvasDiagnostics
} from "@/lib/types";

type BenchmarkReviewerProps = {
  benchmarkEnabled: boolean;
};

type BenchmarkRun = {
  staged?: {
    result: GenerateResult;
    diagnostics?: NewsCanvasDiagnostics;
  };
  baseline?: GenerateResult;
  error?: string;
};

type BaselineResponse =
  | { ok: true; result: GenerateResult }
  | { ok: false; error?: { message?: string } };

export function BenchmarkReviewer({ benchmarkEnabled }: BenchmarkReviewerProps) {
  const [selectedId, setSelectedId] = useState(benchmarkArticles[0]?.id ?? "");
  const [run, setRun] = useState<BenchmarkRun>({});
  const [isLoading, setIsLoading] = useState(false);
  const selected =
    benchmarkArticles.find((article) => article.id === selectedId) ??
    benchmarkArticles[0];

  async function handleRun() {
    if (!selected) return;
    setIsLoading(true);
    setRun({});

    try {
      const staged = await requestStaged(selected);
      const baseline = benchmarkEnabled
        ? await requestBaseline(selected)
        : undefined;
      setRun({ staged, baseline });
    } catch (error) {
      setRun({
        error:
          error instanceof Error ? error.message : "Benchmark run failed."
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app-shell benchmark-shell">
      <section className="workspace-header">
        <p className="eyebrow">News Canvas</p>
        <h1>Benchmark Review</h1>
        {!benchmarkEnabled ? (
          <p className="muted">
            Set ENABLE_NEWS_CANVAS_BENCHMARK=true to enable one-shot baseline
            comparison.
          </p>
        ) : null}
      </section>

      <section className="benchmark-controls">
        <label>
          <span>Benchmark article</span>
          <select
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            {benchmarkArticles.map((article) => (
              <option key={article.id} value={article.id}>
                {article.family}: {article.title}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={handleRun} disabled={isLoading || !selected}>
          {isLoading ? "Running" : "Run benchmark"}
        </button>
      </section>

      {run.error ? <p className="error-banner">{run.error}</p> : null}

      <section className="benchmark-grid">
        <BenchmarkColumn title="Staged pipeline" result={run.staged?.result} />
        <BenchmarkColumn
          title="One-shot baseline"
          result={run.baseline}
          disabled={!benchmarkEnabled}
        />
      </section>

      {run.staged?.diagnostics ? (
        <DiagnosticsPanel diagnostics={run.staged.diagnostics} />
      ) : null}
    </main>
  );
}

function BenchmarkColumn({
  title,
  result,
  disabled
}: {
  title: string;
  result?: GenerateResult;
  disabled?: boolean;
}) {
  return (
    <section className="panel benchmark-column">
      <h2>{title}</h2>
      {disabled ? <p className="muted">Baseline disabled.</p> : null}
      {result ? (
        <>
          <p>{result.summary}</p>
          <iframe
            title={`${title} preview`}
            sandbox="allow-scripts"
            srcDoc={result.html}
          />
        </>
      ) : null}
    </section>
  );
}

async function requestStaged(article: BenchmarkArticle) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: article.title,
      source: article.source,
      story: article.story,
      includeDiagnostics: true
    })
  });
  const body = (await response.json()) as GenerateApiResponse;

  if (!body.ok) {
    throw new Error(body.error.message);
  }

  return { result: body.result, diagnostics: body.diagnostics };
}

async function requestBaseline(article: BenchmarkArticle) {
  const response = await fetch("/api/benchmark/one-shot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: article.title,
      source: article.source,
      story: article.story
    })
  });
  const body = (await response.json()) as BaselineResponse;

  if (!body.ok) {
    throw new Error(body.error?.message ?? "Baseline failed.");
  }

  return body.result;
}
