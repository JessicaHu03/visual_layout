import { ListChecks, MonitorPlay } from "lucide-react";
import { DiagnosticsPanel } from "@/components/diagnostics-panel";
import { RunTracePanel } from "@/components/run-trace-panel";
import type { PipelineRunTrace } from "@/lib/pipeline/types";
import type { GenerateResult, NewsCanvasDiagnostics } from "@/lib/types";

type ResultViewProps = {
  result: GenerateResult;
  diagnostics?: NewsCanvasDiagnostics;
  runTrace?: PipelineRunTrace;
};

export function ResultView({ result, diagnostics, runTrace }: ResultViewProps) {
  return (
    <>
      <section className="result-grid" aria-label="Generated canvas result">
        <div className="panel notes-panel">
          <div className="panel-title">
            <ListChecks aria-hidden="true" size={18} />
            <h2>Editorial Plan</h2>
          </div>
          <p>{result.summary}</p>
          <h3>Story Structure</h3>
          <ul>
            {result.editorialPlan.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h3>Interaction Plan</h3>
          <ul>
            {result.interactionPlan.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {result.warnings.length ? (
            <>
              <h3>Warnings</h3>
              <ul>
                {result.warnings.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <div className="panel preview-panel">
          <div className="panel-title">
            <MonitorPlay aria-hidden="true" size={18} />
            <h2>Preview</h2>
          </div>
          <iframe
            title="Generated interactive preview"
            sandbox="allow-scripts"
            srcDoc={result.html}
          />
        </div>
      </section>
      {diagnostics ? <DiagnosticsPanel diagnostics={diagnostics} /> : null}
      {runTrace ? <RunTracePanel trace={runTrace} /> : null}
    </>
  );
}
