import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { analyzeCondensedLogs, GeminiServiceError } from './server/geminiAnalyzer.ts';
import { preprocessLogs } from './server/logPreprocessor.ts';
import { SAMPLE_INCIDENTS } from './server/sampleLogs.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_LOG_BYTES = 2 * 1024 * 1024; // 2 MB upload / paste limit
const MAX_LOG_LINES = 20000;
const ALLOWED_EXTENSIONS = new Set(['.log', '.txt']);

/**
 * Configure Multer to keep uploaded files in memory only (never written to disk
 * and never executed as code), enforcing a 2 MB limit and .log / .txt extensions.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_LOG_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Invalid file type. Only .log and .txt files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

/**
 * Validates raw log text before preprocessing:
 * - Ensures it is a non-empty string
 * - Rejects binary content (null bytes)
 * - Enforces maximum byte size and line count
 */
function validateLogText(rawText: unknown): string {
  if (typeof rawText !== 'string') {
    throw new GeminiServiceError('Log input must be plain text.', 400);
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new GeminiServiceError(
      'Please paste server logs or upload a .log / .txt file before analyzing.',
      400
    );
  }

  if (Buffer.byteLength(trimmed, 'utf8') > MAX_LOG_BYTES) {
    throw new GeminiServiceError(
      'Log input exceeds the 2 MB limit. Please trim the log window and try again.',
      400
    );
  }

  // Reject binary payloads disguised as .log/.txt
  if (trimmed.includes('\u0000')) {
    throw new GeminiServiceError(
      'Binary content detected. Only plain-text UTF-8 server logs are supported.',
      400
    );
  }

  const lineCount = trimmed.split(/\r?\n/).length;
  if (lineCount > MAX_LOG_LINES) {
    throw new GeminiServiceError(
      `Log input has ${lineCount.toLocaleString()} lines, which exceeds the ${MAX_LOG_LINES.toLocaleString()} line limit.`,
      400
    );
  }

  return trimmed;
}

async function startServer() {
  const app = express();

  // Parse JSON payloads up to 2 MB (for pasted logs)
  app.use(express.json({ limit: '2mb' }));

  // Ensure every /api/* response defaults to application/json
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
  });

  // Simple health check route
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Return the 3 built-in sample incident logs for testing
  app.get('/api/samples', (_req: Request, res: Response) => {
    res.json({ samples: SAMPLE_INCIDENTS });
  });

  /**
   * Main analysis endpoint.
   * Supports both:
   * - JSON body: { logs: "..." }
   * - Multipart file upload: field name "logFile" (.log or .txt)
   */
  app.post(
    '/api/analyze',
    upload.single('logFile'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        let rawLogs: unknown;

        if (req.file) {
          // Decode uploaded .log/.txt buffer strictly as UTF-8 plain text (never executed)
          rawLogs = req.file.buffer.toString('utf8');
        } else {
          rawLogs = req.body?.logs;
        }

        const validatedLogs = validateLogText(rawLogs);

        // Step 1: Run deterministic backend preprocessing (dedup, grouping, top 5, condensation)
        const preprocessing = preprocessLogs(validatedLogs);

        // Step 2: Send ONLY the condensed digest to Gemini on the server
        const analysis = await analyzeCondensedLogs(preprocessing);

        res.json({
          preprocessing,
          analysis,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Catch-all JSON 404 for unknown /api/* routes so they never fall through to HTML
  app.use('/api', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // Mount Vite dev middleware in development, or serve static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  // Global Express JSON error-handling middleware (covers /api/* and body-parser errors)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) {
      return;
    }

    if (req.originalUrl.startsWith('/api')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        error: 'Malformed JSON request body. Please check your input and try again.',
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          error: 'Uploaded file is too large. Maximum allowed file size is 2 MB.',
        });
        return;
      }
      res.status(400).json({ error: `File upload error: ${err.message}` });
      return;
    }

    if (err instanceof GeminiServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }

    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    const status = message.includes('Invalid file type') ? 400 : 500;
    res.status(status).json({ error: message });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Incident Log Analyzer server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
