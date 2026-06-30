"use client";

import { Bug, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import type { NewsCanvasDiagnostics } from "@/lib/types";

type DiagnosticsPanelProps = {
  diagnostics: NewsCanvasDiagnostics;
};

export function DiagnosticsPanel({ diagnostics }: DiagnosticsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const confidence = `${Math.round(diagnostics.confidence * 100)}%`;

  return (
    <section className="panel diagnostics-panel">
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
        <Bug aria-hidden="true" size={18} />
        Reviewer diagnostics
      </button>

      {isOpen ? (
        <div className="diagnostics-grid">
          <div>
            <strong>Family</strong>
            <span>{diagnostics.storyFamily}</span>
          </div>
          <div>
            <strong>Confidence</strong>
            <span>{confidence}</span>
          </div>
          <div>
            <strong>Playbook</strong>
            <span>Selected playbook: {diagnostics.selectedPlaybook}</span>
          </div>
          <div>
            <strong>Fallback</strong>
            <span>
              {diagnostics.usedFallback
                ? diagnostics.fallbackReason ?? "Yes"
                : "No"}
            </span>
          </div>
          <div>
            <strong>Repair</strong>
            <span>{diagnostics.repairedHtml ? "Used" : "Not used"}</span>
          </div>
          {diagnostics.safetyFailureReason ? (
            <div className="diagnostics-wide">
              <strong>Safety rule</strong>
              <span>{diagnostics.safetyFailureReason}</span>
            </div>
          ) : null}
          <div className="diagnostics-wide">
            <strong>Evidence</strong>
            <span>
              {diagnostics.evidenceCounts.actors} actors,{" "}
              {diagnostics.evidenceCounts.timelineEvents} events,{" "}
              {diagnostics.evidenceCounts.numbers} numbers,{" "}
              {diagnostics.evidenceCounts.claims} claims,{" "}
              {diagnostics.evidenceCounts.quotes} quotes,{" "}
              {diagnostics.evidenceCounts.excerpts} excerpts
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
