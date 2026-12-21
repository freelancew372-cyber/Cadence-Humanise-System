import { runDeepDetect } from '../server/gemini.ts';

const MAX_DETECT_CHARS = 32000;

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
    res.status(200).json(result);
  } catch (err) {
    const anyErr = err as { status?: number; message?: string };
    const msg = anyErr?.message || 'Scan failed.';
    const friendly = /API_KEY_INVALID|PERMISSION_DENIED|not configured/i.test(msg)
      ? 'GEMINI_API_KEY is missing or invalid in your Vercel Environment Variables.'
      : msg;
    res.status(anyErr?.status === 429 ? 429 : 500).json({ error: friendly });
  }
}
