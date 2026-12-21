import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Check,
  Download,
  SlidersHorizontal,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Sun,
  Moon,
  Trash2,
  ClipboardPaste,
  ShieldCheck,
  Type,
  Plus,
  StopCircle,
  FileCheck2,
  AlertTriangle,
  Bookmark,
} from 'lucide-react';
import {
  DraftVersion,
  HumanizeOptions,
  OutputViewMode,
  ProcessingProgress,
  ReadabilityTarget,
  RewriteDepth,
  RewriteTone,
  SentenceRevision,
  UploadedDocMeta,
  VoiceProfile,
} from '../types';
import {
  SAMPLE_DRAFTS,
  analyzeStylometry,
  computeWordDiff,
  riskColorClasses,
  scoreSentenceQuick,
} from '../lib/stylometry';
import { runFactCheck } from '../lib/factCheck';
import { estimateProcessingSeconds } from '../lib/chunking';
import {
  exportAsDocx,
  exportAsMarkdown,
  exportAsPdf,
  exportAsTxt,
} from '../lib/documentExport';
import { BurstinessChart } from './BurstinessChart';
import { SentencePopover } from './SentencePopover';
import { DocumentDropzone } from './DocumentDropzone';
import { PWAInstallButton } from './PWAInstallButton';

interface HumanizerViewProps {
  sourceText: string;
  onSourceChange: (text: string) => void;
  uploadedDoc: UploadedDocMeta | null;
  isUploadingDoc: boolean;
  onUploadFile: (file: File) => void;
  onClearUploadedDoc: () => void;
  sentences: SentenceRevision[];
  versions: DraftVersion[];
  activeVersionId: string | null;
  onSelectVersion: (id: string) => void;
  editorialSummary: string;
  draftTitle: string;
  options: HumanizeOptions;
  onOptionsChange: (next: HumanizeOptions) => void;
  voiceProfiles: VoiceProfile[];
  onSaveVoiceProfile: (name: string) => void;
  onApplyVoiceProfile: (profile: VoiceProfile) => void;
  onDeleteVoiceProfile: (id: string) => void;
  isLoading: boolean;
  progress: ProcessingProgress | null;
  onCancelHumanize: () => void;
  error: string | null;
  onDismissError: () => void;
  onHumanize: (mode: 'fresh' | 'flagged' | 'newVersion') => void;
  onUpdateSentence: (id: string, updater: (prev: SentenceRevision) => SentenceRevision) => void;
  onRegenerateSentence: (sentence: SentenceRevision) => Promise<void>;
  regeneratingId: string | null;
  onSendToDetector: (text: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNotify: (msg: string) => void;
}

const DEPTHS: { id: RewriteDepth; label: string; hint: string }[] = [
  { id: 'light', label: 'Light', hint: 'Minimal polish, keeps phrasing' },
  { id: 'balanced', label: 'Balanced', hint: 'Natural flow & varied rhythm' },
  { id: 'deep', label: 'Deep', hint: 'Full structural rewrite' },
];

const TONES: { id: RewriteTone; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'academic', label: 'Academic' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'conversational', label: 'Conversational' },
  { id: 'technical', label: 'Technical' },
  { id: 'executive', label: 'Executive' },
];

const READABILITY_LEVELS: { id: ReadabilityTarget; label: string }[] = [
  { id: 'plain', label: 'Plain' },
  { id: 'standard', label: 'Standard' },
  { id: 'advanced', label: 'Advanced' },
];

export function assembleOutput(sentences: SentenceRevision[]): string {
  if (!sentences.length) return '';
  const groups = new Map<number, string[]>();
  for (const s of sentences) {
    const list = groups.get(s.paragraphIndex) || [];
    list.push(s.selected.trim());
    groups.set(s.paragraphIndex, list);
  }
  return Array.from(groups.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, list]) => list.join(' '))
    .join('\n\n');
}

export function HumanizerView({
  sourceText,
  onSourceChange,
  uploadedDoc,
  isUploadingDoc,
  onUploadFile,
  onClearUploadedDoc,
  sentences,
  versions,
  activeVersionId,
  onSelectVersion,
  editorialSummary,
  draftTitle,
  options,
  onOptionsChange,
  voiceProfiles,
  onSaveVoiceProfile,
  onApplyVoiceProfile,
  onDeleteVoiceProfile,
  isLoading,
  progress,
  onCancelHumanize,
  error,
  onDismissError,
  onHumanize,
  onUpdateSentence,
  onRegenerateSentence,
  regeneratingId,
  onSendToDetector,
  theme,
  onToggleTheme,
  onNotify,
}: HumanizerViewProps) {
  const [viewMode, setViewMode] = useState<OutputViewMode>('interactive');
  const [mobilePane, setMobilePane] = useState<'source' | 'output'>('source');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showMissingFacts, setShowMissingFacts] = useState(false);
  const [activeSentenceId, setActiveSentenceId] = useState<string | null>(null);
  const [useSerif, setUseSerif] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  // Auto-switch mobile view to Output when rewriting begins
  useEffect(() => {
    if (isLoading) setMobilePane('output');
  }, [isLoading]);

  const outputText = useMemo(() => assembleOutput(sentences), [sentences]);
  const sourceReport = useMemo(() => analyzeStylometry(sourceText), [sourceText]);
  const outputReport = useMemo(() => analyzeStylometry(outputText), [outputText]);

  const factCheck = useMemo(() => {
    if (!outputText) return null;
    return runFactCheck(sourceText, outputText, options.freezeTerms);
  }, [sourceText, outputText, options.freezeTerms]);

  const diffTokens = useMemo(() => {
    if (viewMode !== 'diff' || !outputText) return [];
    // Avoid massive LCS diff lag on 3,000+ word books — show per-sentence changes instead when huge
    if (sourceReport.wordCount > 1800) return [];
    return computeWordDiff(sourceText, outputText);
  }, [viewMode, sourceText, outputText, sourceReport.wordCount]);

  const paragraphs = useMemo(() => {
    const map = new Map<number, { item: SentenceRevision; globalIndex: number }[]>();
    sentences.forEach((item, globalIndex) => {
      const list = map.get(item.paragraphIndex) || [];
      list.push({ item, globalIndex });
      map.set(item.paragraphIndex, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [sentences]);

  // Precompute per-sentence scores once so 2,000-10,000 word docs render smoothly
  const sentenceRiskMap = useMemo(() => {
    const scores = new Map<string, number>();
    for (const s of sentences) {
      scores.set(s.id, scoreSentenceQuick(s.selected));
    }
    return scores;
  }, [sentences]);

  const activeEntry = useMemo(() => {
    if (!activeSentenceId) return null;
    const idx = sentences.findIndex((s) => s.id === activeSentenceId);
    if (idx === -1) return null;
    return { item: sentences[idx], index: idx };
  }, [activeSentenceId, sentences]);

  const flaggedOutputCount = useMemo(
    () => outputReport.sentenceMetrics.filter((m) => m.riskLabel !== 'low').length,
    [outputReport]
  );

  const exportTitle = uploadedDoc?.filename
    ? uploadedDoc.filename.replace(/\.[^.]+$/, '')
    : draftTitle || 'Revised Document';

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      onNotify('Copied revised document to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Select text manually to copy');
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onSourceChange(text);
        onNotify('Pasted from clipboard');
      }
    } catch {
      onNotify('Clipboard access blocked — use Ctrl/Cmd+V');
    }
  };

  const handleExportDocx = async () => {
    if (!outputText) return;
    setExportingDocx(true);
    try {
      await exportAsDocx(exportTitle, outputText);
      onNotify(`Downloaded ${exportTitle}-revised.docx`);
    } catch {
      onNotify('Failed to generate Word file');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleExportPdf = () => {
    if (!outputText) return;
    try {
      exportAsPdf(exportTitle, outputText);
      onNotify(`Downloaded ${exportTitle}-revised.pdf`);
    } catch {
      onNotify('Failed to generate PDF file');
    }
  };

  const sourceRiskClass = riskColorClasses(sourceReport.overallAiRisk);
  const outputRiskClass = riskColorClasses(outputReport.overallAiRisk);
  const proseFont = useSerif ? 'font-display text-[15.5px] leading-[1.8]' : 'text-[15px] leading-[1.72]';
  const riskDelta = outputText ? sourceReport.overallAiRisk - outputReport.overallAiRisk : 0;

  const progressPct = progress
    ? Math.min(98, Math.max(6, Math.round((progress.currentChunk / Math.max(1, progress.totalChunks)) * 100)))
    : 0;

  const etaSeconds =
    sourceReport.wordCount > 450 ? estimateProcessingSeconds(sourceReport.wordCount) : 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-5 pb-24 sm:px-6 md:pb-10 lg:px-8 lg:pt-7">
      {/* Compact editorial heading & workflow guide */}
      <div className="mb-4 flex flex-col justify-between gap-3 xl:flex-row xl:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] text-balance sm:text-[28px] dark:text-white">
            Humanizer Studio
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280] dark:text-[#94A3B8]">
            <span className={sourceReport.wordCount > 0 ? 'font-medium text-[#111827] dark:text-white' : ''}>
              1. Upload or paste text
            </span>
            <span aria-hidden="true">→</span>
            <span className={isLoading || sentences.length > 0 ? 'font-medium text-[#111827] dark:text-white' : ''}>
              2. Humanize &amp; swap sentences
            </span>
            <span aria-hidden="true">→</span>
            <span className={sentences.length > 0 ? 'font-medium text-[#1D4ED8] dark:text-[#60A5FA]' : ''}>
              3. Verify facts &amp; export DOCX / PDF
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="lg:hidden">
            <PWAInstallButton />
          </div>
          <button
            type="button"
            onClick={() => setUseSerif((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#CBD5E1] hover:text-[#111827] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#1E2430] dark:bg-[#141922] dark:text-[#CBD5E1] dark:hover:text-white"
          >
            <Type className="h-3.5 w-3.5" />
            {useSerif ? 'Serif View' : 'Sans View'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#CBD5E1] hover:text-[#111827] whitespace-nowrap shrink-0 lg:hidden cursor-pointer dark:border-[#1E2430] dark:bg-[#141922] dark:text-[#CBD5E1] dark:hover:text-white"
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>
      </div>

      {/* Document Upload Bar */}
      <div className="mb-4">
        <DocumentDropzone
          uploadedDoc={uploadedDoc}
          isUploading={isUploadingDoc}
          onUploadFile={onUploadFile}
          onClearDoc={onClearUploadedDoc}
          compact={Boolean(sourceText)}
        />
      </div>

      {/* Rewrite Control Bar */}
      <div className="mb-4 rounded-xl border border-[#E4E7EC] bg-white dark:border-[#1E2430] dark:bg-[#141922]">
        <div className="flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {/* Depth segmented control */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Depth</span>
              <div className="flex items-center rounded-lg bg-[#F1F5F9] p-0.5 dark:bg-[#0D1016]">
                {DEPTHS.map((d) => {
                  const active = options.depth === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      title={d.hint}
                      onClick={() => onOptionsChange({ ...options, depth: d.id })}
                      className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-[#1E2534] dark:text-white'
                          : 'text-[#6B7280] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tone selector */}
            <label className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Voice</span>
              <select
                value={options.tone}
                onChange={(e) => onOptionsChange({ ...options, tone: e.target.value as RewriteTone })}
                className="min-h-[36px] rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-medium text-[#111827] focus:border-[#1D4ED8] focus:outline-none cursor-pointer dark:border-[#2A3242] dark:bg-[#0D1016] dark:text-[#F1F5F9]"
              >
                {TONES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Readability selector */}
            <label className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Level</span>
              <select
                value={options.readability}
                onChange={(e) =>
                  onOptionsChange({ ...options, readability: e.target.value as ReadabilityTarget })
                }
                className="min-h-[36px] rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-medium text-[#111827] focus:border-[#1D4ED8] focus:outline-none cursor-pointer dark:border-[#2A3242] dark:bg-[#0D1016] dark:text-[#F1F5F9]"
              >
                {READABILITY_LEVELS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Auto-polish toggle */}
            <label className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer select-none dark:text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={options.autoPolish}
                onChange={(e) => onOptionsChange({ ...options, autoPolish: e.target.checked })}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-[#1D4ED8]"
              />
              <span>Auto-polish flagged</span>
            </label>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showAdvanced || options.freezeTerms.trim() || options.voiceSample.trim()
                  ? 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/60 dark:text-[#60A5FA]'
                  : 'text-[#4B5563] hover:bg-[#F1F5F9] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Profiles &amp; Terms
            </button>
          </div>

          {/* Primary Action */}
          <div className="flex flex-wrap items-center gap-2">
            {isLoading && (
              <button
                type="button"
                onClick={onCancelHumanize}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                <StopCircle className="h-4 w-4" />
                Stop
              </button>
            )}
            {!isLoading && sentences.length > 0 && flaggedOutputCount > 0 && (
              <button
                type="button"
                onClick={() => onHumanize('flagged')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#334155] dark:bg-[#1B2230] dark:text-white dark:hover:bg-[#232C3D]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Polish {flaggedOutputCount} Flagged
              </button>
            )}
            <button
              type="button"
              disabled={isLoading || sourceText.trim().length < 10}
              onClick={() => onHumanize('fresh')}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 sm:flex-initial cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Humanizing…
                </>
              ) : (
                <>
                  Humanize{sourceReport.wordCount > 50 ? ` (${sourceReport.wordCount.toLocaleString()}w)` : ''}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Progress Strip for Long Documents */}
        {isLoading && progress && (
          <div className="border-t border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3 dark:border-[#1E2430] dark:bg-[#0F131A]">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#111827] dark:text-white">
                {progress.phase === 'auto-polishing'
                  ? `Auto-polishing flagged lines in section ${progress.currentChunk} of ${progress.totalChunks}`
                  : `Rewriting section ${progress.currentChunk} of ${progress.totalChunks}`}
              </span>
              <span className="font-mono-tabular text-[#6B7280] dark:text-[#94A3B8]">
                {progress.wordsProcessed.toLocaleString()} / {progress.totalWords.toLocaleString()} words · {progressPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E2430]">
              <div
                className="h-full bg-[#1D4ED8] transition-all duration-300 dark:bg-[#3B82F6]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Collapsible Voice Profiles & Terms Drawer */}
        {showAdvanced && (
          <div className="space-y-4 border-t border-[#E4E7EC] bg-[#F9FAFB] px-4 py-4 dark:border-[#1E2430] dark:bg-[#0F131A]">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="freeze-terms"
                  className="mb-1.5 block text-xs font-medium text-[#374151] dark:text-[#E2E8F0]"
                >
                  Freeze exact terms, names, or citations
                </label>
                <input
                  id="freeze-terms"
                  type="text"
                  value={options.freezeTerms}
                  onChange={(e) => onOptionsChange({ ...options, freezeTerms: e.target.value })}
                  placeholder="e.g. Smith (2024), EBITDA, CRISPR-Cas9"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:outline-none dark:border-[#2A3242] dark:bg-[#141922] dark:text-white dark:placeholder:text-[#64748B]"
                />
                <p className="mt-1 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  Kept verbatim inside every section, even across 2,000+ word rewrites.
                </p>
              </div>
              <div>
                <label
                  htmlFor="voice-sample"
                  className="mb-1.5 block text-xs font-medium text-[#374151] dark:text-[#E2E8F0]"
                >
                  Match your writing cadence (optional sample)
                </label>
                <textarea
                  id="voice-sample"
                  rows={2}
                  value={options.voiceSample}
                  onChange={(e) => onOptionsChange({ ...options, voiceSample: e.target.value })}
                  placeholder="Paste 2–4 sentences of your own writing so rewrites mirror your rhythm..."
                  className="w-full resize-none rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:outline-none dark:border-[#2A3242] dark:bg-[#141922] dark:text-white dark:placeholder:text-[#64748B]"
                />
              </div>
            </div>

            {/* Reusable Voice Presets */}
            <div className="border-t border-[#E4E7EC] pt-3 dark:border-[#1E2430]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Bookmark className="h-3.5 w-3.5 text-[#6B7280]" />
                  <span className="font-medium text-[#374151] dark:text-[#CBD5E1]">
                    Saved presets:
                  </span>
                  {voiceProfiles.length === 0 ? (
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">
                      None yet — save your tone, glossary &amp; voice sample for one-tap reuse.
                    </span>
                  ) : (
                    voiceProfiles.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-2 py-1 dark:border-[#2A3242] dark:bg-[#141922]"
                      >
                        <button
                          type="button"
                          onClick={() => onApplyVoiceProfile(p)}
                          className="font-medium text-[#1D4ED8] hover:underline cursor-pointer dark:text-[#60A5FA]"
                        >
                          {p.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVoiceProfile(p.id)}
                          aria-label={`Delete preset ${p.name}`}
                          className="text-[#94A3B8] hover:text-red-600 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="Preset name…"
                    className="w-36 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs text-[#111827] focus:border-[#1D4ED8] focus:outline-none dark:border-[#2A3242] dark:bg-[#141922] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newProfileName.trim();
                      if (!trimmed) return;
                      onSaveVoiceProfile(trimmed);
                      setNewProfileName('');
                    }}
                    className="rounded-md bg-[#111827] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1F2937] cursor-pointer dark:bg-[#F8FAFC] dark:text-[#0F172A]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-medium underline hover:no-underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile Source / Output Segmented Switcher */}
      <div className="mb-3 grid grid-cols-2 rounded-lg bg-[#E9EDF2] p-1 lg:hidden dark:bg-[#141922]">
        <button
          type="button"
          onClick={() => setMobilePane('source')}
          className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            mobilePane === 'source'
              ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1E2534] dark:text-white'
              : 'text-[#6B7280] dark:text-[#94A3B8]'
          }`}
        >
          Source {sourceReport.wordCount > 0 ? `(${sourceReport.wordCount.toLocaleString()}w)` : ''}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('output')}
          className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            mobilePane === 'output'
              ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1E2534] dark:text-white'
              : 'text-[#6B7280] dark:text-[#94A3B8]'
          }`}
        >
          Output {outputReport.wordCount > 0 ? `(${outputReport.humanLikeness}%)` : ''}
        </button>
      </div>

      {/* Dual-Pane Editorial Workbench (Stacked toggle on mobile, side-by-side on desktop) */}
      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        {/* Source Pane */}
        <section
          className={`${
            mobilePane === 'source' ? 'flex' : 'hidden lg:flex'
          } min-h-[460px] flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white lg:min-h-[520px] dark:border-[#1E2430] dark:bg-[#141922]`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] px-4 py-3 sm:px-5 dark:border-[#1E2430]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-white">Source</h2>
              {sourceReport.wordCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {sourceReport.wordCount.toLocaleString()} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-mono-tabular font-medium ${sourceRiskClass.text}`}>
                    {sourceReport.humanLikeness}% human-like
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePaste}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#4B5563] transition-colors hover:bg-[#F1F5F9] hover:text-[#111827] whitespace-nowrap cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-white"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Paste
              </button>
              {sourceText && (
                <button
                  type="button"
                  onClick={() => onSourceChange('')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#F1F5F9] hover:text-red-700 whitespace-nowrap cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="relative flex-1">
            <textarea
              value={sourceText}
              onChange={(e) => onSourceChange(e.target.value)}
              placeholder="Upload a DOCX, PDF, TXT, or MD file above — or paste your 2,000+ word draft here..."
              className={`editorial-scroll h-full min-h-[360px] w-full resize-none bg-transparent px-4 py-4 text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none sm:px-5 dark:text-[#E2E8F0] dark:placeholder:text-[#64748B] ${proseFont}`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] bg-[#F9FAFB] px-4 py-2.5 text-xs text-[#6B7280] sm:px-5 dark:border-[#1E2430] dark:bg-[#0F131A] dark:text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Sample:</span>
              {SAMPLE_DRAFTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    onClearUploadedDoc();
                    onSourceChange(sample.text);
                  }}
                  className="font-medium text-[#1D4ED8] underline-offset-2 hover:underline whitespace-nowrap cursor-pointer dark:text-[#60A5FA]"
                >
                  {sample.label}
                </button>
              ))}
            </div>
            <span className="font-mono-tabular">
              {sourceReport.formulaicPhraseCount} clichés
              {etaSeconds > 0 ? ` · ~${etaSeconds}s` : ''}
            </span>
          </div>
        </section>

        {/* Output Pane */}
        <section
          className={`${
            mobilePane === 'output' ? 'flex' : 'hidden lg:flex'
          } min-h-[460px] flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white lg:min-h-[520px] dark:border-[#1E2430] dark:bg-[#141922]`}
        >
          {/* Output Header with Version Tabs + View Mode */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] px-4 py-3 sm:px-5 dark:border-[#1E2430]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-white">Output</h2>
              {outputText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {outputReport.wordCount.toLocaleString()}w
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-mono-tabular font-medium ${outputRiskClass.text}`}>
                    {outputReport.humanLikeness}% human
                  </span>
                  {riskDelta > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-medium text-emerald-700 dark:text-emerald-400">
                        +{riskDelta}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg bg-[#F1F5F9] p-0.5 dark:bg-[#0D1016]">
                {(
                  [
                    { id: 'interactive', label: 'Swap' },
                    { id: 'clean', label: 'Clean' },
                    { id: 'diff', label: 'Diff' },
                  ] as { id: OutputViewMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      viewMode === m.id
                        ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-[#1E2534] dark:text-white'
                        : 'text-[#6B7280] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Version Switcher Bar (Draft 1 / Draft 2 / Draft 3) */}
          {versions.length > 0 && !isLoading && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] bg-[#F9FAFB] px-4 py-2 text-xs sm:px-5 dark:border-[#1E2430] dark:bg-[#0F131A]">
              <div className="flex flex-wrap items-center gap-1.5">
                {versions.map((v) => {
                  const active = v.id === activeVersionId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setActiveSentenceId(null);
                        onSelectVersion(v.id);
                      }}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D4ED8] text-white dark:bg-[#2563EB]'
                          : 'bg-white text-[#4B5563] border border-[#E4E7EC] hover:text-[#111827] dark:border-[#2A3242] dark:bg-[#141922] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
                {versions.length < 3 && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => onHumanize('newVersion')}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-[#1D4ED8] hover:bg-blue-50 cursor-pointer dark:text-[#60A5FA] dark:hover:bg-blue-950/50"
                  >
                    <Plus className="h-3 w-3" />
                    Another Draft
                  </button>
                )}
              </div>

              {factCheck && factCheck.total > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMissingFacts((v) => !v)}
                  className={`inline-flex items-center gap-1 font-mono-tabular font-medium cursor-pointer ${
                    factCheck.missing.length === 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {factCheck.missing.length === 0 ? (
                    <FileCheck2 className="h-3.5 w-3.5" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  )}
                  {factCheck.preservedCount}/{factCheck.total} facts kept
                </button>
              )}
            </div>
          )}

          {/* Missing facts inline alert */}
          {showMissingFacts && factCheck && factCheck.missing.length > 0 && (
            <div className="border-b border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 sm:px-5 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
              <span className="font-semibold">Check these dropped items: </span>
              {factCheck.missing.map((m) => m.value).join(', ')}
            </div>
          )}

          {/* Output Body */}
          <div className="editorial-scroll flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            {isLoading && sentences.length === 0 ? (
              <div className="space-y-4 py-2" aria-busy="true">
                <div className="h-4 w-11/12 animate-pulse rounded bg-[#F1F5F9] dark:bg-[#1E2430]" />
                <div className="h-4 w-full animate-pulse rounded bg-[#F1F5F9] dark:bg-[#1E2430]" />
                <div className="h-4 w-4/5 animate-pulse rounded bg-[#F1F5F9] dark:bg-[#1E2430]" />
                <div className="pt-2" />
                <div className="h-4 w-10/12 animate-pulse rounded bg-[#F1F5F9] dark:bg-[#1E2430]" />
                <div className="h-4 w-full animate-pulse rounded bg-[#F1F5F9] dark:bg-[#1E2430]" />
                <p className="pt-3 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  Sections stream in live as they complete — long 2,000+ word documents finish section by section.
                </p>
              </div>
            ) : !outputText ? (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center px-6 text-center">
                <p className="font-display text-lg font-medium text-[#111827] dark:text-white">
                  Ready to rewrite your document
                </p>
                <p className="mt-2 max-w-sm text-sm text-[#6B7280] dark:text-[#94A3B8]">
                  Upload a DOCX/PDF or paste text, tap <strong>Humanize</strong>, review sentence swaps and citation checks, then download as Word or PDF.
                </p>
              </div>
            ) : viewMode === 'interactive' ? (
              <div className="space-y-4">
                {editorialSummary && (
                  <p className="border-b border-[#F1F5F9] pb-3 text-xs text-[#6B7280] dark:border-[#1E2430] dark:text-[#94A3B8]">
                    {editorialSummary} Tap any sentence to swap alternatives.
                  </p>
                )}
                {paragraphs.map(([paraIdx, items]) => (
                  <p key={paraIdx} className={`text-[#111827] dark:text-[#F1F5F9] ${proseFont}`}>
                    {items.map(({ item }) => {
                      const isActive = activeSentenceId === item.id;
                      const sentenceRisk = sentenceRiskMap.get(item.id) ?? 15;
                      const highlightClass = isActive
                        ? 'bg-blue-100 text-[#1E3A8A] underline decoration-[#1D4ED8] decoration-2 underline-offset-4 dark:bg-blue-950/70 dark:text-blue-100 dark:decoration-[#60A5FA]'
                        : sentenceRisk > 60
                          ? 'bg-red-50/90 hover:bg-red-100/80 underline decoration-red-400/80 decoration-dotted underline-offset-4 dark:bg-red-950/35 dark:hover:bg-red-950/60'
                          : sentenceRisk > 34
                            ? 'hover:bg-amber-50 underline decoration-amber-400/70 decoration-dotted underline-offset-4 dark:hover:bg-amber-950/40'
                            : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1E2430]';
                      return (
                        <span key={item.id}>
                          <button
                            type="button"
                            onClick={() => setActiveSentenceId(isActive ? null : item.id)}
                            className={`inline rounded px-0.5 py-0.5 text-left transition-colors cursor-pointer ${highlightClass}`}
                          >
                            {item.selected}
                          </button>{' '}
                        </span>
                      );
                    })}
                  </p>
                ))}
              </div>
            ) : viewMode === 'clean' ? (
              <div className="space-y-4">
                {paragraphs.map(([paraIdx, items]) => (
                  <p key={paraIdx} className={`text-[#111827] dark:text-[#F1F5F9] ${proseFont}`}>
                    {items.map(({ item }) => item.selected).join(' ')}
                  </p>
                ))}
              </div>
            ) : diffTokens.length > 0 ? (
              <div className={`text-[#111827] dark:text-[#F1F5F9] whitespace-pre-wrap ${proseFont}`}>
                {diffTokens.map((tok, i) => {
                  if (tok.type === 'equal') return <span key={i}>{tok.value}</span>;
                  if (tok.type === 'delete') {
                    return (
                      <del
                        key={i}
                        className="rounded bg-red-100/80 px-0.5 text-red-800 line-through decoration-red-500/70 dark:bg-red-950/60 dark:text-red-300"
                      >
                        {tok.value}
                      </del>
                    );
                  }
                  return (
                    <ins
                      key={i}
                      className="rounded bg-emerald-100/80 px-0.5 text-emerald-900 no-underline dark:bg-emerald-950/60 dark:text-emerald-200"
                    >
                      {tok.value}
                    </ins>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  Showing sentence-by-sentence comparison for long document ({sourceReport.wordCount.toLocaleString()} words):
                </p>
                {sentences.slice(0, 80).map((s, idx) => (
                  <div
                    key={s.id}
                    className="rounded-lg border border-[#F1F5F9] bg-[#F9FAFB] p-3 text-xs leading-relaxed dark:border-[#1E2430] dark:bg-[#0F131A]"
                  >
                    <div className="mb-1 font-mono-tabular text-[11px] text-[#6B7280]">S{idx + 1}</div>
                    <p className="text-red-700 line-through dark:text-red-400">{s.original}</p>
                    <p className="mt-1 text-emerald-800 dark:text-emerald-300">{s.selected}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Sentence Switcher Panel */}
          {viewMode === 'interactive' && activeEntry && (
            <SentencePopover
              sentence={activeEntry.item}
              index={activeEntry.index}
              total={sentences.length}
              isRegenerating={regeneratingId === activeEntry.item.id}
              onSelectVariant={(variantIndex, text) =>
                onUpdateSentence(activeEntry.item.id, (prev) => ({
                  ...prev,
                  selected: text,
                  selectedVariantIndex: variantIndex,
                }))
              }
              onRevertOriginal={() =>
                onUpdateSentence(activeEntry.item.id, (prev) => ({
                  ...prev,
                  selected: prev.original,
                  selectedVariantIndex: -2,
                }))
              }
              onCustomEdit={(text) =>
                onUpdateSentence(activeEntry.item.id, (prev) => ({
                  ...prev,
                  selected: text,
                  selectedVariantIndex: -1,
                }))
              }
              onRegenerate={() => onRegenerateSentence(activeEntry.item)}
              onClose={() => setActiveSentenceId(null)}
            />
          )}

          {/* Export Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] bg-[#F9FAFB] px-4 py-2.5 text-xs sm:px-5 dark:border-[#1E2430] dark:bg-[#0F131A]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!outputText || exportingDocx}
                onClick={handleExportDocx}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#111827] px-3 py-1.5 font-semibold text-white transition-colors hover:bg-[#1F2937] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:bg-[#F8FAFC] dark:text-[#0F172A] dark:hover:bg-[#E2E8F0]"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingDocx ? 'Saving…' : 'DOCX'}
              </button>
              <button
                type="button"
                disabled={!outputText}
                onClick={handleExportPdf}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#111827] transition-colors hover:bg-[#F1F5F9] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-[#334155] dark:bg-[#161B26] dark:text-white dark:hover:bg-[#1E2534]"
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </button>
              <button
                type="button"
                disabled={!outputText}
                onClick={() => {
                  exportAsMarkdown(exportTitle, outputText);
                  onNotify(`Downloaded ${exportTitle}-revised.md`);
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2 py-1.5 font-medium text-[#4B5563] transition-colors hover:bg-[#E5E7EB] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:text-[#CBD5E1] dark:hover:bg-[#1E2430]"
              >
                MD
              </button>
              <button
                type="button"
                disabled={!outputText}
                onClick={() => {
                  exportAsTxt(exportTitle, outputText);
                  onNotify(`Downloaded ${exportTitle}-revised.txt`);
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2 py-1.5 font-medium text-[#4B5563] transition-colors hover:bg-[#E5E7EB] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:text-[#CBD5E1] dark:hover:bg-[#1E2430]"
              >
                TXT
              </button>
              <button
                type="button"
                disabled={!outputText}
                onClick={handleCopy}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1.5 font-medium text-[#374151] transition-colors hover:bg-[#E5E7EB] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:text-[#E2E8F0] dark:hover:bg-[#1E2430]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button
              type="button"
              disabled={!outputText}
              onClick={() => onSendToDetector(outputText)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-[#1D4ED8] transition-colors hover:bg-blue-50 disabled:opacity-40 whitespace-nowrap cursor-pointer dark:text-[#60A5FA] dark:hover:bg-blue-950/50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Deep Scan
            </button>
          </div>
        </section>
      </div>

      {/* Live Verification & Rhythm Comparison Row */}
      {(sourceReport.wordCount > 0 || outputReport.wordCount > 0) && (
        <section className="mt-6 rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-6 dark:border-[#1E2430] dark:bg-[#141922]">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E4E7EC] pb-4 dark:border-[#1E2430]">
            <div>
              <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                Stylometric check &amp; sentence rhythm
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                Heuristic estimates modeled on published detection signals. Not affiliated with Turnitin, Originality.ai, or GPTZero.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-xs text-[#4B5563] dark:text-[#CBD5E1]">
              <span>
                Burstiness{' '}
                <strong className="text-[#111827] dark:text-white">
                  {(outputText ? outputReport : sourceReport).burstinessCV.toFixed(2)}
                </strong>
                {outputText && (
                  <span className="ml-1 text-[#6B7280]">(was {sourceReport.burstinessCV.toFixed(2)})</span>
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Grade{' '}
                <strong className="text-[#111827] dark:text-white">
                  {(outputText ? outputReport : sourceReport).fleschKincaidGrade}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Clichés{' '}
                <strong className="text-[#111827] dark:text-white">
                  {(outputText ? outputReport : sourceReport).formulaicPhraseCount}
                </strong>
                {outputText && sourceReport.formulaicPhraseCount > 0 && (
                  <span className="ml-1 text-[#6B7280]">(was {sourceReport.formulaicPhraseCount})</span>
                )}
              </span>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h3 className="mb-3 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">
                Multi-profile heuristic breakdown
              </h3>
              <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E2430]">
                {(outputText ? outputReport : sourceReport).profiles.map((profile, idx) => {
                  const prevProfile = sourceReport.profiles[idx];
                  const rc = riskColorClasses(profile.aiRisk);
                  return (
                    <div
                      key={profile.id}
                      className="flex items-center justify-between gap-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#111827] dark:text-white">
                          {profile.name}
                        </div>
                        <div className="truncate text-xs text-[#6B7280] dark:text-[#94A3B8]">
                          {profile.subtitle}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`font-mono-tabular text-sm font-semibold ${rc.text}`}>
                          {profile.humanLikeness}% human
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                          {outputText && prevProfile ? `was ${prevProfile.humanLikeness}%` : rc.label}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <h3 className="mb-3 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">
                Sentence-length burstiness {outputText ? '(before vs. after)' : '(current draft)'}
              </h3>
              <BurstinessChart
                primary={(outputText ? outputReport : sourceReport).sentenceMetrics.slice(0, 60)}
                comparison={outputText ? sourceReport.sentenceMetrics.slice(0, 60) : undefined}
                primaryLabel={outputText ? 'Revised' : 'Draft'}
                comparisonLabel="Original"
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
