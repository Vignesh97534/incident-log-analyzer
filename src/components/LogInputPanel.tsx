import { FileText, Play, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { SampleIncident } from '../types/incident';

interface LogInputPanelProps {
  logText: string;
  onLogTextChange: (value: string) => void;
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  samples: SampleIncident[];
  activeSampleId: string | null;
  onSelectSample: (sample: SampleIncident) => void;
  onClear: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  onValidationError: (message: string) => void;
}

const MAX_CLIENT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Workspace panel where on-call engineers can:
 * - Load one of 3 realistic sample incident logs
 * - Upload a .log or .txt file (validated before sending)
 * - Paste raw server logs directly into a monospace editor
 */
export function LogInputPanel({
  logText,
  onLogTextChange,
  selectedFile,
  onFileSelect,
  samples,
  activeSampleId,
  onSelectSample,
  onClear,
  onAnalyze,
  isAnalyzing,
  onValidationError,
}: LogInputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const lineCount = logText.trim() ? logText.split(/\r?\n/).length : 0;
  const byteSize = new TextEncoder().encode(logText).length;
  const formattedKb = (byteSize / 1024).toFixed(1);

  /**
   * Validates file extension and size in the browser, then reads plain text
   * into the textarea so the engineer can inspect it before clicking Analyze.
   */
  const handleFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.log') && !lowerName.endsWith('.txt')) {
      onValidationError('Unsupported file type. Please upload a .log or .txt file.');
      return;
    }

    if (file.size === 0) {
      onValidationError('The selected file is empty.');
      return;
    }

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      onValidationError('File exceeds the 2 MB maximum size limit.');
      return;
    }

    try {
      const content = await file.text();
      if (content.includes('\u0000')) {
        onValidationError('Binary content detected. Only plain-text UTF-8 logs are supported.');
        return;
      }
      onFileSelect(file);
      onLogTextChange(content);
    } catch {
      onValidationError('Could not read the selected file. Please check file permissions.');
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    // Reset input so the same file can be re-selected if needed
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  return (
    <section
      id="log-input"
      className="bg-white border border-slate-200 rounded-lg p-6"
      aria-labelledby="log-input-heading"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 id="log-input-heading" className="text-lg font-semibold text-slate-900">
            Server Log Input
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Paste production logs, upload a .log or .txt file, or load a sample incident to test the pipeline.
          </p>
        </div>

        {/* Sample incident quick-load buttons */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-md">
          {samples.map((sample) => {
            const isActive = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => onSelectSample(sample)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title={sample.description}
              >
                {sample.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* File upload dropzone bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-md border border-dashed transition-colors ${
          isDragging
            ? 'border-slate-900 bg-slate-50'
            : 'border-slate-300 bg-slate-50/60'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <FileText className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <div className="text-sm text-slate-700 truncate">
            {selectedFile ? (
              <span>
                Loaded file: <span className="font-medium text-slate-900">{selectedFile.name}</span>{' '}
                <span className="text-slate-500 font-mono tabular-nums">
                  ({(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              </span>
            ) : (
              <span>Drag and drop a .log or .txt file here, or browse from your machine (max 2 MB).</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".log,.txt,text/plain"
            onChange={handleFileInputChange}
            className="hidden"
            aria-label="Upload server log file"
          />
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload .log / .txt</span>
          </button>
        </div>
      </div>

      {/* Large monospace textarea for server logs */}
      <div className="mt-4">
        <label htmlFor="server-logs-textarea" className="sr-only">
          Server logs
        </label>
        <textarea
          id="server-logs-textarea"
          value={logText}
          onChange={(e) => {
            onFileSelect(null);
            onLogTextChange(e.target.value);
          }}
          disabled={isAnalyzing}
          rows={12}
          spellCheck={false}
          placeholder="2026-12-11T09:12:35.402Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30002ms..."
          className="w-full p-4 font-mono text-xs leading-relaxed text-slate-800 bg-slate-950/2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 resize-y disabled:opacity-60"
        />
      </div>

      {/* Footer metadata & primary action */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <span>{lineCount.toLocaleString()} lines</span>
          <span aria-hidden="true">·</span>
          <span>{formattedKb} KB / 2,048 KB max</span>
          <span aria-hidden="true">·</span>
          <span>Preprocessed on server before Gemini</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={isAnalyzing || !logText}
            onClick={onClear}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            disabled={isAnalyzing || !logText.trim()}
            onClick={onAnalyze}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAnalyzing ? 'Analyzing Incident...' : 'Analyze Incident'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
