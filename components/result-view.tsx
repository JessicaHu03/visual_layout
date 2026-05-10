import { Code2, ListChecks, MonitorPlay } from "lucide-react";
import type { GenerateResult } from "@/lib/types";

type ResultViewProps = {
  result: GenerateResult;
};

export function ResultView({ result }: ResultViewProps) {
  return (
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

      <div className="panel source-panel">
        <div className="panel-title">
          <Code2 aria-hidden="true" size={18} />
          <h2>HTML Source</h2>
        </div>
        <pre>{result.html}</pre>
      </div>
    </section>
  );
}
