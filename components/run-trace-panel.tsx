"use client";

import { ChevronDown, ChevronRight, Workflow } from "lucide-react";
import { useState } from "react";
import type { PipelineRunTrace } from "@/lib/pipeline/types";

type RunTracePanelProps = {
  trace: PipelineRunTrace;
};

type TraceSection = {
  title: string;
  value: unknown;
  format?: "json" | "text";
};

export function RunTracePanel({ trace }: RunTracePanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const sections: TraceSection[] = [
    {
      title: "Input request",
      value: trace.input
    },
    {
      title: "Triage / evidence",
      value: trace.triage
    },
    {
      title: "Selected playbook",
      value: {
        selectedPlaybook: trace.selectedPlaybook,
        usedFallback: trace.usedFallback
      }
    },
    {
      title: "Editorial / visual plan",
      value: trace.plan
    },
    {
      title: "HTML composer output",
      value: trace.composed
    },
    ...(trace.repair
      ? [
          {
            title: "HTML repair output",
            value: trace.repair
          }
        ]
      : []),
    {
      title: "Final HTML",
      value: trace.finalHtml,
      format: "text"
    }
  ];

  return (
    <section className="panel trace-panel">
      <button
        type="button"
        className="diagnostics-toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        {isOpen ? (
          <ChevronDown aria-hidden="true" size={18} />
        ) : (
          <ChevronRight aria-hidden="true" size={18} />
        )}
        <Workflow aria-hidden="true" size={18} />
        Run trace
      </button>

      {isOpen ? (
        <div className="trace-sections">
          {sections.map((section) => (
            <section className="trace-block" key={section.title}>
              <h3>{section.title}</h3>
              <pre>{formatTraceValue(section.value, section.format)}</pre>
            </section>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function formatTraceValue(value: unknown, format: "json" | "text" = "json") {
  if (format === "text") {
    return typeof value === "string" ? value : String(value);
  }

  return JSON.stringify(value, null, 2);
}
