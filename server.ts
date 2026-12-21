import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { runDeepDetect, runHumanize, runRewriteSentence } from './server/gemini.ts';
import { parseUploadedDocument } from './server/documentParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Per-chunk safety limit (client splits 2,000–10,000+ word docs into ~450-word chunks automatically)
const MAX_CHUNK_CHARS = 24000;
const MAX_DETECT_CHARS = 32000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB
  },
});

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; message?: string };
  const msg = anyErr?.message || 'An unexpected error occurred while processing your request.';
  if (/API_KEY_INVALID|PERMISSION_DENIED|not configured/i.test(msg)) {
    return {
      status: 500,
      message: 'API key is missing or invalid. Please check your configuration in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(msg) || anyErr?.status === 429) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a few seconds and try again.',
    };
  }
  return {
    status: anyErr?.status && anyErr.status >= 400 && anyErr.status < 600 ? anyErr.status : 500,
    message: msg,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/parse-document', (req: Request, res: Response) => {
    upload.single('file')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        const msg =
          uploadErr instanceof Error ? uploadErr.message : 'File upload failed.';
        res.status(400).json({ error: msg.includes('File too large') ? 'File exceeds the 15 MB limit.' : msg });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a .docx, .pdf, .txt, or .md file.' });
        return;
      }

      try {
        const parsed = await parseUploadedDocument(file.buffer, file.originalname);
        res.json(parsed);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Could not read this document.',
        });
      }
    });
  });

  app.post('/api/humanize', async (req: Request, res: Response) => {
    try {
      const { text, depth, tone, readability, freezeTerms, voiceSample, targetFlaggedOnly, flaggedSentences } =
        req.body ?? {};

      if (typeof text !== 'string' || text.trim().length < 10) {
        res.status(400).json({ error: 'Please enter at least 10 characters of text to humanize.' });
        return;
      }
      if (text.length > MAX_CHUNK_CHARS) {
        res.status(400).json({
          error: `Section exceeds ${MAX_CHUNK_CHARS.toLocaleString()} characters.`,
        });
        return;
      }

      const validDepth = ['light', 'balanced', 'deep'].includes(depth) ? depth : 'balanced';
      const validTone = ['natural', 'academic', 'editorial', 'conversational', 'technical', 'executive'].includes(tone)
        ? tone
        : 'natural';
      const validReadability = ['plain', 'standard', 'advanced'].includes(readability) ? readability : 'standard';

      const result = await runHumanize({
        text,
        depth: validDepth,
        tone: validTone,
        readability: validReadability,
        freezeTerms: typeof freezeTerms === 'string' ? freezeTerms : '',
        voiceSample: typeof voiceSample === 'string' ? voiceSample : '',
        targetFlaggedOnly: Boolean(targetFlaggedOnly),
        flaggedSentences: Array.isArray(flaggedSentences)
          ? flaggedSentences.filter((s): s is string => typeof s === 'string').slice(0, 30)
          : undefined,
      });

      res.json(result);
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/detect', async (req: Request, res: Response) => {
    try {
      const { text } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 20) {
        res.status(400).json({ error: 'Please enter at least 20 characters for an accurate linguistic scan.' });
        return;
      }
      if (text.length > MAX_DETECT_CHARS) {
        res.status(400).json({
          error: `Please scan up to ${MAX_DETECT_CHARS.toLocaleString()} characters (~5,000 words) per deep scan.`,
        });
        return;
      }

      const result = await runDeepDetect({ text });
      res.json(result);
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/rewrite-sentence', async (req: Request, res: Response) => {
    try {
      const { sentence, surroundingContext, tone, depth, freezeTerms } = req.body ?? {};
      if (typeof sentence !== 'string' || sentence.trim().length < 3) {
        res.status(400).json({ error: 'A valid sentence is required.' });
        return;
      }

      const result = await runRewriteSentence({
        sentence,
        surroundingContext: typeof surroundingContext === 'string' ? surroundingContext : '',
        tone: typeof tone === 'string' ? tone : 'natural',
        depth: typeof depth === 'string' ? depth : 'balanced',
        freezeTerms: typeof freezeTerms === 'string' ? freezeTerms : '',
      });

      res.json(result);
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
