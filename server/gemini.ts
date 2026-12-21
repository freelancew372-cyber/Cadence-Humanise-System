import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-helium';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number; code?: number })?.status;
      const retryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function parseJsonResponse<T>(rawText: string | undefined, fallbackMsg: string): T {
  if (!rawText) {
    throw new Error(fallbackMsg);
  }
  const trimmed = rawText.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

const BANNED_PHRASES_RULE = `
Strictly AVOID these synthetic AI-writing clichés and formulaic patterns:
- "delve into", "tapestry", "in today's fast-paced", "ever-evolving", "digital landscape", "landscape", "realm", "beacon", "paradigm shift"
- "it is important to note", "it is worth noting", "in conclusion", "in summary", "to summarize", "ultimately,", "crucially,", "significantly,", "notably,", "importantly,"
- "furthermore", "moreover", "additionally", "consequently", "nevertheless", "nonetheless", "that being said", "on the other hand"
- "plays a crucial/vital/pivotal role", "a testament to", "underscore the importance", "navigate the complexities", "unlock the potential", "bridge the gap", "shed light on", "embark on"
- "multifaceted", "nuanced", "comprehensive", "robust", "seamless/seamlessly", "foster", "harness", "leverage", "paramount", "pivotal", "intricate", "transformative", "empower", "holistic", "synergy", "game-changer", "cutting-edge", "plethora", "myriad", "a wide range of"
- Throat-clearing openers, overly symmetric "not only X, but also Y" constructions, and neat three-item adjective lists in every sentence.
- Do NOT pad sentences with empty filler adjectives or corporate jargon.`;

const DEPTH_INSTRUCTIONS: Record<string, string> = {
  light:
    'Light Touch: Preserve the author’s core structure and phrasing wherever it already sounds natural. Only replace robotic transitions, clichés, and stiff passive constructions. Keep edits clean and minimal.',
  balanced:
    'Balanced Rewrite: Reshuffle sentence rhythms so short, crisp lines alternate naturally with longer explanatory sentences. Swap abstract filler for concrete verbs and direct phrasing while retaining every argument and fact.',
  deep:
    'Deep Rewrite: Fully rebuild the syntax, clause order, and paragraph cadence from first principles as a skilled human editor writing a fresh draft from notes. Vary sentence lengths dramatically (some under 10 words, some 20-32 words). Use unexpected but precise everyday verbs, break symmetrical parallel patterns, and preserve 100% of facts, citations, numbers, and meaning.',
};

const TONE_INSTRUCTIONS: Record<string, string> = {
  natural:
    'Voice: Natural, clear, grounded human prose. Contractions are welcome where they sound idiomatic. Direct and unforced.',
  academic:
    'Voice: Rigorous, lucid scholarly writing—like a published humanities or science researcher who writes with precision rather than throat-clearing jargon. Avoid contractions unless quoting; keep citations intact.',
  editorial:
    'Voice: Sharp magazine/feature journalism (Atlantic, Economist, Wired clarity). Confident, crisp, rhythmic, concrete nouns and strong verbs.',
  conversational:
    'Voice: Warm, articulate first- or second-person style as if explaining an idea clearly to a smart colleague over coffee. Natural contractions, punchy pacing.',
  technical:
    'Voice: Straightforward engineering/practitioner prose. Exact terminology, short declarative sentences, zero fluff or marketing adjectives.',
  executive:
    'Voice: Crisp, decisive business memo prose. Lead with the point, cut hedging, concrete cause-and-effect.',
};

const READABILITY_INSTRUCTIONS: Record<string, string> = {
  plain: 'Readability: Plain, accessible everyday vocabulary (approx. Grade 7-9). Short clauses, active verbs.',
  standard: 'Readability: Crisp general-audience prose (approx. Grade 10-12). Clear and fluid without oversimplifying.',
  advanced: 'Readability: Sophisticated, educated prose (college+). Varied syntax and exact diction without becoming bloated or robotic.',
};

export interface HumanizeRequestBody {
  text: string;
  depth: 'light' | 'balanced' | 'deep';
  tone: 'natural' | 'academic' | 'editorial' | 'conversational' | 'technical' | 'executive';
  readability: 'plain' | 'standard' | 'advanced';
  freezeTerms?: string;
  voiceSample?: string;
  targetFlaggedOnly?: boolean;
  flaggedSentences?: string[];
}

export async function runHumanize(params: HumanizeRequestBody) {
  const ai = getClient();

  const frozenList = (params.freezeTerms || '')
    .split(/[,\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const freezeRule = frozenList.length
    ? `\nFROZEN TERMS (MUST appear verbatim, unchanged, inside the rewritten text wherever relevant): ${frozenList.map((t) => `"${t}"`).join(', ')}.`
    : '';

  const voiceRule = params.voiceSample?.trim()
    ? `\nAUTHOR VOICE REFERENCE (study this sample's rhythm, punctuation habits, sentence length mix, and diction—do NOT copy its topic or sentences, mirror its stylistic cadence):\n"""\n${params.voiceSample.trim().slice(0, 1200)}\n"""`
    : '';

  const targetedRule =
    params.targetFlaggedOnly && params.flaggedSentences?.length
      ? `\nTARGETED POLISH PASS: Focus aggressive rewriting specifically on these flagged stiff sentences, while leaving already-natural sentences largely steady and consistent:\n${params.flaggedSentences.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
      : '';

  const systemInstruction = `You are a master developmental editor rewriting drafts so they read unmistakably like authentic, thoughtful human prose.
Your goal is genuine clarity, natural cadence (high sentence-length burstiness), concrete phrasing, and zero synthetic filler.

${DEPTH_INSTRUCTIONS[params.depth] || DEPTH_INSTRUCTIONS.balanced}
${TONE_INSTRUCTIONS[params.tone] || TONE_INSTRUCTIONS.natural}
${READABILITY_INSTRUCTIONS[params.readability] || READABILITY_INSTRUCTIONS.standard}
${BANNED_PHRASES_RULE}
${freezeRule}
${voiceRule}
${targetedRule}

CRITICAL RULES:
1. Preserve 100% of factual claims, numbers, percentages, currencies, dates, proper nouns, quotes, and citations (e.g., "(Smith, 2024)", "[3]"). Never invent facts, fake studies, or extra statistics.
2. Process the source text paragraph by paragraph so the user receives an aligned interactive draft. Preserve paragraph boundaries using zero-based \`paragraphIndex\`. Keep short section headings concise and recognizable.
3. In Balanced and Deep modes, vary sentence length dramatically—feel free to break a bloated sentence into two punchy ones inside \`primary\`, or tighten wordy clauses—so adjacent lines never share the same flat rhythm.
4. For EVERY sentence item, provide:
   - \`original\`: the exact source sentence.
   - \`primary\`: the best natural rewrite.
   - \`alternatives\`: EXACTLY 2 additional genuinely distinct human rewrites (different clause structure, length, or angle—not trivial synonym swaps).
   - \`changeNote\`: a brief 5-10 word plain-English note on what improved (e.g., "Cut stock transition; tightened passive verb").
   - \`preservedTerms\`: array of any frozen terms, numbers, or citations kept in this sentence.
5. Vary sentence openings across consecutive sentences—never repeat the same opener back to back.
6. Verify your own output before responding to ensure ZERO banned AI clichés slipped in.
7. Return valid JSON matching the schema.`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: MODEL,
      system_instruction: systemInstruction,
      input: `Rewrite the following manuscript into authentic, varied human prose:\n\n${params.text.trim()}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short 3-6 word editorial title for this draft' },
            editorialSummary: {
              type: 'string',
              description: '1-2 concise sentences summarizing the structural and stylistic edits made',
            },
            sentences: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  paragraphIndex: { type: 'integer', description: 'Zero-based paragraph index' },
                  original: { type: 'string', description: 'Exact source sentence' },
                  primary: { type: 'string', description: 'Primary rewritten sentence' },
                  alternatives: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Two distinct alternative rewrites of this sentence',
                  },
                  changeNote: { type: 'string', description: 'Brief 5-10 word edit note' },
                  preservedTerms: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Any frozen terms preserved verbatim in this line',
                  },
                },
                required: ['paragraphIndex', 'original', 'primary', 'alternatives', 'changeNote', 'preservedTerms'],
              },
            },
          },
          required: ['title', 'editorialSummary', 'sentences'],
        },
      },
    })
  );

  return parseJsonResponse<{
    title: string;
    editorialSummary: string;
    sentences: {
      paragraphIndex: number;
      original: string;
      primary: string;
      alternatives: string[];
      changeNote: string;
      preservedTerms: string[];
    }[];
  }>(interaction.output_text, 'No rewrite output was returned by the model.');
}

export interface DetectRequestBody {
  text: string;
}

export async function runDeepDetect(params: DetectRequestBody) {
  const ai = getClient();

  const systemInstruction = `You are an objective linguistic and stylometric analyst evaluating whether a passage exhibits patterns commonly associated with large language model generation versus organic human drafting.
Be realistic, calibrated, and honest—never falsely label natural, idiomatic, imperfect, or specific human prose as AI, and never overlook classic LLM tells (uniform sentence rhythm, formulaic transitions, abstract filler verbs, excessive hedging, symmetric triads, overly neat wrap-up paragraphs, low specificity).

Evaluate strictly using observable linguistic evidence in the text:
- \`overallAiRisk\`: 0-100 integer (0 = unmistakably organic human writing, 100 = strongly formulaic AI-patterned prose).
- \`verdict\`: one of "Mostly Human", "Mixed Signals", or "Likely AI-Patterned" (align strictly: <=32 Mostly Human, 33-60 Mixed Signals, >=61 Likely AI-Patterned).
- \`executiveSummary\`: 2 concise, grounded sentences explaining the dominant stylistic traits.
- \`dimensions\`: 5 core dimensions: "Predictability & Diction", "Sentence Rhythm & Burstiness", "Structural Uniformity", "Specificity & Voice", "Formulaic Transitions". Each has score 0-100 (where HIGHER = more human-like!) and a concise 1-sentence finding.
- \`flaggedSentences\`: analyze every sentence in order (up to 40 sentences) with its \`risk\` (0-100 AI pattern likelihood), \`riskLabel\` ("low" | "moderate" | "high"), \`signals\` (short 2-4 word tags), \`reason\` (concrete 1-sentence explanation), and \`suggestion\` (a rewritten, natural human alternative for that exact sentence).
- \`topRecommendations\`: 3-4 actionable, specific editing steps to make the draft sound more authentically human.

Return strictly valid JSON matching the schema.`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: MODEL,
      system_instruction: systemInstruction,
      input: `Analyze the linguistic and stylistic patterns in this text:\n\n${params.text.trim()}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallAiRisk: { type: 'integer' },
            verdict: { type: 'string', enum: ['Mostly Human', 'Mixed Signals', 'Likely AI-Patterned'] },
            executiveSummary: { type: 'string' },
            dimensions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  score: { type: 'integer' },
                  finding: { type: 'string' },
                },
                required: ['label', 'score', 'finding'],
              },
            },
            flaggedSentences: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sentence: { type: 'string' },
                  risk: { type: 'integer' },
                  riskLabel: { type: 'string', enum: ['low', 'moderate', 'high'] },
                  signals: { type: 'array', items: { type: 'string' } },
                  reason: { type: 'string' },
                  suggestion: { type: 'string' },
                },
                required: ['sentence', 'risk', 'riskLabel', 'signals', 'reason', 'suggestion'],
              },
            },
            topRecommendations: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['overallAiRisk', 'verdict', 'executiveSummary', 'dimensions', 'flaggedSentences', 'topRecommendations'],
        },
      },
    })
  );

  return parseJsonResponse<{
    overallAiRisk: number;
    verdict: 'Mostly Human' | 'Mixed Signals' | 'Likely AI-Patterned';
    executiveSummary: string;
    dimensions: { label: string; score: number; finding: string }[];
    flaggedSentences: {
      sentence: string;
      risk: number;
      riskLabel: 'low' | 'moderate' | 'high';
      signals: string[];
      reason: string;
      suggestion: string;
    }[];
    topRecommendations: string[];
  }>(interaction.output_text, 'No detection analysis was returned by the model.');
}

export interface RewriteSentenceBody {
  sentence: string;
  surroundingContext?: string;
  tone: string;
  depth: string;
  freezeTerms?: string;
}

export async function runRewriteSentence(params: RewriteSentenceBody) {
  const ai = getClient();

  const frozenList = (params.freezeTerms || '')
    .split(/[,\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const systemInstruction = `You are a senior line editor crafting 3 genuinely distinct, natural human alternatives for a single sentence so it fits seamlessly into its paragraph.
${TONE_INSTRUCTIONS[params.tone] || TONE_INSTRUCTIONS.natural}
${DEPTH_INSTRUCTIONS[params.depth] || DEPTH_INSTRUCTIONS.balanced}
${BANNED_PHRASES_RULE}
${frozenList.length ? `Preserve these exact terms if present: ${frozenList.join(', ')}.` : ''}

Give the 3 alternatives genuinely different rhythm and lengths:
1. A crisp, shorter direct phrasing.
2. A natural conversational/flowing phrasing with varied clause order.
3. A restructured editorial phrasing that changes the opening completely.

Preserve all facts, numbers, and names. Return strictly valid JSON.`;

  const contextBlock = params.surroundingContext?.trim()
    ? `Surrounding paragraph context:\n"""\n${params.surroundingContext.trim()}\n"""\n\n`
    : '';

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: MODEL,
      system_instruction: systemInstruction,
      input: `${contextBlock}Rewrite this target sentence with 3 distinct natural options:\n"${params.sentence.trim()}"`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            alternatives: {
              type: 'array',
              items: { type: 'string' },
              description: 'Exactly 3 distinct rewritten sentences',
            },
            changeNote: {
              type: 'string',
              description: 'Brief 5-10 word summary of what makes these options more natural',
            },
          },
          required: ['alternatives', 'changeNote'],
        },
      },
    })
  );

  return parseJsonResponse<{
    alternatives: string[];
    changeNote: string;
  }>(interaction.output_text, 'No alternative sentences were returned.');
}
