import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { PreprocessSummary } from '../types/incident';
import { SeverityTag } from './SeverityTag';

interface PreprocessingPanelProps {
  preprocessing: PreprocessSummary;
}

/**
 * Shows the deterministic backend preprocessing results:
 * - Line & duplicate reduction metrics
 * - Token savings achieved before calling Gemini
 * - Top 5 recurring error patterns with occurrence counts and first/last seen timestamps
 * - Toggleable view of the exact condensed text sent to Gemini
 */
export function PreprocessingPanel({ preprocessing }: PreprocessingPanelProps) {
  const [showCondensed, setShowCondensed] = useState(false);

  return (
    <section
      id="preprocessing"
      className="bg-white border border-slate-200 rounded-lg p-6"
      aria-labelledby="preprocessing-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
        <div>
          <h2 id="preprocessing-heading" className="text-lg font-semibold text-slate-900">
            Preprocessing Pipeline Summary
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Backend deduplication and pattern grouping executed before sending condensed logs to Gemini.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCondensed((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showCondensed ? (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{showCondensed ? 'Hide Condensed Payload' : 'Inspect Condensed Payload'}</span>
        </button>
      </div>

      {/* 4-column KPI strip with hairline dividers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
        <div className="py-4 pr-4">
          <div className="text-xs font-medium text-slate-500">Raw Log Entries</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {preprocessing.nonEmptyLines.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {preprocessing.totalLines.toLocaleString()} total lines
          </div>
        </div>

        <div className="py-4 px-0 lg:px-5">
          <div className="text-xs font-medium text-slate-500">Duplicates Removed</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {preprocessing.duplicateEntriesRemoved.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {preprocessing.uniquePatternsCount.toLocaleString()} unique patterns kept
          </div>
        </div>

        <div className="py-4 pr-4 lg:px-5">
          <div className="text-xs font-medium text-slate-500">Token Reduction</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
            {preprocessing.tokenReductionPercent}%
          </div>
          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {preprocessing.estimatedRawTokens.toLocaleString()} →{' '}
            {preprocessing.estimatedCondensedTokens.toLocaleString()} est. tokens
          </div>
        </div>

        <div className="py-4 lg:pl-5">
          <div className="text-xs font-medium text-slate-500">Observed Window</div>
          <div className="mt-1 text-sm font-medium text-slate-900 font-mono tabular-nums truncate">
            {preprocessing.timeRangeStart ?? 'No timestamps'}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums truncate">
            to {preprocessing.timeRangeEnd ?? '—'}
          </div>
        </div>
      </div>

      {/* Expandable condensed digest preview */}
      {showCondensed && (
        <div className="mt-5 border border-slate-200 rounded-md bg-slate-50 p-4">
          <div className="text-xs font-medium text-slate-600 mb-2">
            Exact condensed digest sent to Gemini ({preprocessing.estimatedCondensedTokens.toLocaleString()} est. tokens)
          </div>
          <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
            {preprocessing.condensedLogText}
          </pre>
        </div>
      )}

      {/* Top 5 recurring error patterns table */}
      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Top 5 Recurring Error Patterns
        </h3>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 w-28">Severity</th>
                <th className="py-2.5 px-3">Normalized Error Pattern</th>
                <th className="py-2.5 px-3 text-right w-24">Count</th>
                <th className="py-2.5 px-3 w-44">First Seen</th>
                <th className="py-2.5 px-3 w-44">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {preprocessing.topPatterns.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3 align-top">
                    <SeverityTag severity={item.severity} />
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className="font-mono text-slate-900 break-words">{item.pattern}</div>
                    <div className="mt-1 text-slate-500 font-mono truncate max-w-2xl">
                      Example: {item.sampleMessage}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {item.count.toLocaleString()}x
                  </td>
                  <td className="py-3 px-3 align-top font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {item.firstOccurrence}
                  </td>
                  <td className="py-3 px-3 align-top font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {item.lastOccurrence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
