import { runHumanize } from '../server/gemini.ts';

const MAX_CHUNK_CHARS = 24000;

interface ApiReq {
  method?: string;
  body?: Record<string, unknown>;
}

interface ApiRes {
  status: (code: number) => ApiRes;
  json: (data: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

export default async function handler(req: ApiReq, res: ApiRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = req.body ?? {};
    const { text, depth, tone, readability, freezeTerms, voiceSample, targetFlaggedOnly, flaggedSentences } = body;

    if (typeof text !== 'string' || text.trim().length < 10) {
      res.status(400).json({ error: 'Please enter at least 10 characters of text to humanize.' });
      return;
    }
    if (text.length > MAX_CHUNK_CHARS) {
      res.status(400).json({ error: `Section exceeds ${MAX_CHUNK_CHARS.toLocaleString()} characters.` });
      return;
    }

    const validDepth = depth === 'light' || depth === 'balanced' || depth === 'deep' ? depth : 'balanced';
    const validTone =
      tone === 'natural' ||
      tone === 'academic' ||
      tone === 'editorial' ||
      tone === 'conversational' ||
      tone === 'technical' ||
      tone === 'executive'
        ? tone
        : 'natural';
    const validReadability =
      readability === 'plain' || readability === 'standard' || readability === 'advanced' ? readability : 'standard';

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

    res.status(200).json(result);
  } catch (err) {
    const anyErr = err as { status?: number; message?: string };
    const msg = anyErr?.message || 'Could not rewrite this section.';
    const friendly = /API_KEY_INVALID|PERMISSION_DENIED|not configured/i.test(msg)
      ? 'GEMINI_API_KEY is missing or invalid in your Vercel Environment Variables.'
      : /RESOURCE_EXHAUSTED|quota|429/i.test(msg)
        ? 'Rate limit reached. Please wait a few seconds and try again.'
        : msg;
    res.status(anyErr?.status === 429 ? 429 : 500).json({ error: friendly });
  }
}
