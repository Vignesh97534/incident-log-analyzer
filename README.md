# Incident Log Analyzer

A full-stack web application for on-call engineers that preprocesses noisy server logs on a Node.js backend, reduces token usage, and sends only condensed log digests to the Gemini API for structured root-cause analysis.

---

## Features

- **Log Input & File Upload**: Paste raw server logs directly or upload `.log` / `.txt` files (up to 2 MB) with drag-and-drop support.
- **Built-in Sample Incidents**: Test immediately with three realistic incident logs:
  1. **Database Connection Pool Exhaustion**
  2. **Slow Database Queries After Deployment**
  3. **Network Connectivity Interruption**
- **Backend Preprocessing Pipeline** (`server/logPreprocessor.ts`):
  - Merges multi-line stack traces with their parent log entry.
  - Normalizes dynamic values (UUIDs, IP addresses, request IDs, durations) to group similar errors.
  - Removes duplicate entries, counts occurrences, and records first and last seen timestamps.
  - Extracts the **top 5 recurring error patterns** and builds a compact **condensed log digest**.
- **Server-Side Gemini Analysis** (`server/geminiAnalyzer.ts`):
  - Sends **only** the condensed log digest to Gemini (`gemini-4-hydrogen`) using structured JSON output.
  - Returns an incident summary, chronological timeline, three ranked likely root causes with confidence levels, and copyable debugging steps.
- **Severity Indicators**: Color-coded and text-labeled status badges (`Critical` in red, `Warning` in orange, `Resolved` in green).

---

## Project Structure

```text
├── server.ts                      # Express server, input/file validation, API routes, Vite integration
├── server/
│   ├── logPreprocessor.ts         # Deterministic log deduplication, grouping, and token condensation
│   ├── geminiAnalyzer.ts          # Server-side @google/genai SDK client and structured JSON schema
│   └── sampleLogs.ts              # 3 realistic sample incidents for testing
├── src/
│   ├── types/incident.ts          # Shared TypeScript interfaces for backend and frontend
│   ├── App.tsx                    # Main dashboard layout and API orchestration
│   └── components/
│       ├── LogInputPanel.tsx      # Sample loader, .log/.txt uploader, and log textarea
│       ├── PreprocessingPanel.tsx # Token reduction stats, Top 5 patterns table, condensed payload viewer
│       ├── AnalysisDashboard.tsx  # Incident summary, 3 ranked root causes, timeline, debugging steps
│       └── SeverityTag.tsx        # Accessible red/orange/green severity indicator
├── .env.example                   # Environment variable template
├── .gitignore                     # Ignores .env*, node_modules, dist, *.log
└── package.json
```

---

## Security Safeguards

- **Server-only API key**: `GEMINI_API_KEY` is read exclusively from `process.env` on the Node.js server and is never sent to or bundled in the browser.
- **Input & File Validation**: Uploaded files are restricted to `.log` and `.txt` extensions, kept in memory (`multer.memoryStorage()`), limited to 2 MB / 20,000 lines, and checked to reject binary null bytes.
- **Safe Text Processing**: Uploaded log contents are treated strictly as plain UTF-8 text and are never executed as code.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   GEMINI_API_KEY="your_actual_gemini_api_key"
   PORT=3000
   ```
   *(In AI Studio, configure `GEMINI_API_KEY` in the **Settings > Secrets** panel instead of creating a `.env` file.)*

3. **Run in development mode** (starts Express backend + Vite frontend on port 3000):
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Production Build & Deployment

1. **Build the React frontend**:
   ```bash
   npm run build
   ```

2. **Start the production Node.js server**:
   ```bash
   NODE_ENV=production npm start
   ```
   The Express server serves the compiled `dist/` frontend and handles `/api/samples` and `/api/analyze` on `PORT` (default `3000`).
