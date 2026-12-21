import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';

export interface ParsedDocumentResult {
  filename: string;
  extension: string;
  text: string;
  wordCount: number;
  paragraphCount: number;
  pageCount?: number;
}

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function countWords(text: string): number {
  const m = text.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)?/g);
  return m ? m.length : 0;
}

function countParagraphs(text: string): number {
  return text
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean).length;
}

/** Reflow PDF line wraps into clean paragraphs while preserving headings and blank lines */
function reflowPdfText(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const paragraphs: string[] = [];
  let buffer: string[] = [];

  const flush = () => {
    if (buffer.length > 0) {
      paragraphs.push(buffer.join(' ').replace(/\s{2,}/g, ' ').trim());
      buffer = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }

    // Remove hyphenated word breaks at line end when merging wrapped lines
    if (buffer.length > 0) {
      const prev = buffer[buffer.length - 1];
      if (/[a-zA-Z]-$/.test(prev) && /^[a-z]/.test(line)) {
        buffer[buffer.length - 1] = prev.slice(0, -1) + line;
        continue;
      }
    }

    const looksLikeHeading =
      line.length < 75 &&
      !/[.!?,;:]$/.test(line) &&
      (/^(?:\d+\.|Chapter|Section|Part|Abstract|Introduction|Conclusion|References|Summary)\b/i.test(line) ||
        line === line.toUpperCase());

    if (looksLikeHeading) {
      flush();
      paragraphs.push(line);
      continue;
    }

    buffer.push(line);
    if (/[.!?]["”’')\]]*$/.test(line) && line.length < 62) {
      flush();
    }
  }
  flush();

  return normalizeText(paragraphs.join('\n\n'));
}

export async function parseUploadedDocument(
  buffer: Buffer,
  originalName: string
): Promise<ParsedDocumentResult> {
  const safeName = originalName.replace(/[^\w.\- ()]/g, '_').trim() || 'document';
  const extMatch = safeName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';

  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    const text = normalizeText(result.value || '');
    if (!text) {
      throw new Error('This Word document appears to be empty or contains only images.');
    }
    return {
      filename: safeName,
      extension: ext,
      text,
      wordCount: countWords(text),
      paragraphCount: countParagraphs(text),
    };
  }

  if (ext === 'pdf') {
    const uint8 = new Uint8Array(buffer);
    const pdf = await getDocumentProxy(uint8);
    const { text: pages, totalPages } = await extractText(pdf, { mergePages: false });
    const joined = Array.isArray(pages) ? pages.join('\n\n') : String(pages || '');
    const text = reflowPdfText(joined);
    if (!text) {
      throw new Error(
        'No readable text was found in this PDF. Scanned image-only PDFs need OCR before uploading.'
      );
    }
    return {
      filename: safeName,
      extension: ext,
      text,
      wordCount: countWords(text),
      paragraphCount: countParagraphs(text),
      pageCount: totalPages,
    };
  }

  if (ext === 'txt' || ext === 'md' || ext === 'markdown' || ext === 'csv' || ext === '') {
    const text = normalizeText(buffer.toString('utf8'));
    if (!text) {
      throw new Error('This text file appears to be empty.');
    }
    return {
      filename: safeName,
      extension: ext || 'txt',
      text,
      wordCount: countWords(text),
      paragraphCount: countParagraphs(text),
    };
  }

  throw new Error(
    `Unsupported file type ".${ext}". Upload a .docx, .pdf, .txt, or .md document.`
  );
}
