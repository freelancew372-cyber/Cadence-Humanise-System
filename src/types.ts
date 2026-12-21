export type AppTab = 'humanizer' | 'detector' | 'history' | 'desktop';

export type RewriteDepth = 'light' | 'balanced' | 'deep';

export type RewriteTone =
  | 'natural'
  | 'academic'
  | 'editorial'
  | 'conversational'
  | 'technical'
  | 'executive';

export type ReadabilityTarget = 'plain' | 'standard' | 'advanced';

export type OutputViewMode = 'interactive' | 'clean' | 'diff';

export interface HumanizeOptions {
  depth: RewriteDepth;
  tone: RewriteTone;
  readability: ReadabilityTarget;
  freezeTerms: string;
  voiceSample: string;
  autoPolish: boolean;
  targetFlaggedOnly?: boolean;
  flaggedSentences?: string[];
}

export interface UploadedDocMeta {
  filename: string;
  extension: string;
  wordCount: number;
  paragraphCount: number;
  pageCount?: number;
}

export interface ProcessingProgress {
  currentChunk: number;
  totalChunks: number;
  wordsProcessed: number;
  totalWords: number;
  phase: 'rewriting' | 'auto-polishing';
  startedAt: number;
}

export interface SentenceRevision {
  id: string;
  paragraphIndex: number;
  original: string;
  selected: string;
  selectedVariantIndex: number;
  variants: string[];
  changeNote: string;
  preservedTerms: string[];
}

export interface DraftVersion {
  id: string;
  label: string;
  createdAt: number;
  sentences: SentenceRevision[];
  editorialSummary: string;
}

export interface VoiceProfile {
  id: string;
  name: string;
  tone: RewriteTone;
  depth: RewriteDepth;
  readability: ReadabilityTarget;
  freezeTerms: string;
  voiceSample: string;
}

export interface FactCheckItem {
  value: string;
  kind: 'number' | 'citation' | 'year' | 'frozen';
  preserved: boolean;
}

export interface FactCheckResult {
  total: number;
  preservedCount: number;
  missing: FactCheckItem[];
  allItems: FactCheckItem[];
}

export interface HumanizeResponse {
  title: string;
  sentences: {
    paragraphIndex: number;
    original: string;
    primary: string;
    alternatives: string[];
    changeNote: string;
    preservedTerms: string[];
  }[];
  editorialSummary: string;
}

export interface ClichéHit {
  phrase: string;
  count: number;
  category: 'formulaic-opener' | 'overused-verb' | 'abstract-filler' | 'rigid-transition' | 'hedging-cluster';
  suggestion: string;
}

export interface SentenceMetric {
  index: number;
  text: string;
  wordCount: number;
  avgWordLength: number;
  riskScore: number;
  riskLabel: 'low' | 'moderate' | 'high';
  flags: string[];
}

export interface DetectorProfileScore {
  id: 'academic' | 'editorial' | 'web' | 'longform';
  name: string;
  subtitle: string;
  aiRisk: number;
  humanLikeness: number;
  verdict: 'Mostly Human' | 'Mixed Signals' | 'Likely AI-Patterned';
}

export interface StylometryReport {
  wordCount: number;
  sentenceCount: number;
  paragraphCount: number;
  readingTimeMinutes: number;
  avgSentenceLength: number;
  sentenceLengthStdDev: number;
  burstinessCV: number;
  burstinessScore: number;
  lexicalDiversityScore: number;
  typeTokenRatio: number;
  rootTTR: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  passiveVoiceRatio: number;
  openerRepetitionRatio: number;
  contractionRate: number;
  formulaicPhraseCount: number;
  clicheDensityPer100Words: number;
  paragraphUniformity: number;
  cliches: ClichéHit[];
  sentenceMetrics: SentenceMetric[];
  overallAiRisk: number;
  humanLikeness: number;
  verdict: 'Mostly Human' | 'Mixed Signals' | 'Likely AI-Patterned';
  profiles: DetectorProfileScore[];
  signals: {
    id: string;
    label: string;
    score: number;
    status: 'strong' | 'moderate' | 'flagged';
    detail: string;
    rawValue: string;
  }[];
}

export interface DeepScanSentence {
  sentence: string;
  risk: number;
  riskLabel: 'low' | 'moderate' | 'high';
  signals: string[];
  reason: string;
  suggestion: string;
}

export interface DeepScanDimension {
  label: string;
  score: number;
  finding: string;
}

export interface DeepScanReport {
  overallAiRisk: number;
  humanLikeness: number;
  verdict: 'Mostly Human' | 'Mixed Signals' | 'Likely AI-Patterned';
  executiveSummary: string;
  dimensions: DeepScanDimension[];
  flaggedSentences: DeepScanSentence[];
  topRecommendations: string[];
  scannedText: string;
  scannedAt: number;
}

export interface HistoryItem {
  id: string;
  title: string;
  createdAt: number;
  mode: 'humanized' | 'scanned';
  tone?: RewriteTone;
  depth?: RewriteDepth;
  readability?: ReadabilityTarget;
  sourceFilename?: string;
  sourceText: string;
  outputText: string;
  sentences?: SentenceRevision[];
  sourceAiRisk: number;
  outputAiRisk: number;
  wordCount: number;
  editorialSummary?: string;
}

export interface DiffToken {
  type: 'equal' | 'insert' | 'delete';
  value: string;
}
