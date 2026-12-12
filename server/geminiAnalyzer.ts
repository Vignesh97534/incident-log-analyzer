import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  IncidentAnalysisResult,
  PreprocessSummary,
} from '../src/types/incident.ts';

/**
 * Custom error class so API routes can pass clean HTTP status codes
 * and user-friendly messages back to the React dashboard.
 */
export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

/**
 * Creates a server-side Gemini client using the environment variable GEMINI_API_KEY.
 * The API key is never exposed to the browser.
 */
function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Please add a valid key in Settings -> Secrets (or your local .env file).',
      500
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sends ONLY the condensed log digest (never the raw log dump) to Gemini
 * and asks for a structured JSON root-cause report.
 */
export async function analyzeCondensedLogs(
  preprocessing: PreprocessSummary
): Promise<IncidentAnalysisResult> {
  const ai = createGeminiClient();

  const systemInstruction = [
    'You are a Principal Site Reliability Engineer (SRE) assisting an on-call engineer during a production incident.',
    'Analyze the preprocessed, condensed server log digest carefully.',
    'Return accurate, concise, evidence-based JSON strictly matching the schema.',
    'Rules:',
    '1. Base every finding directly on the provided condensed log digest.',
    '2. Provide exactly 3 ranked root causes (rank 1 = most likely, rank 2 = second most likely, rank 3 = third most likely).',
    '3. Assign realistic confidence labels ("High", "Medium", "Low") and numeric confidenceScore (0-100).',
    '4. Classify each timeline event severity strictly as "critical", "warning", or "resolved".',
    '5. Provide practical, copy-pasteable debugging commands or SQL/network checks in debuggingSteps.',
  ].join('\n');

  const prompt = [
    'Analyze the following condensed server log digest and produce the structured incident report:',
    '',
    preprocessing.condensedLogText,
  ].join('\n');

  const maxAttempts = 3;
  let lastError: unknown;

  try {
    let response;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
          type: Type.OBJECT,
          properties: {
            incidentTitle: {
              type: Type.STRING,
              description: 'Short, descriptive title summarizing the incident.',
            },
            overallSeverity: {
              type: Type.STRING,
              enum: ['critical', 'warning', 'resolved'],
              description:
                'Use "resolved" if logs end in full recovery, "critical" if active errors/outage occurred without full recovery, or "warning" for degraded/intermittent issues.',
            },
            summary: {
              type: Type.STRING,
              description:
                'Clear 2-3 sentence executive incident summary for the on-call engineer.',
            },
            timeline: {
              type: Type.ARRAY,
              description: 'Chronological key events extracted from the condensed logs.',
              items: {
                type: Type.OBJECT,
                properties: {
                  timestamp: {
                    type: Type.STRING,
                    description: 'Timestamp or line marker of the event.',
                  },
                  event: {
                    type: Type.STRING,
                    description: 'Concise description of what happened at this moment.',
                  },
                  severity: {
                    type: Type.STRING,
                    enum: ['critical', 'warning', 'resolved'],
                  },
                },
                required: ['timestamp', 'event', 'severity'],
              },
            },
            rootCauses: {
              type: Type.ARRAY,
              description: 'Exactly 3 ranked likely root causes from rank 1 to 3.',
              items: {
                type: Type.OBJECT,
                properties: {
                  rank: {
                    type: Type.INTEGER,
                    description: '1, 2, or 3.',
                  },
                  title: {
                    type: Type.STRING,
                    description: 'Concise name of the suspected root cause.',
                  },
                  explanation: {
                    type: Type.STRING,
                    description: 'Plain-language explanation of why this caused the symptoms.',
                  },
                  confidence: {
                    type: Type.STRING,
                    enum: ['High', 'Medium', 'Low'],
                  },
                  confidenceScore: {
                    type: Type.INTEGER,
                    description: 'Confidence percentage from 1 to 100.',
                  },
                  evidence: {
                    type: Type.STRING,
                    description: 'Specific log pattern or count supporting this cause.',
                  },
                },
                required: [
                  'rank',
                  'title',
                  'explanation',
                  'confidence',
                  'confidenceScore',
                  'evidence',
                ],
              },
            },
            debuggingSteps: {
              type: Type.ARRAY,
              description: 'Ordered, actionable debugging and mitigation steps.',
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: {
                    type: Type.INTEGER,
                  },
                  action: {
                    type: Type.STRING,
                    description: 'What the engineer should check or do.',
                  },
                  commandOrCheck: {
                    type: Type.STRING,
                    description: 'Concrete CLI command, SQL query, or config check.',
                  },
                  expectedOutcome: {
                    type: Type.STRING,
                    description: 'What healthy or confirming output looks like.',
                  },
                  priority: {
                    type: Type.STRING,
                    enum: ['Immediate', 'Follow-up', 'Verification'],
                  },
                },
                required: [
                  'stepNumber',
                  'action',
                  'commandOrCheck',
                  'expectedOutcome',
                  'priority',
                ],
              },
            },
          },
          required: [
            'incidentTitle',
            'overallSeverity',
            'summary',
            'timeline',
            'rootCauses',
            'debuggingSteps',
          ],
        },
      },
        });
        break;
      } catch (attemptErr: unknown) {
        lastError = attemptErr;
        if (attempt < maxAttempts && isTransientGeminiError(attemptErr)) {
          await sleep(800 * attempt);
          continue;
        }
        throw attemptErr;
      }
    }

    if (!response) {
      throw lastError ?? new GeminiServiceError('Gemini did not return a response.', 502);
    }

    const rawJson = response.text?.trim();
    if (!rawJson) {
      throw new GeminiServiceError('Gemini returned an empty analysis response.', 502);
    }

    const parsed = JSON.parse(rawJson) as IncidentAnalysisResult;

    // Normalize root causes to guarantee rank ordering 1..3
    parsed.rootCauses = (parsed.rootCauses ?? [])
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3);

    return parsed;
  } catch (err: unknown) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }

    const message = err instanceof Error ? err.message : String(err);

    if (message.includes('API_KEY_INVALID') || message.includes('400')) {
      throw new GeminiServiceError(
        'The configured GEMINI_API_KEY appears invalid. Please verify it in Settings -> Secrets.',
        401
      );
    }

    if (message.includes('PERMISSION_DENIED') || message.includes('403')) {
      throw new GeminiServiceError(
        'Gemini API permission denied. Please check your GEMINI_API_KEY permissions in Settings -> Secrets.',
        403
      );
    }

    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      throw new GeminiServiceError(
        'Gemini API rate limit reached. Please wait a moment and try again.',
        429
      );
    }

    if (message.includes('503') || message.includes('UNAVAILABLE')) {
      throw new GeminiServiceError(
        'Gemini service is temporarily busy. Please try again in a few seconds.',
        503
      );
    }

    throw new GeminiServiceError(
      `Failed to analyze incident logs with Gemini: ${message}`,
      502
    );
  }
}
