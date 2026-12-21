import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Check,
  Wand2,
  Trash2,
  ClipboardPaste,
  Download,
} from 'lucide-react';
import { DeepScanReport, DeepScanSentence, UploadedDocMeta } from '../types';
import {
  SAMPLE_DRAFTS,
  analyzeStylometry,
  riskColorClasses,
} from '../lib/stylometry';
import { exportDetectorReportPdf } from '../lib/documentExport';
import { BurstinessChart } from './BurstinessChart';
import { DocumentDropzone } from './DocumentDropzone';

interface DetectorViewProps {
  text: string;
  onTextChange: (next: string) => void;
  uploadedDoc: UploadedDocMeta | null;
  isUploadingDoc: boolean;
  onUploadFile: (file: File) => void;
  onClearUploadedDoc: () => void;
  deepScan: DeepScanReport | null;
  isScanning: boolean;
  error: string | null;
  onDismissError: () => void;
  onRunDeepScan: () => void;
  onSendToHumanizer: (text: string) => void;
  onNotify: (msg: string) => void;
}

export function DetectorView({
  text,
  onTextChange,
  uploadedDoc,
  isUploadingDoc,
  onUploadFile,
  onClearUploadedDoc,
  deepScan,
  isScanning,
  error,
  onDismissError,
  onRunDeepScan,
  onSendToHumanizer,
  onNotify,
}: DetectorViewProps) {
  const [mode, setMode] = useState<'edit' | 'heatmap'>('edit');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const localReport = useMemo(() => analyzeStylometry(text), [text]);
  const isDeepFresh = Boolean(deepScan && deepScan.scannedText.trim() === text.trim());

  const activeAiRisk = isDeepFresh ? deepScan!.overallAiRisk : localReport.overallAiRisk;
  const activeHumanLikeness = 100 - activeAiRisk;
  const activeVerdict = isDeepFresh ? deepScan!.verdict : localReport.verdict;
  const rc = riskColorClasses(activeAiRisk);

  const heatmapSentences: {
    index: number;
    text: string;
    risk: number;
    riskLabel: 'low' | 'moderate' | 'high';
    signals: string[];
    reason: string;
    suggestion?: string;
  }[] = useMemo(() => {
    if (isDeepFresh && deepScan!.flaggedSentences.length > 0) {
      return deepScan!.flaggedSentences.map((s: DeepScanSentence, idx: number) => ({
        index: idx,
        text: s.sentence,
        risk: s.risk,
        riskLabel: s.riskLabel,
        signals: s.signals,
        reason: s.reason,
        suggestion: s.suggestion,
      }));
    }
    return localReport.sentenceMetrics.map((m) => ({
      index: m.index,
      text: m.text,
      risk: m.riskScore,
      riskLabel: m.riskLabel,
      signals: m.flags,
      reason:
        m.flags.length > 0
          ? m.flags.join('. ') + '.'
          : 'Sentence rhythm and diction align with natural drafting.',
    }));
  }, [isDeepFresh, deepScan, localReport]);

  const selectedSentence =
    selectedIdx !== null && heatmapSentences[selectedIdx]
      ? heatmapSentences[selectedIdx]
      : null;

  const handleApplySuggestion = (original: string, replacement: string) => {
    if (!replacement.trim()) return;
    if (text.includes(original)) {
      const updated = text.replace(original, replacement.trim());
      onTextChange(updated);
      onNotify('Applied suggested rewrite');
      setSelectedIdx(null);
    } else {
      onNotify('Sentence already modified — re-run Deep Scan to refresh');
    }
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        onTextChange(clip);
        onNotify('Pasted from clipboard');
      }
    } catch {
      onNotify('Clipboard access blocked — use Ctrl/Cmd+V');
    }
  };

  const handleScanClick = () => {
    onRunDeepScan();
    setMode('heatmap');
  };

  const handleExportReport = () => {
    if (localReport.wordCount === 0) return;
    const title = uploadedDoc?.filename
      ? uploadedDoc.filename.replace(/\.[^.]+$/, '')
      : 'cadence-scan';
    exportDetectorReportPdf(title, localReport, isDeepFresh ? deepScan : null);
    onNotify('Downloaded PDF diagnostic report');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-5 pb-24 sm:px-6 md:pb-10 lg:px-8 lg:pt-7">
      <div className="mb-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] text-balance sm:text-[28px] dark:text-white">
            AI Pattern Detector
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#6B7280] dark:text-[#94A3B8]">
            Upload any DOCX, PDF, TXT, or MD document or paste text for instant stylometric analysis and sentence-level linguistic diagnostics. Heuristic estimates only — not affiliated with Turnitin, Originality.ai, or GPTZero.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={localReport.wordCount === 0}
            onClick={handleExportReport}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-[#334155] dark:bg-[#141922] dark:text-white dark:hover:bg-[#1E2430]"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            disabled={text.trim().length < 20}
            onClick={() => onSendToHumanizer(text)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-[#334155] dark:bg-[#141922] dark:text-white dark:hover:bg-[#1E2430]"
          >
            Humanize
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={isScanning || text.trim().length < 20}
            onClick={handleScanClick}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 sm:flex-initial cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
          >
            {isScanning ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Scanning…
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Run Deep Scan
              </>
            )}
          </button>
        </div>
      </div>

      {/* Document upload bar */}
      <div className="mb-5">
        <DocumentDropzone
          uploadedDoc={uploadedDoc}
          isUploading={isUploadingDoc}
          onUploadFile={onUploadFile}
          onClearDoc={onClearUploadedDoc}
          compact
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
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

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left: Input & Highlighted Sentence Heatmap */}
        <div className="space-y-5 lg:col-span-7">
          <section className="flex min-h-[460px] flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white dark:border-[#1E2430] dark:bg-[#141922]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] px-4 py-3 sm:px-5 dark:border-[#1E2430]">
              <div className="flex items-center rounded-lg bg-[#F1F5F9] p-0.5 dark:bg-[#0D1016]">
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    mode === 'edit'
                      ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-[#1E2534] dark:text-white'
                      : 'text-[#6B7280] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                  }`}
                >
                  Edit Text
                </button>
                <button
                  type="button"
                  onClick={() => setMode('heatmap')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    mode === 'heatmap'
                      ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-[#1E2534] dark:text-white'
                      : 'text-[#6B7280] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                  }`}
                >
                  Sentence Heatmap
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePaste}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#4B5563] transition-colors hover:bg-[#F1F5F9] hover:text-[#111827] cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-white"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  Paste
                </button>
                {text && (
                  <button
                    type="button"
                    onClick={() => {
                      onTextChange('');
                      setSelectedIdx(null);
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#F1F5F9] hover:text-red-700 cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {mode === 'edit' ? (
              <textarea
                value={text}
                onChange={(e) => onTextChange(e.target.value)}
                placeholder="Upload a DOCX/PDF above or paste text to inspect sentence rhythm, cliché density, uniformity, and AI-pattern likelihood..."
                className="editorial-scroll h-full min-h-[370px] w-full flex-1 resize-none bg-transparent px-4 py-4 text-[15px] leading-[1.72] text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none sm:px-5 dark:text-[#E2E8F0] dark:placeholder:text-[#64748B]"
              />
            ) : (
              <div className="editorial-scroll flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                {heatmapSentences.length === 0 ? (
                  <div className="flex h-[320px] items-center justify-center text-sm text-[#6B7280] dark:text-[#94A3B8]">
                    Switch to Edit Text and paste or upload content to highlight patterns.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-4 border-b border-[#F1F5F9] pb-3 text-xs text-[#6B7280] dark:border-[#1E2430] dark:text-[#94A3B8]">
                      <span>Tap any sentence to inspect findings:</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-[2px] bg-red-200 dark:bg-red-900" />
                        High AI-pattern
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-[2px] bg-amber-200 dark:bg-amber-900" />
                        Mixed
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-100 dark:bg-emerald-950" />
                        Natural
                      </span>
                    </div>

                    <p className="text-[15px] leading-[1.85] text-[#111827] dark:text-[#F1F5F9]">
                      {heatmapSentences.map((item) => {
                        const isSelected = selectedIdx === item.index;
                        const bg =
                          item.riskLabel === 'high'
                            ? 'bg-red-100/85 hover:bg-red-200/80 dark:bg-red-950/60 dark:hover:bg-red-900/60'
                            : item.riskLabel === 'moderate'
                              ? 'bg-amber-100/80 hover:bg-amber-200/75 dark:bg-amber-950/50 dark:hover:bg-amber-900/50'
                              : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/35';
                        return (
                          <span key={item.index}>
                            <button
                              type="button"
                              onClick={() => setSelectedIdx(isSelected ? null : item.index)}
                              className={`inline rounded px-1 py-0.5 text-left transition-colors cursor-pointer ${bg} ${
                                isSelected ? 'ring-2 ring-[#1D4ED8] dark:ring-[#60A5FA]' : ''
                              }`}
                            >
                              {item.text}
                            </button>{' '}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                )}
              </div>
            )}

            {mode === 'heatmap' && selectedSentence && (
              <div className="border-t border-[#E4E7EC] bg-[#F9FAFB] px-4 py-4 sm:px-5 dark:border-[#1E2430] dark:bg-[#0F131A]">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-tabular font-semibold text-[#111827] dark:text-white">
                    Sentence {selectedSentence.index + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      riskColorClasses(selectedSentence.risk).text
                    }`}
                  >
                    {selectedSentence.risk}% AI-pattern risk
                  </span>
                  {selectedSentence.signals.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#6B7280] dark:text-[#94A3B8]">
                        {selectedSentence.signals.join(', ')}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-sm text-[#374151] dark:text-[#CBD5E1]">
                  {selectedSentence.reason}
                </p>
                {selectedSentence.suggestion && (
                  <div className="mt-3 rounded-lg border border-[#E4E7EC] bg-white p-3 dark:border-[#2A3242] dark:bg-[#141922]">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#374151] dark:text-[#CBD5E1]">
                        Suggested natural rewrite
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleApplySuggestion(selectedSentence.text, selectedSentence.suggestion!)
                        }
                        className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
                      >
                        <Wand2 className="h-3 w-3" />
                        Apply Fix
                      </button>
                    </div>
                    <p className="text-sm text-[#111827] dark:text-white">
                      {selectedSentence.suggestion}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] bg-[#F9FAFB] px-4 py-2.5 text-xs text-[#6B7280] sm:px-5 dark:border-[#1E2430] dark:bg-[#0F131A] dark:text-[#94A3B8]">
              <div className="flex flex-wrap items-center gap-3">
                <span>Sample:</span>
                {SAMPLE_DRAFTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onClearUploadedDoc();
                      onTextChange(s.text);
                      setSelectedIdx(null);
                    }}
                    className="font-medium text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer dark:text-[#60A5FA]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <span className="font-mono-tabular">
                {localReport.wordCount.toLocaleString()} words · {localReport.sentenceCount} sentences
              </span>
            </div>
          </section>

          <section className="rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5 dark:border-[#1E2430] dark:bg-[#141922]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
                Sentence-length burstiness
              </h2>
              <span className="font-mono-tabular text-xs text-[#6B7280] dark:text-[#94A3B8]">
                CV {localReport.burstinessCV.toFixed(2)} · σ {localReport.sentenceLengthStdDev}w
              </span>
            </div>
            <BurstinessChart
              primary={localReport.sentenceMetrics.slice(0, 60)}
              primaryLabel="Sentence length"
            />
          </section>
        </div>

        {/* Right: Multi-Signal Diagnostic Report */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 dark:border-[#1E2430] dark:bg-[#141922]">
            {localReport.wordCount === 0 ? (
              <div className="py-10 text-center">
                <p className="font-display text-lg font-medium text-[#111827] dark:text-white">
                  Ready to scan
                </p>
                <p className="mt-1 text-sm text-[#6B7280] dark:text-[#94A3B8]">
                  Upload a file or paste a passage to view instant stylometric scoring and deep linguistic checks.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
                      {isDeepFresh ? 'Deep linguistic scan' : 'Instant stylometric estimate'}
                    </p>
                    <h2 className={`mt-1 font-display text-3xl font-semibold tabular-nums ${rc.text}`}>
                      {activeHumanLikeness}% human-like
                    </h2>
                    <p className="mt-1 text-sm font-medium text-[#111827] dark:text-white">
                      {activeVerdict}
                      <span className="ml-2 font-mono-tabular text-xs font-normal text-[#6B7280] dark:text-[#94A3B8]">
                        ({activeAiRisk}% AI-pattern)
                      </span>
                    </p>
                  </div>
                  <div className="text-right font-mono-tabular text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    <div>Grade {localReport.fleschKincaidGrade}</div>
                    <div className="mt-0.5">Ease {localReport.fleschReadingEase}</div>
                  </div>
                </div>

                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E2430]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      activeAiRisk <= 32
                        ? 'bg-emerald-600'
                        : activeAiRisk <= 60
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                    }`}
                    style={{ width: `${activeHumanLikeness}%` }}
                  />
                </div>

                {isDeepFresh && (
                  <p className="mt-4 border-t border-[#F1F5F9] pt-3 text-sm leading-relaxed text-[#374151] dark:border-[#1E2430] dark:text-[#CBD5E1]">
                    {deepScan!.executiveSummary}
                  </p>
                )}

                {!isDeepFresh && (
                  <p className="mt-3 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    Tap <strong>Run Deep Scan</strong> above to add sentence-by-sentence AI pattern explanations and one-click rewrites.
                  </p>
                )}
              </>
            )}
          </section>

          {isDeepFresh && deepScan!.dimensions.length > 0 && (
            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 dark:border-[#1E2430] dark:bg-[#141922]">
              <h3 className="mb-3 text-sm font-semibold text-[#111827] dark:text-white">
                Deep scan dimensions
              </h3>
              <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E2430]">
                {deepScan!.dimensions.map((dim) => {
                  const dc = riskColorClasses(100 - dim.score);
                  return (
                    <div key={dim.label} className="py-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#111827] dark:text-white">
                          {dim.label}
                        </span>
                        <span className={`font-mono-tabular font-semibold ${dc.text}`}>
                          {dim.score}/100
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                        {dim.finding}
                      </p>
                    </div>
                  );
                })}
              </div>
              {deepScan!.topRecommendations.length > 0 && (
                <div className="mt-4 border-t border-[#E4E7EC] pt-3 dark:border-[#1E2430]">
                  <h4 className="mb-2 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">
                    Recommended edits
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                    {deepScan!.topRecommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {localReport.wordCount > 0 && (
            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 dark:border-[#1E2430] dark:bg-[#141922]">
              <h3 className="mb-3 text-sm font-semibold text-[#111827] dark:text-white">
                Sensitivity profiles (heuristic)
              </h3>
              <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E2430]">
                {localReport.profiles.map((p) => {
                  const prc = riskColorClasses(p.aiRisk);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#111827] dark:text-white">
                          {p.name}
                        </div>
                        <div className="truncate text-xs text-[#6B7280] dark:text-[#94A3B8]">
                          {p.subtitle}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`font-mono-tabular text-sm font-semibold ${prc.text}`}>
                          {p.aiRisk}% AI
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                          {prc.label}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {localReport.wordCount > 0 && (
            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 dark:border-[#1E2430] dark:bg-[#141922]">
              <h3 className="mb-3 text-sm font-semibold text-[#111827] dark:text-white">
                Stylometric signals
              </h3>
              <div className="space-y-3">
                {localReport.signals.map((sig) => (
                  <div key={sig.id}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#111827] dark:text-white">
                        {sig.label}
                      </span>
                      <span className="font-mono-tabular text-[#6B7280] dark:text-[#94A3B8]">
                        {sig.rawValue} ·{' '}
                        <span
                          className={
                            sig.status === 'strong'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : sig.status === 'moderate'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {sig.status === 'strong'
                            ? 'Healthy'
                            : sig.status === 'moderate'
                              ? 'Watch'
                              : 'Flagged'}
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E2430]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          sig.status === 'strong'
                            ? 'bg-emerald-600'
                            : sig.status === 'moderate'
                              ? 'bg-amber-500'
                              : 'bg-red-600'
                        }`}
                        style={{ width: `${sig.score}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                      {sig.detail}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {localReport.cliches.length > 0 && (
            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 dark:border-[#1E2430] dark:bg-[#141922]">
              <h3 className="mb-3 text-sm font-semibold text-[#111827] dark:text-white">
                Flagged stock phrases ({localReport.formulaicPhraseCount})
              </h3>
              <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E2430]">
                {localReport.cliches.slice(0, 12).map((hit) => (
                  <div key={hit.phrase} className="py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-medium text-red-700 dark:text-red-400">
                        “{hit.phrase}”
                      </span>
                      <span className="font-mono-tabular text-[#6B7280] dark:text-[#94A3B8]">
                        {hit.count}×
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#6B7280] dark:text-[#94A3B8]">
                      Try: {hit.suggestion}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
