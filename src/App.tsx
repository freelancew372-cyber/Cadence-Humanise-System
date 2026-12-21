import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppTab,
  DeepScanReport,
  DraftVersion,
  HistoryItem,
  HumanizeOptions,
  HumanizeResponse,
  ProcessingProgress,
  SentenceRevision,
  UploadedDocMeta,
  VoiceProfile,
} from './types';
import { SAMPLE_DRAFTS, analyzeStylometry, tokenizeWords } from './lib/stylometry';
import { chunkDocument } from './lib/chunking';
import {
  loadHistory,
  loadTheme,
  loadVoiceProfiles,
  saveHistory,
  saveTheme,
  saveVoiceProfiles,
} from './lib/storage';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HumanizerView, assembleOutput } from './components/HumanizerView';
import { DetectorView } from './components/DetectorView';
import { HistoryView } from './components/HistoryView';
import { DesktopDeployView } from './components/DesktopDeployView';

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('humanizer');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());

  // Humanizer state
  const [sourceText, setSourceText] = useState<string>(SAMPLE_DRAFTS[0].text);
  const [uploadedDoc, setUploadedDoc] = useState<UploadedDocMeta | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  const [versions, setVersions] = useState<DraftVersion[]>([]);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [sentences, setSentences] = useState<SentenceRevision[]>([]);
  const [editorialSummary, setEditorialSummary] = useState<string>('');
  const [draftTitle, setDraftTitle] = useState<string>('');

  const [options, setOptions] = useState<HumanizeOptions>({
    depth: 'deep',
    tone: 'natural',
    readability: 'standard',
    freezeTerms: '',
    voiceSample: '',
    autoPolish: true,
  });

  const [voiceProfiles, setVoiceProfiles] = useState<VoiceProfile[]>(() => loadVoiceProfiles());
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [progress, setProgress] = useState<ProcessingProgress | null>(null);
  const [humanizeError, setHumanizeError] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Detector state
  const [detectorText, setDetectorText] = useState<string>(SAMPLE_DRAFTS[0].text);
  const [detectorDoc, setDetectorDoc] = useState<UploadedDocMeta | null>(null);
  const [isUploadingDetectorDoc, setIsUploadingDetectorDoc] = useState(false);
  const [deepScan, setDeepScan] = useState<DeepScanReport | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);

  // History
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const activeWordCount = useMemo(
    () => tokenizeWords(sourceText).length,
    [sourceText]
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveVoiceProfiles(voiceProfiles);
  }, [voiceProfiles]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleNewDraft = () => {
    abortRef.current?.abort();
    setIsHumanizing(false);
    setSourceText('');
    setUploadedDoc(null);
    setSentences([]);
    setVersions([]);
    setActiveVersionId(null);
    setEditorialSummary('');
    setDraftTitle('');
    setHumanizeError(null);
    setProgress(null);
    setActiveTab('humanizer');
    notify('Started a fresh draft');
  };

  const pushHistory = (item: HistoryItem) => {
    setHistory((prev) => [item, ...prev].slice(0, 50));
  };

  const parseFile = async (file: File): Promise<{ text: string; meta: UploadedDocMeta }> => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.markdown')) {
      const text = (await file.text()).replace(/\r\n/g, '\n').trim();
      if (!text) throw new Error('This file appears to be empty.');
      const stats = analyzeStylometry(text);
      return {
        text,
        meta: {
          filename: file.name,
          extension: lower.split('.').pop() || 'txt',
          wordCount: stats.wordCount,
          paragraphCount: stats.paragraphCount,
        },
      };
    }

    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/parse-document', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Could not read this document.');
    }
    return {
      text: data.text,
      meta: {
        filename: data.filename,
        extension: data.extension,
        wordCount: data.wordCount,
        paragraphCount: data.paragraphCount,
        pageCount: data.pageCount,
      },
    };
  };

  const handleUploadHumanizerDoc = async (file: File) => {
    setIsUploadingDoc(true);
    setHumanizeError(null);
    try {
      const { text, meta } = await parseFile(file);
      setSourceText(text);
      setUploadedDoc(meta);
      setDraftTitle(meta.filename.replace(/\.[^.]+$/, ''));
      setSentences([]);
      setVersions([]);
      setActiveVersionId(null);
      setEditorialSummary('');
      notify(`Loaded ${meta.filename} (${meta.wordCount.toLocaleString()} words)`);
    } catch (err) {
      setHumanizeError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleUploadDetectorDoc = async (file: File) => {
    setIsUploadingDetectorDoc(true);
    setDetectError(null);
    try {
      const { text, meta } = await parseFile(file);
      setDetectorText(text);
      setDetectorDoc(meta);
      setDeepScan(null);
      notify(`Loaded ${meta.filename} for scanning (${meta.wordCount.toLocaleString()} words)`);
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsUploadingDetectorDoc(false);
    }
  };

  const mapChunkResponse = (
    payload: HumanizeResponse,
    paragraphOffset: number,
    chunkIdx: number
  ): SentenceRevision[] => {
    return (payload.sentences || []).map((s, idx) => {
      const cleanPrimary = s.primary?.trim() || s.original?.trim() || '';
      const alts = (s.alternatives || [])
        .map((a) => a.trim())
        .filter((a) => a && a !== cleanPrimary);
      return {
        id: makeId(`c${chunkIdx}_s${idx}`),
        paragraphIndex:
          paragraphOffset + (typeof s.paragraphIndex === 'number' ? s.paragraphIndex : 0),
        original: s.original || cleanPrimary,
        selected: cleanPrimary,
        selectedVariantIndex: 0,
        variants: [cleanPrimary, ...alts],
        changeNote: s.changeNote || 'Refined phrasing and rhythm',
        preservedTerms: Array.isArray(s.preservedTerms) ? s.preservedTerms : [],
      };
    });
  };

  const handleCancelHumanize = () => {
    abortRef.current?.abort();
    setIsHumanizing(false);
    setProgress(null);
    notify('Stopped rewriting — completed sections are kept');
  };

  const handleHumanize = async (mode: 'fresh' | 'flagged' | 'newVersion' = 'fresh') => {
    const currentOutput = assembleOutput(sentences);
    const inputToProcess = mode === 'flagged' && currentOutput ? currentOutput : sourceText;
    if (inputToProcess.trim().length < 10) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsHumanizing(true);
    setHumanizeError(null);

    const chunks = chunkDocument(inputToProcess, 420);
    const totalWords = chunks.reduce((sum, c) => sum + c.wordCount, 0);

    setProgress({
      currentChunk: 1,
      totalChunks: chunks.length,
      wordsProcessed: 0,
      totalWords,
      phase: 'rewriting',
      startedAt: Date.now(),
    });

    if (mode !== 'flagged') {
      setSentences([]);
      setEditorialSummary('');
    }

    try {
      const accumulated: SentenceRevision[] = [];
      let latestTitle = uploadedDoc?.filename
        ? uploadedDoc.filename.replace(/\.[^.]+$/, '')
        : draftTitle || 'Revised Document';
      let combinedSummary = '';
      let wordsDone = 0;

      for (let i = 0; i < chunks.length; i++) {
        if (controller.signal.aborted) break;
        const chunk = chunks[i];

        setProgress({
          currentChunk: i + 1,
          totalChunks: chunks.length,
          wordsProcessed: wordsDone,
          totalWords,
          phase: 'rewriting',
          startedAt: Date.now(),
        });

        const flaggedSentences =
          mode === 'flagged'
            ? analyzeStylometry(chunk.text)
                .sentenceMetrics.filter((m) => m.riskLabel !== 'low')
                .map((m) => m.text)
            : undefined;

        // Skip API call on already-natural chunks during targeted Polish Flagged pass
        if (mode === 'flagged' && (!flaggedSentences || flaggedSentences.length === 0)) {
          const existingChunk = sentences.filter(
            (s) =>
              s.paragraphIndex >= chunk.paragraphOffset &&
              s.paragraphIndex < chunk.paragraphOffset + chunk.paragraphCount
          );
          if (existingChunk.length > 0) {
            accumulated.push(...existingChunk);
            wordsDone += chunk.wordCount;
            setSentences([...accumulated]);
            continue;
          }
        }

        const res = await fetch('/api/humanize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            text: chunk.text,
            depth: mode === 'flagged' ? 'deep' : options.depth,
            tone: options.tone,
            readability: options.readability,
            freezeTerms: options.freezeTerms,
            voiceSample: options.voiceSample,
            targetFlaggedOnly: mode === 'flagged',
            flaggedSentences,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `Section ${i + 1} failed to rewrite.`);
        }

        const payload = data as HumanizeResponse;
        if (i === 0 && !uploadedDoc && payload.title) {
          latestTitle = payload.title;
        }
        if (i === 0 && payload.editorialSummary) {
          combinedSummary = payload.editorialSummary;
        }

        let chunkSentences = mapChunkResponse(payload, chunk.paragraphOffset, i);

        // Optional Auto-Polish pass for stubborn high-risk sentences inside this chunk
        if (options.autoPolish && mode !== 'flagged' && !controller.signal.aborted) {
          const chunkText = assembleOutput(chunkSentences);
          const chunkReport = analyzeStylometry(chunkText);
          const stubborn = chunkReport.sentenceMetrics.filter((m) => m.riskScore >= 58);

          if (stubborn.length > 0 && stubborn.length <= 12) {
            setProgress({
              currentChunk: i + 1,
              totalChunks: chunks.length,
              wordsProcessed: wordsDone,
              totalWords,
              phase: 'auto-polishing',
              startedAt: Date.now(),
            });

            try {
              const polishRes = await fetch('/api/humanize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  text: chunkText,
                  depth: 'deep',
                  tone: options.tone,
                  readability: options.readability,
                  freezeTerms: options.freezeTerms,
                  voiceSample: options.voiceSample,
                  targetFlaggedOnly: true,
                  flaggedSentences: stubborn.map((s) => s.text),
                }),
              });
              if (polishRes.ok) {
                const polishData = (await polishRes.json()) as HumanizeResponse;
                const polishedMapped = mapChunkResponse(polishData, chunk.paragraphOffset, i);
                if (polishedMapped.length > 0) {
                  const beforeRisk = chunkReport.overallAiRisk;
                  const afterRisk = analyzeStylometry(assembleOutput(polishedMapped)).overallAiRisk;
                  if (afterRisk <= beforeRisk) {
                    chunkSentences = polishedMapped;
                  }
                }
              }
            } catch {
              // Keep pass 1 chunk if polish pass fails transiently
            }
          }
        }

        accumulated.push(...chunkSentences);
        wordsDone += chunk.wordCount;
        setSentences([...accumulated]);
      }

      if (controller.signal.aborted || accumulated.length === 0) {
        return;
      }

      setDraftTitle(latestTitle);
      const finalSummary =
        chunks.length > 1
          ? `Processed ${chunks.length} sections (${totalWords.toLocaleString()} words). ${combinedSummary}`
          : combinedSummary;
      setEditorialSummary(finalSummary);

      const newVersion: DraftVersion = {
        id: makeId('ver'),
        label: mode === 'newVersion' ? `Draft ${versions.length + 1}` : mode === 'flagged' ? 'Polished' : 'Draft 1',
        createdAt: Date.now(),
        sentences: accumulated,
        editorialSummary: finalSummary,
      };

      if (mode === 'newVersion') {
        const nextVersions = [...versions, newVersion].slice(0, 3);
        setVersions(nextVersions);
        setActiveVersionId(newVersion.id);
      } else if (mode === 'flagged') {
        const nextLabel = `Draft ${Math.min(3, versions.length + 1)}`;
        const polishedVer = { ...newVersion, label: nextLabel };
        const nextVersions =
          versions.length >= 3 ? [...versions.slice(0, 2), polishedVer] : [...versions, polishedVer];
        setVersions(nextVersions);
        setActiveVersionId(polishedVer.id);
      } else {
        setVersions([newVersion]);
        setActiveVersionId(newVersion.id);
      }

      const assembled = assembleOutput(accumulated);
      const srcStats = analyzeStylometry(sourceText);
      const outStats = analyzeStylometry(assembled);

      pushHistory({
        id: makeId('hist'),
        title: latestTitle,
        createdAt: Date.now(),
        mode: 'humanized',
        tone: options.tone,
        depth: options.depth,
        readability: options.readability,
        sourceFilename: uploadedDoc?.filename,
        sourceText,
        outputText: assembled,
        sentences: accumulated,
        sourceAiRisk: srcStats.overallAiRisk,
        outputAiRisk: outStats.overallAiRisk,
        wordCount: outStats.wordCount,
        editorialSummary: finalSummary,
      });

      notify(
        mode === 'flagged'
          ? 'Polished flagged lines'
          : `Finished ${outStats.wordCount.toLocaleString()} words — ready to download`
      );
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setHumanizeError(
        err instanceof Error ? err.message : 'Something went wrong while humanizing.'
      );
    } finally {
      setIsHumanizing(false);
      setProgress(null);
    }
  };

  const handleSelectVersion = (id: string) => {
    const found = versions.find((v) => v.id === id);
    if (!found) return;
    setActiveVersionId(found.id);
    setSentences(found.sentences);
    setEditorialSummary(found.editorialSummary);
  };

  const handleUpdateSentence = (
    id: string,
    updater: (prev: SentenceRevision) => SentenceRevision
  ) => {
    setSentences((prev) => {
      const next = prev.map((s) => (s.id === id ? updater(s) : s));
      if (activeVersionId) {
        setVersions((vs) =>
          vs.map((v) => (v.id === activeVersionId ? { ...v, sentences: next } : v))
        );
      }
      return next;
    });
  };

  const handleRegenerateSentence = async (sentence: SentenceRevision) => {
    setRegeneratingId(sentence.id);
    try {
      const context = sentences
        .filter((s) => s.paragraphIndex === sentence.paragraphIndex)
        .map((s) => s.selected)
        .join(' ');

      const res = await fetch('/api/rewrite-sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence: sentence.original,
          surroundingContext: context,
          tone: options.tone,
          depth: options.depth,
          freezeTerms: options.freezeTerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not regenerate sentence options.');
      const newAlts = Array.isArray(data.alternatives)
        ? data.alternatives.map((a: string) => a.trim()).filter(Boolean)
        : [];
      if (newAlts.length === 0) throw new Error('No alternatives were returned.');

      handleUpdateSentence(sentence.id, (prev) => ({
        ...prev,
        variants: newAlts,
        selected: newAlts[0],
        selectedVariantIndex: 0,
        changeNote: data.changeNote || prev.changeNote,
      }));
      notify('Generated 3 fresh options');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to generate new options');
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleSaveVoiceProfile = (name: string) => {
    const profile: VoiceProfile = {
      id: makeId('vp'),
      name,
      tone: options.tone,
      depth: options.depth,
      readability: options.readability,
      freezeTerms: options.freezeTerms,
      voiceSample: options.voiceSample,
    };
    setVoiceProfiles((prev) => [profile, ...prev].slice(0, 20));
    notify(`Saved preset "${name}"`);
  };

  const handleApplyVoiceProfile = (profile: VoiceProfile) => {
    setOptions((prev) => ({
      ...prev,
      tone: profile.tone,
      depth: profile.depth,
      readability: profile.readability,
      freezeTerms: profile.freezeTerms,
      voiceSample: profile.voiceSample,
    }));
    notify(`Applied preset "${profile.name}"`);
  };

  const handleDeleteVoiceProfile = (id: string) => {
    setVoiceProfiles((prev) => prev.filter((p) => p.id !== id));
    notify('Deleted preset');
  };

  const handleRunDeepScan = async () => {
    if (detectorText.trim().length < 20) return;
    setIsScanning(true);
    setDetectError(null);

    const truncated = detectorText.length > 30000;
    const scanPayload = truncated ? detectorText.slice(0, 30000) : detectorText;
    if (truncated) {
      notify('Deep scanning the first ~4,800 words (local scan covers the full file)');
    }

    try {
      const res = await fetch('/api/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: scanPayload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Deep scan failed.');

      const overallAiRisk = Math.max(0, Math.min(100, Number(data.overallAiRisk) || 0));
      const report: DeepScanReport = {
        overallAiRisk,
        humanLikeness: 100 - overallAiRisk,
        verdict:
          data.verdict ||
          (overallAiRisk <= 32 ? 'Mostly Human' : overallAiRisk <= 60 ? 'Mixed Signals' : 'Likely AI-Patterned'),
        executiveSummary: data.executiveSummary || '',
        dimensions: Array.isArray(data.dimensions) ? data.dimensions : [],
        flaggedSentences: Array.isArray(data.flaggedSentences) ? data.flaggedSentences : [],
        topRecommendations: Array.isArray(data.topRecommendations) ? data.topRecommendations : [],
        scannedText: detectorText,
        scannedAt: Date.now(),
      };
      setDeepScan(report);

      const localStats = analyzeStylometry(detectorText);
      const snippetTitle = detectorDoc?.filename
        ? detectorDoc.filename.replace(/\.[^.]+$/, '')
        : `${detectorText.trim().split(/\s+/).slice(0, 6).join(' ')}${localStats.wordCount > 6 ? '…' : ''}`;
      pushHistory({
        id: makeId('scan'),
        title: snippetTitle,
        createdAt: Date.now(),
        mode: 'scanned',
        sourceFilename: detectorDoc?.filename,
        sourceText: detectorText,
        outputText: '',
        sourceAiRisk: overallAiRisk,
        outputAiRisk: overallAiRisk,
        wordCount: localStats.wordCount,
      });

      notify('Deep linguistic scan finished');
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Scan failed.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSendToDetector = (text: string) => {
    setDetectorText(text);
    setDetectorDoc(uploadedDoc);
    setDeepScan(null);
    setDetectError(null);
    setActiveTab('detector');
  };

  const handleSendToHumanizer = (text: string) => {
    setSourceText(text);
    setUploadedDoc(detectorDoc);
    setSentences([]);
    setVersions([]);
    setActiveVersionId(null);
    setEditorialSummary('');
    setDraftTitle(detectorDoc?.filename ? detectorDoc.filename.replace(/\.[^.]+$/, '') : '');
    setActiveTab('humanizer');
  };

  const handleRestoreFromHistory = (item: HistoryItem) => {
    if (item.mode === 'humanized') {
      setSourceText(item.sourceText);
      setUploadedDoc(null);
      setSentences(item.sentences || []);
      if (item.sentences?.length) {
        const ver: DraftVersion = {
          id: makeId('ver'),
          label: 'Draft 1',
          createdAt: item.createdAt,
          sentences: item.sentences,
          editorialSummary: item.editorialSummary || '',
        };
        setVersions([ver]);
        setActiveVersionId(ver.id);
      } else {
        setVersions([]);
        setActiveVersionId(null);
      }
      setDraftTitle(item.title);
      setEditorialSummary(item.editorialSummary || '');
      if (item.tone) setOptions((prev) => ({ ...prev, tone: item.tone! }));
      if (item.depth) setOptions((prev) => ({ ...prev, depth: item.depth! }));
      if (item.readability) setOptions((prev) => ({ ...prev, readability: item.readability! }));
      setActiveTab('humanizer');
    } else {
      setDetectorText(item.sourceText);
      setDeepScan(null);
      setActiveTab('detector');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F6F7F9] text-[#111827] dark:bg-[#0D1016] dark:text-[#F1F5F9]">
      {/* Desktop Workspace Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onNewDraft={handleNewDraft}
        history={history}
        onRestoreHistory={handleRestoreFromHistory}
        activeWordCount={activeWordCount}
        uploadedDoc={uploadedDoc}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onNewDraft={handleNewDraft}
          historyCount={history.length}
        />

        <main className="flex-1">
          {activeTab === 'humanizer' && (
            <HumanizerView
              sourceText={sourceText}
              onSourceChange={(val) => {
                setSourceText(val);
                if (!val.trim()) {
                  setUploadedDoc(null);
                  setSentences([]);
                  setVersions([]);
                  setActiveVersionId(null);
                  setEditorialSummary('');
                  setDraftTitle('');
                }
              }}
              uploadedDoc={uploadedDoc}
              isUploadingDoc={isUploadingDoc}
              onUploadFile={handleUploadHumanizerDoc}
              onClearUploadedDoc={() => setUploadedDoc(null)}
              sentences={sentences}
              versions={versions}
              activeVersionId={activeVersionId}
              onSelectVersion={handleSelectVersion}
              editorialSummary={editorialSummary}
              draftTitle={draftTitle}
              options={options}
              onOptionsChange={setOptions}
              voiceProfiles={voiceProfiles}
              onSaveVoiceProfile={handleSaveVoiceProfile}
              onApplyVoiceProfile={handleApplyVoiceProfile}
              onDeleteVoiceProfile={handleDeleteVoiceProfile}
              isLoading={isHumanizing}
              progress={progress}
              onCancelHumanize={handleCancelHumanize}
              error={humanizeError}
              onDismissError={() => setHumanizeError(null)}
              onHumanize={handleHumanize}
              onUpdateSentence={handleUpdateSentence}
              onRegenerateSentence={handleRegenerateSentence}
              regeneratingId={regeneratingId}
              onSendToDetector={handleSendToDetector}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onNotify={notify}
            />
          )}

          {activeTab === 'detector' && (
            <DetectorView
              text={detectorText}
              onTextChange={(val) => {
                setDetectorText(val);
                if (!val.trim()) setDetectorDoc(null);
              }}
              uploadedDoc={detectorDoc}
              isUploadingDoc={isUploadingDetectorDoc}
              onUploadFile={handleUploadDetectorDoc}
              onClearUploadedDoc={() => setDetectorDoc(null)}
              deepScan={deepScan}
              isScanning={isScanning}
              error={detectError}
              onDismissError={() => setDetectError(null)}
              onRunDeepScan={handleRunDeepScan}
              onSendToHumanizer={handleSendToHumanizer}
              onNotify={notify}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              items={history}
              onRestoreToHumanizer={handleRestoreFromHistory}
              onSendToDetector={handleSendToDetector}
              onDelete={(id) => {
                setHistory((prev) => prev.filter((item) => item.id !== id));
                notify('Removed draft from history');
              }}
              onClearAll={() => {
                setHistory([]);
                notify('Cleared saved history');
              }}
            />
          )}

          {activeTab === 'desktop' && <DesktopDeployView onNotify={notify} />}
        </main>

        <footer className="hidden border-t border-[#E4E7EC] bg-white py-3.5 lg:block dark:border-[#1E2430] dark:bg-[#11151C]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-8 text-xs text-[#6B7280] dark:text-[#94A3B8]">
            <span>Cadence · Document humanizer &amp; pattern analysis</span>
            <span>
              Heuristic linguistic estimates for editing guidance — not affiliated with Turnitin, Originality.ai, or GPTZero.
            </span>
          </div>
        </footer>
      </div>

      <MobileNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        historyCount={history.length}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 truncate rounded-lg bg-[#111827] px-4 py-2 text-xs font-medium text-white shadow-lg lg:bottom-5 dark:bg-[#F8FAFC] dark:text-[#0F172A]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
