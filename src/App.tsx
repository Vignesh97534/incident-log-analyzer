import { AlertOctagon, Loader2, Terminal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { LogInputPanel } from './components/LogInputPanel';
import { PreprocessingPanel } from './components/PreprocessingPanel';
import type { AnalyzeResponse, SampleIncident } from './types/incident';

/**
 * Safely parses an API response as JSON.
 * Reads text first and verifies the Content-Type header so HTML error pages
 * (e.g. <!doctype html>) never trigger an uncaught JSON.parse SyntaxError.
 */
async function parseJsonResponse<T>(response: Response): Promise<T> {
  const rawText = await response.text();
  const contentType = response.headers.get('content-type') || '';

  if (!contentType.toLowerCase().includes('application/json')) {
    const snippet = rawText.replace(/\s+/g, ' ').trim().slice(0, 120);
    throw new Error(
      `Server returned a non-JSON response (HTTP ${response.status})${
        snippet ? `: ${snippet}` : '.'
      }`
    );
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    const snippet = rawText.replace(/\s+/g, ' ').trim().slice(0, 120);
    throw new Error(
      `Invalid JSON received from server (HTTP ${response.status})${
        snippet ? `: ${snippet}` : '.'
      }`
    );
  }
}

export default function App() {
  const [samples, setSamples] = useState<SampleIncident[]>([]);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [logText, setLogText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);

  // Load the 3 realistic sample incidents from the backend on initial mount
  useEffect(() => {
    let active = true;
    fetch('/api/samples')
      .then(async (res) => {
        const data = await parseJsonResponse<{ samples?: SampleIncident[]; error?: string }>(res);
        if (!res.ok) {
          throw new Error(data.error || `Unable to load sample incidents (HTTP ${res.status}).`);
        }
        return data;
      })
      .then((data) => {
        if (active && Array.isArray(data.samples)) {
          setSamples(data.samples);
        }
      })
      .catch(() => {
        // Non-blocking: user can still paste or upload logs even if sample fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSample = (sample: SampleIncident) => {
    setErrorMessage(null);
    setResult(null);
    setSelectedFile(null);
    setActiveSampleId(sample.id);
    setLogText(sample.logs);
  };

  const handleFileSelect = (file: File | null) => {
    if (file) {
      setErrorMessage(null);
      setResult(null);
      setActiveSampleId(null);
    }
    setSelectedFile(file);
  };

  const handleClear = () => {
    setLogText('');
    setSelectedFile(null);
    setActiveSampleId(null);
    setErrorMessage(null);
    setResult(null);
  };

  /**
   * Sends raw logs (either as an uploaded .log/.txt file or JSON text)
   * to the Node.js backend for preprocessing and Gemini root-cause analysis.
   */
  const handleAnalyze = async () => {
    if (!logText.trim()) {
      setErrorMessage('Please paste server logs, upload a .log/.txt file, or choose a sample incident.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setResult(null);
    setLoadingStage('Deduplicating entries and grouping recurring error patterns...');

    const stageTimer = setTimeout(() => {
      setLoadingStage('Analyzing condensed log digest with Gemini...');
    }, 650);

    try {
      let response: Response;

      if (selectedFile) {
        const formData = new FormData();
        formData.append('logFile', selectedFile);
        response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
        });
      } else {
        response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logs: logText }),
        });
      }

      const payload = await parseJsonResponse<AnalyzeResponse & { error?: string }>(response);

      if (!response.ok) {
        throw new Error(payload.error || `Analysis failed with HTTP ${response.status}.`);
      }

      setResult(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred during analysis.';
      setErrorMessage(msg);
    } finally {
      clearTimeout(stageTimer);
      setIsAnalyzing(false);
      setLoadingStage('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#log-input"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Incident Log Analyzer
          </a>

          <nav
            aria-label="Dashboard sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#log-input"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Log Input
            </a>
            <a
              href="#preprocessing"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Preprocessing
            </a>
            <a
              href="#root-causes"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Root Causes
            </a>
            <a
              href="#debug-playbook"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Debug Steps
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              disabled={isAnalyzing || !logText.trim()}
              onClick={handleAnalyze}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              {isAnalyzing ? 'Analyzing...' : 'Analyze Incident'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
        {/* Page Heading */}
        <div className="max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            On-Call Incident Triage &amp; Root-Cause Analysis
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Condense noisy server logs on the backend to cut token overhead, then generate a structured timeline, ranked root causes, and debugging steps.
          </p>
        </div>

        {/* Dismissible Error Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 bg-red-50 border border-red-200 rounded-lg p-4 text-red-800"
          >
            <div className="flex items-start gap-3">
              <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold">Analysis Error</div>
                <p className="text-sm mt-0.5 text-red-700">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="p-1 text-red-600 hover:text-red-900 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Log Input Workspace */}
        <LogInputPanel
          logText={logText}
          onLogTextChange={(value) => {
            setLogText(value);
            if (activeSampleId) {
              const activeSample = samples.find((s) => s.id === activeSampleId);
              if (activeSample && activeSample.logs !== value) {
                setActiveSampleId(null);
              }
            }
          }}
          selectedFile={selectedFile}
          onFileSelect={handleFileSelect}
          samples={samples}
          activeSampleId={activeSampleId}
          onSelectSample={handleSelectSample}
          onClear={handleClear}
          onAnalyze={handleAnalyze}
          isAnalyzing={isAnalyzing}
          onValidationError={(msg) => setErrorMessage(msg)}
        />

        {/* Loading State */}
        {isAnalyzing && (
          <section
            aria-live="polite"
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            <div className="flex items-center gap-3 text-slate-900">
              <Loader2 className="w-5 h-5 animate-spin text-slate-700 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold">Running Incident Analysis</div>
                <div className="text-xs text-slate-600">{loadingStage}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((slot) => (
                <div key={slot} className="h-16 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
            <div className="h-44 bg-slate-100 rounded animate-pulse" />
          </section>
        )}

        {/* Empty State (before first analysis) */}
        {!isAnalyzing && !result && (
          <section className="bg-white border border-slate-200 rounded-lg p-8 text-center">
            <div className="mx-auto w-10 h-10 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
              <Terminal className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Ready to Analyze Server Logs
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-lg mx-auto">
              Select one of the three realistic sample incidents above or upload your own .log / .txt file, then click Analyze Incident to view deduplication stats and AI root-cause findings.
            </p>
            {samples.length > 0 && !logText && (
              <button
                type="button"
                onClick={() => handleSelectSample(samples[0])}
                className="mt-4 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors cursor-pointer"
              >
                Load Sample: {samples[0].shortLabel}
              </button>
            )}
          </section>
        )}

        {/* Populated Analysis Results */}
        {!isAnalyzing && result && (
          <>
            <PreprocessingPanel preprocessing={result.preprocessing} />
            <AnalysisDashboard analysis={result.analysis} />
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Incident Log Analyzer</span>
          <span>Log preprocessing &amp; Gemini API calls execute exclusively on the server</span>
        </div>
      </footer>
    </div>
  );
}
