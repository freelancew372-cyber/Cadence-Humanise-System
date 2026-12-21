import {
  ClichéHit,
  DetectorProfileScore,
  DiffToken,
  SentenceMetric,
  StylometryReport,
} from '../types';

interface ClichePattern {
  phrase: string;
  regex: RegExp;
  category: ClichéHit['category'];
  suggestion: string;
}

const CLICHE_LEXICON: ClichePattern[] = [
  { phrase: 'delve into', regex: /\bdelv(?:e|es|ed|ing) into\b/gi, category: 'overused-verb', suggestion: 'examine, dig into, or unpack' },
  { phrase: 'tapestry', regex: /\btapestry\b/gi, category: 'abstract-filler', suggestion: 'mix, web, or concrete detail' },
  { phrase: 'it is important to note', regex: /\bit is (?:important|worth|crucial|essential) to note(?: that)?\b/gi, category: 'hedging-cluster', suggestion: 'state the point directly' },
  { phrase: 'it is worth noting', regex: /\bit is worth noting(?: that)?\b/gi, category: 'hedging-cluster', suggestion: 'cut the throat-clearing opener' },
  { phrase: 'in today’s fast-paced', regex: /\bin today['’]s fast[- ]paced(?: world| society| landscape| era)?\b/gi, category: 'formulaic-opener', suggestion: 'open with a concrete time or fact' },
  { phrase: 'ever-evolving', regex: /\bever[- ]evolving\b/gi, category: 'abstract-filler', suggestion: 'name what is actually changing' },
  { phrase: 'plays a crucial role', regex: /\bplay(?:s|ed|ing)? a (?:crucial|vital|pivotal|key|critical) role\b/gi, category: 'abstract-filler', suggestion: 'use an active verb for the effect' },
  { phrase: 'a testament to', regex: /\ba testament to\b/gi, category: 'abstract-filler', suggestion: 'show the evidence directly' },
  { phrase: 'underscore the importance', regex: /\bunderscor(?:e|es|ed|ing) the importance\b/gi, category: 'overused-verb', suggestion: 'explain why it matters in plain words' },
  { phrase: 'furthermore', regex: /\bfurthermore\b/gi, category: 'rigid-transition', suggestion: 'cut or use a natural link like "also" or "beyond that"' },
  { phrase: 'moreover', regex: /\bmoreover\b/gi, category: 'rigid-transition', suggestion: 'cut or connect ideas through meaning' },
  { phrase: 'consequently', regex: /\bconsequently\b/gi, category: 'rigid-transition', suggestion: 'use "so" or "as a result"' },
  { phrase: 'nevertheless', regex: /\bnevertheless\b/gi, category: 'rigid-transition', suggestion: 'use "still" or "even so"' },
  { phrase: 'nonetheless', regex: /\bnonetheless\b/gi, category: 'rigid-transition', suggestion: 'use "still" or restructure the contrast' },
  { phrase: 'additionally', regex: /\badditionally\b/gi, category: 'rigid-transition', suggestion: 'fold into the sentence or drop it' },
  { phrase: 'in conclusion', regex: /\bin conclusion\b/gi, category: 'formulaic-opener', suggestion: 'close on the sharpest takeaway without announcing it' },
  { phrase: 'to summarize', regex: /\bto summarize\b/gi, category: 'formulaic-opener', suggestion: 'land the point directly' },
  { phrase: 'in summary', regex: /\bin summary\b/gi, category: 'formulaic-opener', suggestion: 'end with your conclusion rather than labeling it' },
  { phrase: 'multifaceted', regex: /\bmultifaceted\b/gi, category: 'abstract-filler', suggestion: 'list the specific sides or dimensions' },
  { phrase: 'nuanced', regex: /\bnuanced\b/gi, category: 'abstract-filler', suggestion: 'show the subtlety instead of labeling it' },
  { phrase: 'landscape', regex: /\b(?:digital |evolving |modern |complex |competitive )?landscape\b/gi, category: 'abstract-filler', suggestion: 'name the market, field, or industry' },
  { phrase: 'unlock the potential', regex: /\bunlock(?:ing|s|ed)? the (?:full )?potential\b/gi, category: 'overused-verb', suggestion: 'describe the specific outcome' },
  { phrase: 'seamlessly', regex: /\bseamlessly\b/gi, category: 'abstract-filler', suggestion: 'show how smoothly the steps connect' },
  { phrase: 'robust', regex: /\brobust\b/gi, category: 'abstract-filler', suggestion: 'specify what makes it reliable or strong' },
  { phrase: 'comprehensive', regex: /\bcomprehensive\b/gi, category: 'abstract-filler', suggestion: 'say what it actually covers' },
  { phrase: 'foster', regex: /\bfoster(?:s|ed|ing)?\b/gi, category: 'overused-verb', suggestion: 'use "build", "encourage", or "support"' },
  { phrase: 'harness', regex: /\bharness(?:es|ed|ing)?\b/gi, category: 'overused-verb', suggestion: 'use "use", "apply", or "draw on"' },
  { phrase: 'leverage', regex: /\bleverag(?:e|es|ed|ing)\b/gi, category: 'overused-verb', suggestion: 'use "use" or "rely on"' },
  { phrase: 'paramount', regex: /\bparamount\b/gi, category: 'abstract-filler', suggestion: 'use "essential", "central", or "primary"' },
  { phrase: 'pivotal', regex: /\bpivotal\b/gi, category: 'abstract-filler', suggestion: 'explain the turning point concretely' },
  { phrase: 'intricate', regex: /\bintricate\b/gi, category: 'abstract-filler', suggestion: 'describe the moving parts' },
  { phrase: 'realm', regex: /\brealm\b/gi, category: 'abstract-filler', suggestion: 'use "area", "field", or "space"' },
  { phrase: 'beacon', regex: /\bbeacon of\b/gi, category: 'abstract-filler', suggestion: 'replace the metaphor with concrete detail' },
  { phrase: 'embark on', regex: /\bembark(?:s|ed|ing)? on\b/gi, category: 'overused-verb', suggestion: 'use "start" or "begin"' },
  { phrase: 'navigate the', regex: /\bnavigat(?:e|es|ed|ing) the (?:complexities|challenges|landscape|world)\b/gi, category: 'overused-verb', suggestion: 'use "handle", "work through", or "deal with"' },
  { phrase: 'not only … but also', regex: /\bnot only\b[\s\S]{1,80}\bbut also\b/gi, category: 'rigid-transition', suggestion: 'break into two natural clauses or trim' },
  { phrase: 'shed light on', regex: /\bshed(?:s|ding)? light on\b/gi, category: 'overused-verb', suggestion: 'use "explain", "clarify", or "reveal"' },
  { phrase: 'at the forefront', regex: /\bat the forefront of\b/gi, category: 'abstract-filler', suggestion: 'use "leading" or show who moved first' },
  { phrase: 'game-changer', regex: /\bgame[- ]changer\b/gi, category: 'abstract-filler', suggestion: 'state what measurably changed' },
  { phrase: 'cutting-edge', regex: /\bcutting[- ]edge\b/gi, category: 'abstract-filler', suggestion: 'cite the specific method or technology' },
  { phrase: 'synergy', regex: /\bsynerg(?:y|ies|istic)\b/gi, category: 'abstract-filler', suggestion: 'describe how the parts reinforce each other' },
  { phrase: 'holistic', regex: /\bholistic(?:ally)?\b/gi, category: 'abstract-filler', suggestion: 'say "broad" or list what is included' },
  { phrase: 'plethora of', regex: /\bplethora of\b/gi, category: 'abstract-filler', suggestion: 'use "many", "dozens of", or a number' },
  { phrase: 'myriad of', regex: /\bmyriad(?: of)?\b/gi, category: 'abstract-filler', suggestion: 'use "many" or specify examples' },
  { phrase: 'by leveraging', regex: /\bby leveraging\b/gi, category: 'formulaic-opener', suggestion: 'use "by using" or "through"' },
  { phrase: 'in order to', regex: /\bin order to\b/gi, category: 'hedging-cluster', suggestion: 'trim to "to"' },
  { phrase: 'due to the fact that', regex: /\bdue to the fact that\b/gi, category: 'hedging-cluster', suggestion: 'trim to "because"' },
  { phrase: 'serves as a', regex: /\bserves as a\b/gi, category: 'overused-verb', suggestion: 'use "is" or a sharper verb' },
  { phrase: 'ultimately,', regex: /\bultimately,/gi, category: 'rigid-transition', suggestion: 'cut or move directly to the point' },
  { phrase: 'crucially,', regex: /\bcrucially,/gi, category: 'rigid-transition', suggestion: 'drop the adverb and let the fact carry weight' },
  { phrase: 'significantly,', regex: /\bsignificantly,/gi, category: 'rigid-transition', suggestion: 'quantify the change instead' },
  { phrase: 'notably,', regex: /\bnotably,/gi, category: 'rigid-transition', suggestion: 'let the sentence stand without the signpost' },
  { phrase: 'importantly,', regex: /\bimportantly,/gi, category: 'rigid-transition', suggestion: 'cut the filler adverb' },
  { phrase: 'transformative', regex: /\btransformative\b/gi, category: 'abstract-filler', suggestion: 'explain what transformed and how' },
  { phrase: 'empower', regex: /\bempower(?:s|ed|ing)?\b/gi, category: 'overused-verb', suggestion: 'use "help", "allow", or "give X the ability to"' },
  { phrase: 'aligns with', regex: /\balign(?:s|ed|ing)? with\b/gi, category: 'overused-verb', suggestion: 'use "matches", "fits", or "backs up"' },
  { phrase: 'bridge the gap', regex: /\bbridg(?:e|es|ed|ing) the gap\b/gi, category: 'abstract-filler', suggestion: 'name the disconnect and how it closes' },
  { phrase: 'paradigm shift', regex: /\bparadigm shift\b/gi, category: 'abstract-filler', suggestion: 'state what assumption changed' },
  { phrase: 'deep dive', regex: /\bdeep dive\b/gi, category: 'abstract-filler', suggestion: 'use "close look" or "analysis"' },
  { phrase: 'on the other hand', regex: /\bon the other hand\b/gi, category: 'rigid-transition', suggestion: 'use "yet", "still", or a clean pivot' },
  { phrase: 'that being said', regex: /\bthat being said\b/gi, category: 'rigid-transition', suggestion: 'use "even so" or start the contrast directly' },
  { phrase: 'in an era of', regex: /\bin an era (?:of|where)\b/gi, category: 'formulaic-opener', suggestion: 'anchor in a specific year, trend, or event' },
  { phrase: 'a wide range of', regex: /\ba wide range of\b/gi, category: 'abstract-filler', suggestion: 'name two or three examples instead' },
];

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'e.g', 'i.e',
  'al', 'fig', 'no', 'vol', 'pp', 'ed', 'inc', 'ltd', 'co', 'u.s', 'u.k',
]);

const PASSIVE_REGEX = /\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w+(?:ed|en)|built|bought|chosen|done|drawn|driven|found|given|held|kept|known|left|made|met|paid|put|read|run|said|seen|sent|set|shown|sold|spent|spoken|taken|taught|told|thought|understood|written)\b/gi;
const CONTRACTION_REGEX = /\b(?:don't|doesn't|didn't|won't|wouldn't|can't|couldn't|shouldn't|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't|it's|that's|there's|here's|what's|who's|we're|they're|you're|i'm|i've|we've|they've|you've|i'll|we'll|you'll|they'll|i'd|we'd|you'd|they'd|let's|ain't)\b/gi;

const FORMULAIC_OPENERS = /^(?:in conclusion|furthermore|moreover|additionally|consequently|nevertheless|nonetheless|importantly|notably|ultimately|crucially|significantly|interestingly|overall|in summary|to summarize|as a result|on the other hand|it is (?:important|worth|crucial|essential) to note|in today['’]s|while it is true|by leveraging|in order to)\b/i;

export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = splitParagraphs(cleaned);
  const sentences: string[] = [];

  for (const para of paragraphs) {
    const rawParts = para.match(/[^.!?]+(?:[.!?]+["”’')\]]*|$)/g) || [para];
    let buffer = '';

    for (let i = 0; i < rawParts.length; i++) {
      const part = rawParts[i].trim();
      if (!part) continue;
      buffer = buffer ? `${buffer} ${part}` : part;

      const lastWordMatch = buffer.match(/([A-Za-z.]+)[.!?]["”’')\]]*$/);
      const lastWord = lastWordMatch ? lastWordMatch[1].toLowerCase() : '';
      const isAbbrev =
        ABBREVIATIONS.has(lastWord) ||
        /^[a-z]$/.test(lastWord) ||
        /\b(?:e\.g|i\.e|u\.s|u\.k)$/i.test(buffer.replace(/[.!?]+$/, ''));

      const endsSentence = /[.!?]["”’')\]]*$/.test(part);
      const nextPart = rawParts[i + 1]?.trim();
      const nextStartsLower = nextPart ? /^[a-z]/.test(nextPart) : false;

      if (endsSentence && !isAbbrev && !nextStartsLower) {
        sentences.push(buffer.trim());
        buffer = '';
      }
    }
    if (buffer.trim()) {
      sentences.push(buffer.trim());
    }
  }

  return sentences.filter((s) => s.length > 0);
}

export function tokenizeWords(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9]+(?:['’][a-z]+)?/g);
  return matches || [];
}

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function verdictFromRisk(aiRisk: number): StylometryReport['verdict'] {
  if (aiRisk <= 32) return 'Mostly Human';
  if (aiRisk <= 60) return 'Mixed Signals';
  return 'Likely AI-Patterned';
}

export function analyzeStylometry(rawText: string): StylometryReport {
  const text = rawText.trim();
  if (!text) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      paragraphCount: 0,
      readingTimeMinutes: 0,
      avgSentenceLength: 0,
      sentenceLengthStdDev: 0,
      burstinessCV: 0,
      burstinessScore: 0,
      lexicalDiversityScore: 0,
      typeTokenRatio: 0,
      rootTTR: 0,
      fleschReadingEase: 0,
      fleschKincaidGrade: 0,
      passiveVoiceRatio: 0,
      openerRepetitionRatio: 0,
      contractionRate: 0,
      formulaicPhraseCount: 0,
      clicheDensityPer100Words: 0,
      paragraphUniformity: 0,
      cliches: [],
      sentenceMetrics: [],
      overallAiRisk: 0,
      humanLikeness: 0,
      verdict: 'Mostly Human',
      profiles: [],
      signals: [],
    };
  }

  const paragraphs = splitParagraphs(text);
  const sentences = splitSentences(text);
  const words = tokenizeWords(text);
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const paragraphCount = Math.max(1, paragraphs.length);

  // Sentence lengths and burstiness
  const sentenceLengths = sentences.map((s) => Math.max(1, tokenizeWords(s).length));
  const avgSentenceLength = mean(sentenceLengths);
  const sentenceLengthStdDev = stdDev(sentenceLengths);
  const burstinessCV = avgSentenceLength > 0 ? sentenceLengthStdDev / avgSentenceLength : 0;

  // Adjacent length variation adds sensitivity to human cadence (short punchy after long)
  let adjacentDeltas: number[] = [];
  for (let i = 1; i < sentenceLengths.length; i++) {
    adjacentDeltas.push(Math.abs(sentenceLengths[i] - sentenceLengths[i - 1]));
  }
  const avgAdjDelta = mean(adjacentDeltas);

  // Healthy human prose typically has CV around 0.42–0.75 and adj delta > 6
  const burstinessScore = clamp(
    Math.round(burstinessCV * 115 + Math.min(25, avgAdjDelta * 2.2) - (sentenceLengths.length < 3 ? 10 : 0)),
    8,
    98
  );

  // Lexical diversity (Root TTR / Guiraud's index avoids punishing long essays)
  const uniqueWords = new Set(words);
  const typeTokenRatio = wordCount > 0 ? uniqueWords.size / wordCount : 0;
  const rootTTR = wordCount > 0 ? uniqueWords.size / Math.sqrt(wordCount) : 0;
  const lexicalDiversityScore = clamp(Math.round(((rootTTR - 3.0) / 5.5) * 100), 10, 98);

  // Readability (Flesch Reading Ease & Kincaid Grade)
  const totalSyllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const sylPerWord = wordCount > 0 ? totalSyllables / wordCount : 1;
  const fleschReadingEase = clamp(
    Math.round(206.835 - 1.015 * avgSentenceLength - 84.6 * sylPerWord),
    0,
    100
  );
  const fleschKincaidGrade = Math.max(
    1,
    Number((0.39 * avgSentenceLength + 11.8 * sylPerWord - 15.59).toFixed(1))
  );

  // Cliché hits
  const cliches: ClichéHit[] = [];
  let formulaicPhraseCount = 0;
  for (const item of CLICHE_LEXICON) {
    const matches = text.match(item.regex);
    if (matches && matches.length > 0) {
      formulaicPhraseCount += matches.length;
      cliches.push({
        phrase: item.phrase,
        count: matches.length,
        category: item.category,
        suggestion: item.suggestion,
      });
    }
  }
  cliches.sort((a, b) => b.count - a.count);
  const clicheDensityPer100Words = wordCount > 0 ? (formulaicPhraseCount / wordCount) * 100 : 0;

  // Passive voice ratio
  const passiveMatches = text.match(PASSIVE_REGEX) || [];
  const passiveVoiceRatio = sentenceCount > 0 ? passiveMatches.length / sentenceCount : 0;

  // Contraction rate (per 100 words)
  const contractionMatches = text.match(CONTRACTION_REGEX) || [];
  const contractionRate = wordCount > 0 ? (contractionMatches.length / wordCount) * 100 : 0;

  // Sentence opener repetition
  const openers = sentences.map((s) => {
    const sw = tokenizeWords(s);
    return sw[0] || '';
  }).filter(Boolean);
  const openerCounts = new Map<string, number>();
  for (const op of openers) {
    openerCounts.set(op, (openerCounts.get(op) || 0) + 1);
  }
  let repeatedOpeners = 0;
  for (const count of openerCounts.values()) {
    if (count > 1) repeatedOpeners += count - 1;
  }
  const openerRepetitionRatio = openers.length > 1 ? repeatedOpeners / openers.length : 0;

  // Paragraph uniformity
  const paraLengths = paragraphs.map((p) => tokenizeWords(p).length);
  const paraCV = paraLengths.length > 1 && mean(paraLengths) > 0
    ? stdDev(paraLengths) / mean(paraLengths)
    : 0.3;
  const paragraphUniformity = clamp(1 - paraCV / 0.65, 0, 1);

  // Per-sentence heuristic scoring
  const sentenceMetrics: SentenceMetric[] = sentences.map((s, idx) => {
    const sw = tokenizeWords(s);
    const wc = sw.length;
    const avgWL = wc > 0 ? sw.reduce((a, b) => a + b.length, 0) / wc : 0;
    const flags: string[] = [];
    let risk = 14;

    // Cliché check inside sentence
    let localCliches = 0;
    for (const item of CLICHE_LEXICON) {
      if (item.regex.test(s)) {
        item.regex.lastIndex = 0;
        localCliches++;
        if (flags.length < 3) flags.push(`Formulaic phrase: "${item.phrase}"`);
      }
      item.regex.lastIndex = 0;
    }
    risk += Math.min(48, localCliches * 22);

    // Formulaic opener
    if (FORMULAIC_OPENERS.test(s)) {
      risk += 18;
      if (!flags.some((f) => f.includes('Formulaic'))) {
        flags.push('Formulaic transition opener');
      }
    }

    // Uniform mid-long sentence length matching typical LLM sweet spot (18–29 words)
    if (wc >= 18 && wc <= 29) {
      risk += 10;
      const prevLen = idx > 0 ? sentenceLengths[idx - 1] : null;
      const nextLen = idx < sentenceLengths.length - 1 ? sentenceLengths[idx + 1] : null;
      if (
        (prevLen !== null && Math.abs(wc - prevLen) <= 4) ||
        (nextLen !== null && Math.abs(wc - nextLen) <= 4)
      ) {
        risk += 14;
        flags.push('Even cadence matching neighboring sentence');
      }
    }

    // Repeated opener word with previous sentence
    if (idx > 0 && openers[idx] && openers[idx] === openers[idx - 1] && openers[idx].length > 2) {
      risk += 12;
      flags.push(`Repeats opening word "${openers[idx]}"`);
    }

    // Heavy passive voice
    if ((s.match(PASSIVE_REGEX) || []).length >= 2) {
      risk += 12;
      flags.push('Stacked passive constructions');
    }

    // Overly long abstract word average
    if (avgWL > 5.8 && wc > 14) {
      risk += 12;
      flags.push('Dense abstract vocabulary');
    }

    // Balanced triad list ("X, Y, and Z") is very common in generated prose
    if (/\b\w+,\s+\w+,\s+and\s+\w+\b/.test(s) && wc >= 16) {
      risk += 8;
      flags.push('Symmetric three-item phrasing');
    }

    // Reward natural human variation signals
    if (wc <= 9 || wc >= 34) risk -= 8;
    if (CONTRACTION_REGEX.test(s)) {
      CONTRACTION_REGEX.lastIndex = 0;
      risk -= 8;
    }
    if (/\?$/.test(s)) risk -= 6;
    if (/[()]|—|–|;/.test(s)) risk -= 3;
    if (/\b(?:I|we|our|my|you|your)\b/.test(s)) risk -= 4;

    const finalRisk = clamp(Math.round(risk), 4, 97);
    return {
      index: idx,
      text: s,
      wordCount: wc,
      avgWordLength: Number(avgWL.toFixed(2)),
      riskScore: finalRisk,
      riskLabel: finalRisk <= 34 ? 'low' : finalRisk <= 62 ? 'moderate' : 'high',
      flags: Array.from(new Set(flags)),
    };
  });

  // Compute component risks (0-100 where higher = more AI-like)
  const clicheRisk = clamp(clicheDensityPer100Words * 22, 0, 100);
  const burstinessRisk = clamp(100 - burstinessScore, 0, 100);
  const openerRisk = clamp(openerRepetitionRatio * 140, 0, 100);
  const passiveRisk = clamp(passiveVoiceRatio * 68, 0, 100);
  const lexicalRisk = clamp(100 - lexicalDiversityScore, 0, 100);
  const uniformityRisk = clamp(paragraphUniformity * 75, 0, 100);
  const avgSentenceRisk = mean(sentenceMetrics.map((m) => m.riskScore));

  // Weighted composite overall AI-pattern risk
  const rawOverall =
    clicheRisk * 0.28 +
    burstinessRisk * 0.24 +
    avgSentenceRisk * 0.20 +
    openerRisk * 0.10 +
    lexicalRisk * 0.10 +
    passiveRisk * 0.04 +
    uniformityRisk * 0.04;

  // Give a slight organic adjustment when natural contractions & short sentences coexist
  const naturalBonus =
    (contractionRate >= 0.4 ? 4 : 0) +
    (sentenceLengths.some((l) => l <= 8) && sentenceLengths.length >= 3 ? 4 : 0);

  const overallAiRisk = clamp(Math.round(rawOverall - naturalBonus), 3, 98);
  const humanLikeness = 100 - overallAiRisk;

  // Four transparent heuristic profiles (modeled on distinct published editorial/academic sensitivity weights)
  const academicRisk = clamp(
    Math.round(clicheRisk * 0.30 + burstinessRisk * 0.20 + passiveRisk * 0.14 + uniformityRisk * 0.12 + avgSentenceRisk * 0.16 + openerRisk * 0.08),
    4,
    98
  );
  const editorialRisk = clamp(
    Math.round(clicheRisk * 0.34 + burstinessRisk * 0.26 + lexicalRisk * 0.14 + openerRisk * 0.10 + avgSentenceRisk * 0.16 - (contractionRate > 0.3 ? 4 : 0)),
    3,
    98
  );
  const webRisk = clamp(
    Math.round(clicheRisk * 0.25 + burstinessRisk * 0.22 + avgSentenceRisk * 0.26 + lexicalRisk * 0.12 + openerRisk * 0.15 - naturalBonus),
    3,
    98
  );
  const longformRisk = clamp(
    Math.round(uniformityRisk * 0.22 + burstinessRisk * 0.28 + clicheRisk * 0.20 + lexicalRisk * 0.15 + avgSentenceRisk * 0.15),
    3,
    98
  );

  const profiles: DetectorProfileScore[] = [
    {
      id: 'academic',
      name: 'Academic Strict',
      subtitle: 'Weights formal transitions, hedging & paragraph symmetry',
      aiRisk: academicRisk,
      humanLikeness: 100 - academicRisk,
      verdict: verdictFromRisk(academicRisk),
    },
    {
      id: 'editorial',
      name: 'Editorial Strict',
      subtitle: 'Weights cliché density, flat cadence & abstract verbs',
      aiRisk: editorialRisk,
      humanLikeness: 100 - editorialRisk,
      verdict: verdictFromRisk(editorialRisk),
    },
    {
      id: 'web',
      name: 'General Web',
      subtitle: 'Balanced sentence predictability & opener variety',
      aiRisk: webRisk,
      humanLikeness: 100 - webRisk,
      verdict: verdictFromRisk(webRisk),
    },
    {
      id: 'longform',
      name: 'Long-Form Flow',
      subtitle: 'Emphasizes cross-paragraph rhythm & lexical range',
      aiRisk: longformRisk,
      humanLikeness: 100 - longformRisk,
      verdict: verdictFromRisk(longformRisk),
    },
  ];

  const signals: StylometryReport['signals'] = [
    {
      id: 'burstiness',
      label: 'Sentence rhythm (burstiness)',
      score: burstinessScore,
      status: burstinessScore >= 62 ? 'strong' : burstinessScore >= 40 ? 'moderate' : 'flagged',
      rawValue: `CV ${burstinessCV.toFixed(2)}`,
      detail:
        burstinessScore >= 62
          ? 'Strong mix of short and longer sentences.'
          : 'Sentence lengths stay unusually even — vary pacing.',
    },
    {
      id: 'cliches',
      label: 'Formulaic & cliché density',
      score: clamp(Math.round(100 - clicheRisk), 5, 100),
      status: formulaicPhraseCount === 0 ? 'strong' : clicheDensityPer100Words < 1.8 ? 'moderate' : 'flagged',
      rawValue: `${formulaicPhraseCount} hit${formulaicPhraseCount === 1 ? '' : 's'}`,
      detail:
        formulaicPhraseCount === 0
          ? 'No overused stock transitions or buzzwords found.'
          : `Found ${formulaicPhraseCount} recurring stock phrase${formulaicPhraseCount === 1 ? '' : 's'} per ${wordCount} words.`,
    },
    {
      id: 'diversity',
      label: 'Lexical diversity',
      score: lexicalDiversityScore,
      status: lexicalDiversityScore >= 60 ? 'strong' : lexicalDiversityScore >= 38 ? 'moderate' : 'flagged',
      rawValue: `RTTR ${rootTTR.toFixed(1)}`,
      detail:
        lexicalDiversityScore >= 60
          ? 'Varied vocabulary suited to organic drafting.'
          : 'Repeated stems and high predictability across clauses.',
    },
    {
      id: 'openers',
      label: 'Sentence opening variety',
      score: clamp(Math.round(100 - openerRisk), 5, 100),
      status: openerRepetitionRatio <= 0.16 ? 'strong' : openerRepetitionRatio <= 0.34 ? 'moderate' : 'flagged',
      rawValue: `${Math.round(openerRepetitionRatio * 100)}% repeat`,
      detail:
        openerRepetitionRatio <= 0.16
          ? 'Paragraphs and lines open with distinct structures.'
          : 'Multiple sentences repeat the same opening word.',
    },
    {
      id: 'passive',
      label: 'Active vs. passive phrasing',
      score: clamp(Math.round(100 - passiveRisk), 10, 100),
      status: passiveVoiceRatio <= 0.25 ? 'strong' : passiveVoiceRatio <= 0.45 ? 'moderate' : 'flagged',
      rawValue: `${Math.round(passiveVoiceRatio * 100)}% passive`,
      detail:
        passiveVoiceRatio <= 0.25
          ? 'Direct, grounded active voice leads the draft.'
          : 'Frequent passive verbs soften agency and sound templated.',
    },
    {
      id: 'paragraphs',
      label: 'Paragraph structure variance',
      score: clamp(Math.round(100 - uniformityRisk), 10, 100),
      status: paragraphUniformity <= 0.42 ? 'strong' : paragraphUniformity <= 0.72 ? 'moderate' : 'flagged',
      rawValue: `${paragraphCount} block${paragraphCount === 1 ? '' : 's'}`,
      detail:
        paragraphCount === 1
          ? 'Single paragraph — break long passages into varied blocks.'
          : paragraphUniformity <= 0.42
            ? 'Natural variation in paragraph length and pacing.'
            : 'Paragraphs share similar word counts and symmetry.',
    },
  ];

  return {
    wordCount,
    sentenceCount: sentences.length,
    paragraphCount,
    readingTimeMinutes: Math.max(1, Math.ceil(wordCount / 225)),
    avgSentenceLength: Number(avgSentenceLength.toFixed(1)),
    sentenceLengthStdDev: Number(sentenceLengthStdDev.toFixed(1)),
    burstinessCV: Number(burstinessCV.toFixed(2)),
    burstinessScore,
    lexicalDiversityScore,
    typeTokenRatio: Number(typeTokenRatio.toFixed(2)),
    rootTTR: Number(rootTTR.toFixed(2)),
    fleschReadingEase,
    fleschKincaidGrade,
    passiveVoiceRatio: Number(passiveVoiceRatio.toFixed(2)),
    openerRepetitionRatio: Number(openerRepetitionRatio.toFixed(2)),
    contractionRate: Number(contractionRate.toFixed(2)),
    formulaicPhraseCount,
    clicheDensityPer100Words: Number(clicheDensityPer100Words.toFixed(2)),
    paragraphUniformity: Number(paragraphUniformity.toFixed(2)),
    cliches,
    sentenceMetrics,
    overallAiRisk,
    humanLikeness,
    verdict: verdictFromRisk(overallAiRisk),
    profiles,
    signals,
  };
}

/** Word-level LCS diff preserving whitespace tokens cleanly */
export function computeWordDiff(original: string, revised: string): DiffToken[] {
  const tokenize = (str: string) => str.match(/\S+|\s+/g) || [];
  const a = tokenize(original.trim());
  const b = tokenize(revised.trim());

  // Guard for very long inputs to stay snappy
  if (a.length * b.length > 260000) {
    return [
      { type: 'delete', value: original },
      { type: 'insert', value: revised },
    ];
  }

  const m = a.length;
  const n = b.length;
  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const tokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  const push = (type: DiffToken['type'], value: string) => {
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type) {
      prev.value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      push('equal', a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push('delete', a[i]);
      i++;
    } else {
      push('insert', b[j]);
      j++;
    }
  }
  while (i < m) {
    push('delete', a[i++]);
  }
  while (j < n) {
    push('insert', b[j++]);
  }
  return tokens;
}

export interface SampleDraft {
  id: string;
  label: string;
  tone: 'academic' | 'editorial' | 'executive';
  text: string;
}

export const SAMPLE_DRAFTS: SampleDraft[] = [
  {
    id: 'academic',
    label: 'Academic Essay',
    tone: 'academic',
    text: `In today's fast-paced digital landscape, artificial intelligence plays a crucial role in reshaping higher education. Furthermore, it is important to note that automated tutoring systems are revolutionizing how students delve into complex subjects. Consequently, universities must navigate the multifaceted challenges of academic integrity while harnessing the full potential of these transformative technologies.

Moreover, educators are increasingly leveraging data-driven platforms to foster personalized learning environments. These comprehensive tools not only identify knowledge gaps but also provide nuanced feedback in real time. Ultimately, this paradigm shift serves as a testament to the power of innovation in bridging the gap between traditional pedagogy and modern workforce demands.

In conclusion, institutions that proactively align with these ever-evolving standards will empower future graduates to thrive in a competitive global realm. By seamlessly integrating ethical guidelines with robust classroom policies, educators can ensure that technology remains a beacon of opportunity rather than a shortcut around critical thinking.`,
  },
  {
    id: 'editorial',
    label: 'Blog Article',
    tone: 'editorial',
    text: `Remote work has become a game-changer for modern teams seeking flexibility and work-life balance. It is worth noting that distributed collaboration unlocks the potential of global talent pools while cutting down on overhead costs. However, navigating the complexities of asynchronous communication requires a holistic approach to company culture.

Additionally, managers must foster a sense of belonging through intentional rituals and cutting-edge collaboration software. Due to the fact that casual hallway conversations no longer occur organically, scheduling regular check-ins plays a vital role in maintaining morale and alignment. Significantly, companies that prioritize psychological safety tend to see more sustainable productivity over time.

Ultimately, building a thriving remote organization is a nuanced journey that demands empathy, clarity, and adaptability. Those who embrace these pivotal practices will position themselves at the forefront of the future of work.`,
  },
  {
    id: 'human',
    label: 'Human Benchmark',
    tone: 'editorial',
    text: `Most software teams don't fail because they pick the wrong database. They stall out six months in because nobody wrote down what the product actually has to do on Tuesday morning when twenty support tickets pile up at once. I learned that the hard way during a billing migration in 2023.

On paper, our rollout looked spotless. Clean diagrams, staged rollbacks, load tests green across the board. Then a handful of annual accounts with grandfathered discounts hit a rounding bug at 2:14 a.m., and our neat little spreadsheet turned into a war room. Turns out real customers rarely behave like fixture data.

If I were starting that project tomorrow, I'd skip half the architecture meetings and spend two afternoons sitting next to billing ops. Watching someone juggle five browser tabs teaches you more about edge cases than any spec review ever will.`,
  },
];

export function scoreSentenceQuick(sentence: string): number {
  const s = sentence.trim();
  if (!s) return 0;
  const words = tokenizeWords(s);
  const wc = words.length;
  if (wc === 0) return 0;
  const avgWL = words.reduce((a, b) => a + b.length, 0) / wc;

  let risk = 14;
  let localCliches = 0;
  for (const item of CLICHE_LEXICON) {
    item.regex.lastIndex = 0;
    if (item.regex.test(s)) localCliches++;
    item.regex.lastIndex = 0;
  }
  risk += Math.min(50, localCliches * 22);

  if (FORMULAIC_OPENERS.test(s)) risk += 18;
  if (wc >= 18 && wc <= 29) risk += 10;
  PASSIVE_REGEX.lastIndex = 0;
  if ((s.match(PASSIVE_REGEX) || []).length >= 2) risk += 12;
  PASSIVE_REGEX.lastIndex = 0;
  if (avgWL > 5.8 && wc > 14) risk += 12;
  if (/\b\w+,\s+\w+,\s+and\s+\w+\b/.test(s) && wc >= 16) risk += 8;

  if (wc <= 9 || wc >= 34) risk -= 8;
  CONTRACTION_REGEX.lastIndex = 0;
  if (CONTRACTION_REGEX.test(s)) risk -= 8;
  CONTRACTION_REGEX.lastIndex = 0;
  if (/\?$/.test(s)) risk -= 6;
  if (/[()]|—|–|;/.test(s)) risk -= 3;
  if (/\b(?:I|we|our|my|you|your)\b/.test(s)) risk -= 4;

  return clamp(Math.round(risk), 4, 97);
}

export function riskColorClasses(risk: number): {
  text: string;
  bg: string;
  border: string;
  label: string;
} {
  if (risk <= 32) {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/50',
      border: 'border-emerald-200 dark:border-emerald-800/70',
      label: 'Natural',
    };
  }
  if (risk <= 60) {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      bg: 'bg-amber-50 dark:bg-amber-950/50',
      border: 'border-amber-200 dark:border-amber-800/70',
      label: 'Mixed',
    };
  }
  return {
    text: 'text-red-700 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-950/50',
    border: 'border-red-200 dark:border-red-800/70',
    label: 'AI-Like',
  };
}
