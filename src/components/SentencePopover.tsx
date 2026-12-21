import { useState, useEffect } from 'react';
import { RefreshCw, Check, RotateCcw, X, Pencil } from 'lucide-react';
import { SentenceRevision } from '../types';
import { riskColorClasses, scoreSentenceQuick } from '../lib/stylometry';

interface SentencePopoverProps {
  sentence: SentenceRevision;
  index: number;
  total: number;
  isRegenerating: boolean;
  onSelectVariant: (variantIndex: number, text: string) => void;
  onRevertOriginal: () => void;
  onCustomEdit: (text: string) => void;
  onRegenerate: () => void;
  onClose: () => void;
}

export function SentencePopover({
  sentence,
  index,
  total,
  isRegenerating,
  onSelectVariant,
  onRevertOriginal,
  onCustomEdit,
  onRegenerate,
  onClose,
}: SentencePopoverProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(sentence.selected);

  useEffect(() => {
    setDraft(sentence.selected);
    setEditing(false);
  }, [sentence.id, sentence.selected]);

  const riskScore = (txt: string) => scoreSentenceQuick(txt);

  return (
    <div
      role="region"
      aria-label={`Alternatives for sentence ${index + 1}`}
      className="border-t border-[#E4E7EC] bg-[#F9FAFB] px-5 py-4 dark:border-[#1E2430] dark:bg-[#0F131A]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
          <span className="font-mono-tabular font-semibold text-[#111827] dark:text-white">
            Sentence {index + 1} of {total}
          </span>
          <span aria-hidden="true">·</span>
          <span>{sentence.changeNote}</span>
          {sentence.preservedTerms.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Kept: {sentence.preservedTerms.join(', ')}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isRegenerating}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#CBD5E1] hover:text-[#111827] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2A3242] dark:bg-[#161B26] dark:text-[#E2E8F0] dark:hover:bg-[#1E2534]"
          >
            <RefreshCw className={`h-3 w-3 ${isRegenerating ? 'animate-spin' : ''}`} />
            {isRegenerating ? 'Rewriting…' : 'New Options'}
          </button>
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#CBD5E1] hover:text-[#111827] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2A3242] dark:bg-[#161B26] dark:text-[#E2E8F0] dark:hover:bg-[#1E2534]"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sentence switcher"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-[#E5E7EB] hover:text-[#111827] cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E2430] dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="w-full resize-none rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm leading-relaxed text-[#111827] focus:border-[#1D4ED8] focus:outline-none dark:border-[#334155] dark:bg-[#161B26] dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(sentence.selected);
                setEditing(false);
              }}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer dark:text-[#94A3B8] dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (draft.trim()) {
                  onCustomEdit(draft.trim());
                  setEditing(false);
                }
              }}
              className="rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Apply Edit
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          {sentence.variants.map((variant, vIdx) => {
            const isSelected = sentence.selectedVariantIndex === vIdx;
            const r = riskScore(variant);
            const rc = riskColorClasses(r);
            return (
              <button
                key={vIdx}
                type="button"
                onClick={() => onSelectVariant(vIdx, variant)}
                className={`group flex w-full items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#1D4ED8] bg-white text-[#111827] dark:border-[#3B82F6] dark:bg-[#161B26] dark:text-white'
                    : 'border-[#E4E7EC] bg-white text-[#374151] hover:border-[#94A3B8] dark:border-[#1E2430] dark:bg-[#141922] dark:text-[#CBD5E1] dark:hover:border-[#475569]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2 text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                    <span className="font-medium text-[#374151] dark:text-[#E2E8F0]">
                      {vIdx === 0 ? 'Primary Draft' : `Alternative ${vIdx}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{variant.trim().split(/\s+/).length} words</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-mono-tabular font-medium ${rc.text}`}>
                      {rc.label} ({100 - r}%)
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed">{variant}</p>
                </div>
                <span
                  className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    isSelected
                      ? 'bg-[#1D4ED8] text-white dark:bg-[#3B82F6]'
                      : 'text-transparent group-hover:text-[#94A3B8]'
                  }`}
                >
                  <Check className="h-3 w-3" />
                </span>
              </button>
            );
          })}

          <div className="flex items-start justify-between gap-3 rounded-lg border border-dashed border-[#D1D5DB] px-3.5 py-2 text-xs text-[#6B7280] dark:border-[#2A3242] dark:text-[#94A3B8]">
            <div className="min-w-0 flex-1">
              <span className="font-medium text-[#4B5563] dark:text-[#CBD5E1]">Original: </span>
              <span>{sentence.original}</span>
            </div>
            <button
              type="button"
              onClick={onRevertOriginal}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-[#4B5563] transition-colors hover:text-[#111827] whitespace-nowrap cursor-pointer dark:text-[#94A3B8] dark:hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Restore
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
