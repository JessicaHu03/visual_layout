import { validateGeneratedHtml } from "@/lib/html-safety";
import { parseGenerateResult } from "@/lib/parse-generate-result";
import { runEditorialVisualPlannerAgent } from "@/lib/pipeline/agents/editorial-visual-planner-agent";
import { runHtmlComposerAgent } from "@/lib/pipeline/agents/html-composer-agent";
import { runHtmlRepairAgent } from "@/lib/pipeline/agents/html-repair-agent";
import { runTriageEvidenceAgent } from "@/lib/pipeline/agents/triage-evidence-agent";
import { selectPlaybook } from "@/lib/pipeline/playbooks";
import {
  PipelineError,
  type EditorialVisualPlan,
  type HtmlComposerOutput,
  type PipelineInput,
  type PipelineResult,
  type PipelineRunTrace,
  type TriageEvidenceResult
} from "@/lib/pipeline/types";

type PipelineDeps = {
  triageEvidence?: (input: PipelineInput) => Promise<TriageEvidenceResult>;
  editorialVisualPlan?: (input: {
    triage: TriageEvidenceResult;
    playbookInstructions: string;
  }) => Promise<EditorialVisualPlan>;
  htmlCompose?: (input: {
    triage: TriageEvidenceResult;
    plan: EditorialVisualPlan;
    playbookInstructions: string;
  }) => Promise<HtmlComposerOutput>;
  htmlRepair?: (input: {
    triage: TriageEvidenceResult;
    plan: EditorialVisualPlan;
    unsafeHtml: string;
    safetyFailureReason: string;
  }) => Promise<HtmlComposerOutput>;
};

type StageTimings = {
  triageEvidence: number;
  editorialVisualPlan: number;
  htmlComposition: number;
  htmlRepair?: number;
};

export async function runNewsCanvasPipeline(
  input: PipelineInput,
  deps: PipelineDeps = {}
): Promise<PipelineResult> {
  const triageRunner = deps.triageEvidence ?? runTriageEvidenceAgent;
  const plannerRunner = deps.editorialVisualPlan ?? runEditorialVisualPlannerAgent;
  const composerRunner = deps.htmlCompose ?? runHtmlComposerAgent;
  const repairRunner = deps.htmlRepair ?? runHtmlRepairAgent;
  const timings: StageTimings = {
    triageEvidence: 0,
    editorialVisualPlan: 0,
    htmlComposition: 0
  };

  const triage = await timed(
    (ms) => {
      timings.triageEvidence = ms;
    },
    () => triageRunner(input)
  );
  const playbook = selectPlaybook(triage);
  const usedFallback = playbook.id === "generic-fallback";

  const plan = await timed(
    (ms) => {
      timings.editorialVisualPlan = ms;
    },
    () =>
      plannerRunner({
        triage,
        playbookInstructions: playbook.instructions
      })
  );

  const composed = await timed(
    (ms) => {
      timings.htmlComposition = ms;
    },
    () =>
      composerRunner({
        triage,
        plan,
        playbookInstructions: playbook.instructions
      })
  );

  const parsed = parseGenerateResult(composed);
  if (!parsed.ok) {
    throw new PipelineError(502, parsed.error);
  }

  const fallbackWarning = usedFallback
    ? [
        `Used generic fallback playbook${
          triage.fallbackReason ? `: ${triage.fallbackReason}` : "."
        }`
      ]
    : [];
  const firstSafety = validateGeneratedHtml(parsed.value.html);

  if (firstSafety.ok) {
    return {
      result: {
        ...parsed.value,
        warnings: [...fallbackWarning, ...parsed.value.warnings]
      },
      diagnostics: input.includeDiagnostics
        ? buildDiagnostics(triage, playbook.id, usedFallback, false, timings)
        : undefined,
      runTrace: input.includeDiagnostics
        ? buildRunTrace({
            input,
            triage,
            selectedPlaybook: playbook.id,
            usedFallback,
            plan,
            composed: parsed.value,
            finalHtml: parsed.value.html
          })
        : undefined
    };
  }

  const repaired = await timed(
    (ms) => {
      timings.htmlRepair = ms;
    },
    () =>
      repairRunner({
        triage,
        plan,
        unsafeHtml: parsed.value.html,
        safetyFailureReason: firstSafety.reason
      })
  );

  const repairedParsed = parseGenerateResult(repaired);
  if (!repairedParsed.ok) {
    throw new PipelineError(502, repairedParsed.error);
  }

  const secondSafety = validateGeneratedHtml(repairedParsed.value.html);
  if (!secondSafety.ok) {
    throw new PipelineError(422, {
      code: "UNSAFE_HTML",
      message: "Generated HTML was blocked by the safety validator.",
      detail: secondSafety.reason,
      retryable: true
    });
  }

  return {
    result: {
      ...repairedParsed.value,
      warnings: [...fallbackWarning, ...repairedParsed.value.warnings]
    },
    diagnostics: input.includeDiagnostics
      ? buildDiagnostics(
          triage,
          playbook.id,
          usedFallback,
          true,
          timings,
          firstSafety.reason
        )
      : undefined,
    runTrace: input.includeDiagnostics
      ? buildRunTrace({
          input,
          triage,
          selectedPlaybook: playbook.id,
          usedFallback,
          plan,
          composed: parsed.value,
          repair: {
            safetyFailureReason: firstSafety.reason,
            output: repairedParsed.value
          },
          finalHtml: repairedParsed.value.html
        })
      : undefined
  };
}

async function timed<T>(
  record: (ms: number) => void,
  fn: () => Promise<T>
): Promise<T> {
  const started = Date.now();

  try {
    return await fn();
  } finally {
    record(Date.now() - started);
  }
}

function buildDiagnostics(
  triage: TriageEvidenceResult,
  selectedPlaybook: string,
  usedFallback: boolean,
  repairedHtml: boolean,
  stageTimingsMs: StageTimings,
  safetyFailureReason?: string
) {
  return {
    storyFamily: triage.storyFamily,
    confidence: triage.confidence,
    selectedPlaybook,
    usedFallback,
    fallbackReason: usedFallback
      ? triage.fallbackReason ?? "Low confidence or unsupported story family."
      : undefined,
    evidenceCounts: {
      actors: triage.actors.length,
      timelineEvents: triage.timelineEvents.length,
      numbers: triage.numbers.length,
      claims: triage.claims.length,
      quotes: triage.quotes.length,
      excerpts: triage.excerpts.length
    },
    repairedHtml,
    safetyFailureReason,
    stageTimingsMs
  };
}

function buildRunTrace(trace: PipelineRunTrace): PipelineRunTrace {
  return trace;
}
