import multer from 'multer';
import { parseUploadedDocument } from '../server/documentParser.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

export default function handler(req: unknown, res: unknown) {
  const r = req as { method?: string; file?: { buffer: Buffer; originalname: string } };
  const s = res as {
    status: (code: number) => typeof s;
    json: (data: unknown) => void;
    setHeader: (key: string, value: string) => void;
  };

  if (r.method !== 'POST') {
    s.setHeader('Allow', 'POST');
    s.status(405).json({ error: 'Method not allowed' });
    return;
  }

  return new Promise<void>((resolve) => {
    upload.single('file')(req as Parameters<ReturnType<typeof upload.single>>[0], res as Parameters<ReturnType<typeof upload.single>>[1], async (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'File upload failed.';
        s.status(400).json({
          error: msg.includes('File too large') ? 'File exceeds the 15 MB limit.' : msg,
        });
        resolve();
        return;
      }

      const file = r.file;
      if (!file) {
        s.status(400).json({ error: 'Please select a .docx, .pdf, .txt, or .md file.' });
        resolve();
        return;
      }

      try {
        const parsed = await parseUploadedDocument(file.buffer, file.originalname);
        s.status(200).json(parsed);
      } catch (parseErr) {
        s.status(400).json({
          error: parseErr instanceof Error ? parseErr.message : 'Could not read this document.',
        });
      }
      resolve();
    });
  });
}
