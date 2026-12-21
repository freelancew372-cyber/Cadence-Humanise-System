import { useMemo, useState } from 'react';
import { Search, Trash2, ArrowUpRight, ShieldCheck, Download } from 'lucide-react';
import { HistoryItem } from '../types';
import { riskColorClasses } from '../lib/stylometry';
import { exportAsDocx } from '../lib/documentExport';

interface HistoryViewProps {
  items: HistoryItem[];
  onRestoreToHumanizer: (item: HistoryItem) => void;
  onSendToDetector: (text: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  items,
  onRestoreToHumanizer,
  onSendToDetector,
  onDelete,
  onClearAll,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'humanized' | 'scanned'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.mode !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.sourceText.toLowerCase().includes(q) ||
        item.outputText.toLowerCase().includes(q)
      );
    });
  }, [items, query, filter]);

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div className="mx-auto max-w-[1180px] px-4 pt-5 pb-24 sm:px-6 md:pb-10 lg:px-8 lg:pt-7">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] sm:text-[28px] dark:text-white">
            Saved Drafts
          </h1>
          <p className="mt-1 text-sm text-[#6B7280] dark:text-[#94A3B8]">
            Stored locally in your browser. Restore any revision to continue swapping sentences or run a fresh scan.
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-medium text-[#6B7280] transition-colors hover:text-red-700 cursor-pointer dark:text-[#94A3B8] dark:hover:text-red-400"
          >
            Clear All History
          </button>
        )}
      </div>

      {items.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles or text..."
              className="w-full rounded-lg border border-[#E4E7EC] bg-white py-2 pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:outline-none dark:border-[#1E2430] dark:bg-[#141922] dark:text-white dark:placeholder:text-[#64748B]"
            />
          </div>

          <div className="flex items-center rounded-lg bg-[#E9EDF2] p-0.5 dark:bg-[#141922]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'humanized', label: 'Humanized' },
                { id: 'scanned', label: 'Scanned' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-[#1E2534] dark:text-white'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-16 text-center dark:border-[#1E2430] dark:bg-[#141922]">
          <p className="font-display text-lg font-medium text-[#111827] dark:text-white">
            No saved drafts yet
          </p>
          <p className="mt-1.5 text-sm text-[#6B7280] dark:text-[#94A3B8]">
            Humanize a draft or run a Deep Scan and it will be saved here automatically.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-12 text-center text-sm text-[#6B7280] dark:border-[#1E2430] dark:bg-[#141922] dark:text-[#94A3B8]">
          No drafts match your search or filter.
        </div>
      ) : (
        <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-xl border border-[#E4E7EC] bg-white dark:divide-[#1E2430] dark:border-[#1E2430] dark:bg-[#141922]">
          {filtered.map((item) => {
            const outRC = riskColorClasses(item.outputAiRisk);
            const improvement = item.sourceAiRisk - item.outputAiRisk;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#F9FAFB] sm:flex-row sm:items-center dark:hover:bg-[#181E2A]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    <span className="capitalize">{item.mode}</span>
                    {item.tone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{item.tone}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{item.wordCount} words</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{formatDate(item.createdAt)}</span>
                  </div>
                  <h2 className="mt-1 truncate text-base font-semibold text-[#111827] dark:text-white">
                    {item.title}
                  </h2>
                  <p className="mt-1 line-clamp-1 text-sm text-[#4B5563] dark:text-[#94A3B8]">
                    {item.outputText || item.sourceText}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  <div className="text-right font-mono-tabular">
                    <div className={`text-sm font-semibold ${outRC.text}`}>
                      {100 - item.outputAiRisk}% human
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                      {item.mode === 'humanized' && improvement > 0
                        ? `was ${100 - item.sourceAiRisk}%`
                        : outRC.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRestoreToHumanizer(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#94A3B8] whitespace-nowrap cursor-pointer dark:border-[#2A3242] dark:bg-[#161B26] dark:text-white dark:hover:bg-[#1E2534]"
                    >
                      Open
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    {item.mode === 'humanized' && item.outputText && (
                      <button
                        type="button"
                        onClick={() => void exportAsDocx(item.title, item.outputText)}
                        aria-label="Download DOCX"
                        title="Download DOCX"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white text-[#4B5563] transition-colors hover:text-[#1D4ED8] cursor-pointer dark:border-[#2A3242] dark:bg-[#161B26] dark:text-[#94A3B8] dark:hover:text-[#60A5FA]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSendToDetector(item.outputText || item.sourceText)}
                      aria-label="Scan this draft"
                      title="Scan this draft"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white text-[#4B5563] transition-colors hover:text-[#1D4ED8] cursor-pointer dark:border-[#2A3242] dark:bg-[#161B26] dark:text-[#94A3B8] dark:hover:text-[#60A5FA]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="Delete draft"
                      title="Delete draft"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer dark:text-[#94A3B8] dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
