import type {
  ErrorPatternGroup,
  LogSeverity,
  PreprocessSummary,
} from '../src/types/incident.ts';

interface ParsedLogEntry {
  lineNumber: number;
  timestamp: string | null;
  severity: LogSeverity;
  rawMessage: string;
  normalizedPattern: string;
}

/**
 * Estimates token count from character length.
 * Rule of thumb for English/log text: ~4 characters per token.
 */
function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Extracts a timestamp from the start or body of a log line if one exists.
 * Supports ISO-8601 (2026-12-11T10:15:32.123Z), bracketed timestamps, and syslog times.
 */
function extractTimestamp(line: string): { timestamp: string | null; rest: string } {
  // Match ISO-8601 timestamps like 2026-12-11T14:22:01.412Z or 2026-12-11 14:22:01.412
  const isoMatch = line.match(
    /^\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s*(.*)$/
  );
  if (isoMatch) {
    return { timestamp: isoMatch[1], rest: isoMatch[2] };
  }

  // Match syslog style timestamps like "Dec 11 14:22:01"
  const syslogMatch = line.match(
    /^([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+(.*)$/
  );
  if (syslogMatch) {
    return { timestamp: syslogMatch[1], rest: syslogMatch[2] };
  }

  // Match time-only prefixes like "[14:22:01.123]" or "14:22:01"
  const timeOnlyMatch = line.match(/^\[?(\d{2}:\d{2}:\d{2}(?:\.\d+)?)\]?\s*(.*)$/);
  if (timeOnlyMatch) {
    return { timestamp: timeOnlyMatch[1], rest: timeOnlyMatch[2] };
  }

  return { timestamp: null, rest: line };
}

/**
 * Classifies a log line into critical, warning, resolved, or info
 * using common production server log keywords.
 */
function detectSeverity(line: string): LogSeverity {
  const upper = line.toUpperCase();

  if (
    /\b(RESOLVED|RECOVERED|RESTORED|RECOVERY|CIRCUIT_CLOSED|CIRCUIT BREAKER CLOSED|HEALTHY AGAIN)\b/.test(
      upper
    )
  ) {
    return 'resolved';
  }

  if (
    /\b(FATAL|CRITICAL|CRIT|PANIC|ERROR|ERR|EXCEPTION|ECONNREFUSED|ECONNRESET|ETIMEDOUT|OUT OF MEMORY|OOM|503|502|500)\b/.test(
      upper
    )
  ) {
    return 'critical';
  }

  if (
    /\b(WARN|WARNING|SLOW|DEGRADED|RETRY|TIMEOUT|THROTTLE|HIGH LATENCY|BACKOFF|HALF_OPEN)\b/.test(
      upper
    )
  ) {
    return 'warning';
  }

  return 'info';
}

/**
 * Normalizes a log message so that repeated errors with different IDs, IPs,
 * durations, or request tokens collapse into a single canonical pattern.
 */
function normalizeLogMessage(message: string): string {
  return (
    message
      // Strip leading log level tokens like [ERROR] or ERROR: so grouping focuses on the message
      .replace(/^\[?(FATAL|CRITICAL|CRIT|ERROR|ERR|WARN|WARNING|INFO|DEBUG)\]?:?\s*/i, '')
      // Replace UUIDs (e.g., 550e8400-e29b-41d4-a716-446655440000)
      .replace(
        /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
        '<UUID>'
      )
      // Replace IPv4 addresses with optional port (e.g., 10.42.8.19:5432)
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '<IP>')
      // Replace request/trace/session/pod IDs (e.g., req-98412, trace_id=abc123def)
      .replace(/\b(req|trace|span|corr|tx|conn|pid|tid|worker)[_-]?[a-z0-9]{4,}\b/gi, '$1-<ID>')
      // Replace durations like 30012ms, 2.45s, 450us
      .replace(/\b\d+(?:\.\d+)?\s?(ms|s|us|ns)\b/gi, '<DURATION>')
      // Replace long hex strings (8+ chars)
      .replace(/\b0x[0-9a-f]+\b/gi, '<HEX>')
      // Replace standalone numbers (IDs, row counts, ports) while preserving HTTP codes like 503/500/404
      .replace(/\b(?!500\b|502\b|503\b|504\b|404\b|429\b|200\b)\d+\b/g, '<N>')
      // Collapse extra whitespace
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Splits raw log text into logical entries.
 * Indented lines or stack-trace frames ("  at ...", "Caused by:") are merged
 * onto the preceding entry so stack traces do not break pattern grouping.
 */
function parseRawLogLines(rawLogs: string): ParsedLogEntry[] {
  const lines = rawLogs.split(/\r?\n/);
  const entries: ParsedLogEntry[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const isContinuation =
      /^(at\s+|Caused by:|File\s+"|\.\.\.\s+\d+\s+more)/.test(trimmed) ||
      (/^\s{2,}/.test(rawLine) && !extractTimestamp(trimmed).timestamp);

    if (isContinuation && entries.length > 0) {
      // Append short continuation context (capped to keep patterns compact)
      const prev = entries[entries.length - 1];
      if (prev.rawMessage.length < 320) {
        prev.rawMessage = `${prev.rawMessage} | ${trimmed}`;
      }
      continue;
    }

    const { timestamp, rest } = extractTimestamp(trimmed);
    const severity = detectSeverity(trimmed);
    const body = rest || trimmed;
    const normalizedPattern = normalizeLogMessage(body);

    entries.push({
      lineNumber: i + 1,
      timestamp,
      severity,
      rawMessage: trimmed,
      normalizedPattern,
    });
  }

  return entries;
}

/**
 * Main preprocessing pipeline:
 * 1. Parses raw server logs into structured entries.
 * 2. Removes duplicate entries and groups similar errors using pattern normalization.
 * 3. Counts occurrences and records first + last seen timestamps.
 * 4. Identifies the top 5 recurring error patterns.
 * 5. Builds a compact condensed log digest to minimize Gemini input tokens.
 */
export function preprocessLogs(rawLogs: string): PreprocessSummary {
  const totalLines = rawLogs.split(/\r?\n/).length;
  const entries = parseRawLogLines(rawLogs);

  if (entries.length === 0) {
    throw new Error('The provided log input does not contain any readable log entries.');
  }

  // Group entries by (severity + normalizedPattern)
  const groupMap = new Map<
    string,
    {
      pattern: string;
      sampleMessage: string;
      severity: LogSeverity;
      count: number;
      firstOccurrence: string;
      lastOccurrence: string;
    }
  >();

  // Keep a small chronological list of key state transitions for accurate timelines
  const keyTransitions: ParsedLogEntry[] = [];
  const seenTransitionKeys = new Set<string>();

  let timeRangeStart: string | null = null;
  let timeRangeEnd: string | null = null;

  for (const entry of entries) {
    if (entry.timestamp) {
      if (!timeRangeStart) timeRangeStart = entry.timestamp;
      timeRangeEnd = entry.timestamp;
    }

    const occurrenceLabel = entry.timestamp ?? `Line ${entry.lineNumber}`;
    const groupKey = `${entry.severity}::${entry.normalizedPattern}`;

    const existing = groupMap.get(groupKey);
    if (existing) {
      existing.count += 1;
      existing.lastOccurrence = occurrenceLabel;
    } else {
      groupMap.set(groupKey, {
        pattern: entry.normalizedPattern,
        sampleMessage: entry.rawMessage.slice(0, 260),
        severity: entry.severity,
        count: 1,
        firstOccurrence: occurrenceLabel,
        lastOccurrence: occurrenceLabel,
      });

      // Record first appearance of each unique pattern in chronological order
      if (!seenTransitionKeys.has(groupKey) && keyTransitions.length < 25) {
        seenTransitionKeys.add(groupKey);
        keyTransitions.push(entry);
      }
    }

    // Always capture resolved/recovery lines in chronological transitions
    if (entry.severity === 'resolved' && keyTransitions.length < 30) {
      const resolvedKey = `resolved::${entry.lineNumber}`;
      if (!seenTransitionKeys.has(resolvedKey)) {
        seenTransitionKeys.add(resolvedKey);
        keyTransitions.push(entry);
      }
    }
  }

  // Rank groups: critical errors first, then warnings, then resolved/info, sorted by count desc
  const severityWeight: Record<LogSeverity, number> = {
    critical: 4,
    warning: 3,
    resolved: 2,
    info: 1,
  };

  const allGroups: ErrorPatternGroup[] = Array.from(groupMap.values())
    .sort((a, b) => {
      // Prioritize recurring problems (critical/warning) over single info lines
      const aProblem = a.severity === 'critical' || a.severity === 'warning' ? 1 : 0;
      const bProblem = b.severity === 'critical' || b.severity === 'warning' ? 1 : 0;
      if (aProblem !== bProblem) return bProblem - aProblem;

      if (b.count !== a.count) return b.count - a.count;
      return severityWeight[b.severity] - severityWeight[a.severity];
    })
    .map((group, index) => ({
      id: `pattern-${index + 1}`,
      ...group,
    }));

  // Identify top 5 recurring error/warning patterns (fallback to all patterns if fewer than 5)
  const errorAndWarningPatterns = allGroups.filter(
    (g) => g.severity === 'critical' || g.severity === 'warning'
  );
  const topPatterns = (
    errorAndWarningPatterns.length > 0 ? errorAndWarningPatterns : allGroups
  ).slice(0, 5);

  const uniquePatternsCount = allGroups.length;
  const duplicateEntriesRemoved = Math.max(0, entries.length - uniquePatternsCount);

  // Build the condensed log text that will be sent to Gemini
  const condensedSections: string[] = [
    `INCIDENT LOG DIGEST | Lines: ${entries.length} | Unique Patterns: ${uniquePatternsCount} | Duplicates Removed: ${duplicateEntriesRemoved} | Window: ${timeRangeStart ?? 'Unknown'} -> ${timeRangeEnd ?? 'Unknown'}`,
    '',
    'TOP 5 RECURRING ERROR PATTERNS:',
    ...topPatterns.map(
      (p, idx) =>
        `${idx + 1}. [${p.severity.toUpperCase()}] x${p.count} (${p.firstOccurrence} .. ${p.lastOccurrence}): ${p.pattern}`
    ),
    '',
    'OTHER GROUPED PATTERNS:',
    ...allGroups
      .filter((g) => !topPatterns.some((tp) => tp.id === g.id))
      .slice(0, 8)
      .map(
        (p) =>
          `- [${p.severity.toUpperCase()}] x${p.count} (${p.firstOccurrence} .. ${p.lastOccurrence}): ${p.pattern}`
      ),
    '',
    'KEY TIMELINE TRANSITIONS:',
    ...keyTransitions
      .slice(0, 15)
      .map(
        (t) =>
          `[${t.timestamp ?? `Line ${t.lineNumber}`}] [${t.severity.toUpperCase()}] ${t.normalizedPattern}`
      ),
  ];

  const condensedLogText = condensedSections.join('\n');

  const estimatedRawTokens = estimateTokens(rawLogs);
  const estimatedCondensedTokens = estimateTokens(condensedLogText);
  const tokenReductionPercent =
    estimatedRawTokens > 0
      ? Math.max(
          0,
          Math.round(((estimatedRawTokens - estimatedCondensedTokens) / estimatedRawTokens) * 100)
        )
      : 0;

  return {
    totalLines,
    nonEmptyLines: entries.length,
    duplicateEntriesRemoved,
    uniquePatternsCount,
    estimatedRawTokens,
    estimatedCondensedTokens,
    tokenReductionPercent,
    timeRangeStart,
    timeRangeEnd,
    topPatterns,
    condensedLogText,
  };
}
