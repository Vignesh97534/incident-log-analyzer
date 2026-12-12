import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import type { IncidentAnalysisResult } from '../types/incident';
import { SeverityTag } from './SeverityTag';

interface AnalysisDashboardProps {
  analysis: IncidentAnalysisResult;
}

/**
 * Displays the structured AI incident report returned by Gemini:
 * 1. Executive Incident Summary & Overall Severity
 * 2. Three Ranked Likely Root Causes with Confidence Levels
 * 3. Chronological Incident Timeline
 * 4. Actionable Debugging Steps with copyable commands
 */
export function AnalysisDashboard({ analysis }: AnalysisDashboardProps) {
  const [copiedStep, setCopiedStep] = useState<number | null>(null);

  const handleCopyCommand = async (stepNumber: number, command: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedStep(stepNumber);
      setTimeout(() => {
        setCopiedStep((current) => (current === stepNumber ? null : current));
      }, 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts; fail silently
    }
  };

  const getConfidenceStyle = (confidence: 'High' | 'Medium' | 'Low') => {
    if (confidence === 'High') {
      return 'text-red-700 bg-red-50 border-red-200';
    }
    if (confidence === 'Medium') {
      return 'text-orange-700 bg-orange-50 border-orange-200';
    }
    return 'text-slate-700 bg-slate-100 border-slate-200';
  };

  const getPriorityStyle = (priority: 'Immediate' | 'Follow-up' | 'Verification') => {
    if (priority === 'Immediate') {
      return 'text-red-700';
    }
    if (priority === 'Follow-up') {
      return 'text-orange-700';
    }
    return 'text-emerald-700';
  };

  return (
    <div className="space-y-6">
      {/* 1. Incident Summary */}
      <section
        id="analysis"
        className="bg-white border border-slate-200 rounded-lg p-6"
        aria-labelledby="incident-summary-heading"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-slate-500">Incident Summary</div>
            <h2
              id="incident-summary-heading"
              className="text-xl font-semibold text-slate-900 mt-1 text-balance"
            >
              {analysis.incidentTitle}
            </h2>
          </div>
          <SeverityTag severity={analysis.overallSeverity} />
        </div>

        <p className="mt-4 text-sm sm:text-base text-slate-700 leading-relaxed max-w-4xl">
          {analysis.summary}
        </p>
      </section>

      {/* 2. Three Ranked Likely Root Causes */}
      <section
        id="root-causes"
        className="bg-white border border-slate-200 rounded-lg p-6"
        aria-labelledby="root-causes-heading"
      >
        <div className="pb-4 border-b border-slate-200">
          <h2 id="root-causes-heading" className="text-lg font-semibold text-slate-900">
            Ranked Likely Root Causes
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Top three hypotheses ordered by supporting log evidence and confidence level.
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {analysis.rootCauses.map((cause) => (
            <div key={cause.rank} className="py-5 first:pt-5 last:pb-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums shrink-0">
                    Rank 0{cause.rank}
                  </span>
                  <h3 className="text-base font-semibold text-slate-900">{cause.title}</h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border font-mono tabular-nums whitespace-nowrap ${getConfidenceStyle(
                      cause.confidence
                    )}`}
                  >
                    <span>{cause.confidence} Confidence</span>
                    <span aria-hidden="true">·</span>
                    <span>{cause.confidenceScore}%</span>
                  </span>
                </div>
              </div>

              <p className="mt-2.5 text-sm text-slate-700 leading-relaxed max-w-4xl">
                {cause.explanation}
              </p>

              <div className="mt-3 text-xs text-slate-600 font-mono bg-slate-50 border border-slate-200 rounded px-3 py-2">
                <span className="font-semibold text-slate-700">Evidence: </span>
                {cause.evidence}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Incident Timeline & 4. Debugging Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chronological Incident Timeline */}
        <section
          id="timeline"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6"
          aria-labelledby="timeline-heading"
        >
          <div className="pb-4 border-b border-slate-200">
            <h2 id="timeline-heading" className="text-lg font-semibold text-slate-900">
              Incident Timeline
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Chronological progression from first warning to current state.
            </p>
          </div>

          <ol className="mt-4 divide-y divide-slate-200">
            {analysis.timeline.map((item, idx) => (
              <li key={`${item.timestamp}-${idx}`} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {item.timestamp}
                  </span>
                  <SeverityTag severity={item.severity} />
                </div>
                <p className="mt-2 text-sm text-slate-800 leading-snug">{item.event}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Suggested Debugging Steps */}
        <section
          id="debug-playbook"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6"
          aria-labelledby="debugging-heading"
        >
          <div className="pb-4 border-b border-slate-200">
            <h2 id="debugging-heading" className="text-lg font-semibold text-slate-900">
              Suggested Debugging Steps
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Recommended checks and remediation commands for the on-call engineer.
            </p>
          </div>

          <ol className="mt-4 divide-y divide-slate-200">
            {analysis.debuggingSteps.map((step) => {
              const isCopied = copiedStep === step.stepNumber;
              return (
                <li key={step.stepNumber} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                        Step {step.stepNumber}
                      </span>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${getPriorityStyle(
                          step.priority
                        )}`}
                      >
                        {step.priority}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyCommand(step.stepNumber, step.commandOrCheck)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy check</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-slate-900">{step.action}</p>

                  <pre className="mt-2 p-3 text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded overflow-x-auto">
                    {step.commandOrCheck}
                  </pre>

                  <p className="mt-2 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Expected outcome: </span>
                    {step.expectedOutcome}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
