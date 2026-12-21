import { splitParagraphs, splitSentences, tokenizeWords } from './stylometry';

export interface DocumentChunk {
  index: number;
  text: string;
  wordCount: number;
  paragraphOffset: number;
  paragraphCount: number;
}

/**
 * Splits arbitrarily long documents (2,000–10,000+ words) into paragraph-aligned
 * chunks around ~420 words so server calls stay fast, reliable, and preserve
 * paragraph indices accurately.
 */
export function chunkDocument(rawText: string, targetWords = 420): DocumentChunk[] {
  const paragraphs = splitParagraphs(rawText);
  if (paragraphs.length === 0) return [];

  const chunks: DocumentChunk[] = [];
  let currentParas: string[] = [];
  let currentWords = 0;
  let globalParaOffset = 0;

  const flush = () => {
    if (currentParas.length === 0) return;
    chunks.push({
      index: chunks.length,
      text: currentParas.join('\n\n'),
      wordCount: currentWords,
      paragraphOffset: globalParaOffset,
      paragraphCount: currentParas.length,
    });
    globalParaOffset += currentParas.length;
    currentParas = [];
    currentWords = 0;
  };

  for (const para of paragraphs) {
    const wc = tokenizeWords(para).length;

    // If a single mega-paragraph exceeds max threshold, split safely by sentences
    if (wc > targetWords * 1.45) {
      flush();
      const sents = splitSentences(para);
      let sentBuf: string[] = [];
      let sentWords = 0;
      for (const s of sents) {
        const sw = tokenizeWords(s).length;
        if (sentWords + sw > targetWords && sentBuf.length > 0) {
          chunks.push({
            index: chunks.length,
            text: sentBuf.join(' '),
            wordCount: sentWords,
            paragraphOffset: globalParaOffset,
            paragraphCount: 1,
          });
          globalParaOffset += 1;
          sentBuf = [];
          sentWords = 0;
        }
        sentBuf.push(s);
        sentWords += sw;
      }
      if (sentBuf.length > 0) {
        chunks.push({
          index: chunks.length,
          text: sentBuf.join(' '),
          wordCount: sentWords,
          paragraphOffset: globalParaOffset,
          paragraphCount: 1,
        });
        globalParaOffset += 1;
      }
      continue;
    }

    if (currentWords > 0 && currentWords + wc > targetWords) {
      flush();
    }

    currentParas.push(para);
    currentWords += wc;
  }

  flush();
  return chunks;
}

export function estimateProcessingSeconds(wordCount: number): number {
  const chunks = Math.max(1, Math.ceil(wordCount / 420));
  return Math.max(4, chunks * 7);
}
