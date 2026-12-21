import { runRewriteSentence } from '../server/gemini.ts';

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

    res.status(200).json(result);
  } catch (err) {
    const anyErr = err as { status?: number; message?: string };
    res.status(anyErr?.status === 429 ? 429 : 500).json({
      error: anyErr?.message || 'Could not regenerate sentence options.',
    });
  }
}
