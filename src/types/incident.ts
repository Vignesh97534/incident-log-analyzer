/**
 * Shared TypeScript types used by both the Node.js backend and React frontend.
 * Keeping these in one place ensures both sides agree on the exact API data shape.
 */

export type LogSeverity = 'critical' | 'warning' | 'resolved' | 'info';

export type IncidentSeverity = 'critical' | 'warning' | 'resolved';

export interface ErrorPatternGroup {
  id: string;
  /** Normalized error message with dynamic IDs/numbers replaced by placeholders */
  pattern: string;
  /** One real example line from the logs for human readability */
  sampleMessage: string;
  severity: LogSeverity;
  /** How many times this pattern appeared in the uploaded or pasted logs */
  count: number;
  /** Timestamp of the earliest occurrence (or "Line N" if no timestamp was found) */
  firstOccurrence: string;
  /** Timestamp of the latest occurrence */
  lastOccurrence: string;
}

export interface PreprocessSummary {
  totalLines: number;
  nonEmptyLines: number;
  duplicateEntriesRemoved: number;
  uniquePatternsCount: number;
  estimatedRawTokens: number;
  estimatedCondensedTokens: number;
  tokenReductionPercent: number;
  timeRangeStart: string | null;
  timeRangeEnd: string | null;
  /** Top 5 recurring error/warning patterns ranked by severity and frequency */
  topPatterns: ErrorPatternGroup[];
  /** Condensed text sent to Gemini instead of the raw noisy log file */
  condensedLogText: string;
}

export interface TimelineEvent {
  timestamp: string;
  event: string;
  severity: IncidentSeverity;
}

export interface RootCause {
  rank: number;
  title: string;
  explanation: string;
  confidence: 'High' | 'Medium' | 'Low';
  confidenceScore: number;
  evidence: string;
}

export interface DebuggingStep {
  stepNumber: number;
  action: string;
  commandOrCheck: string;
  expectedOutcome: string;
  priority: 'Immediate' | 'Follow-up' | 'Verification';
}

export interface IncidentAnalysisResult {
  incidentTitle: string;
  overallSeverity: IncidentSeverity;
  summary: string;
  timeline: TimelineEvent[];
  rootCauses: RootCause[];
  debuggingSteps: DebuggingStep[];
}

export interface AnalyzeResponse {
  preprocessing: PreprocessSummary;
  analysis: IncidentAnalysisResult;
}

export interface SampleIncident {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  logs: string;
}
