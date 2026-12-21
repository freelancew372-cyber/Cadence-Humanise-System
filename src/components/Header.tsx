import { AppTab } from '../types';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onNewDraft: () => void;
  historyCount: number;
}

export function Header({ activeTab, onTabChange, onNewDraft }: HeaderProps) {
  const pageTitle: Record<AppTab, string> = {
    humanizer: 'Humanizer Studio',
    detector: 'AI Pattern Detector',
    history: 'Saved Drafts',
    desktop: 'Desktop & Deploy',
  };

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-sm lg:hidden dark:border-[#1E2430] dark:bg-[#11151C]/95">
      <div className="mx-auto flex h-full items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onTabChange('humanizer')}
          className="flex min-w-0 items-baseline gap-2.5 cursor-pointer"
        >
          <span className="font-display text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 dark:text-white">
            Cadence
          </span>
          <span className="hidden truncate text-xs text-[#6B7280] sm:inline dark:text-[#94A3B8]">
            {pageTitle[activeTab]}
          </span>
        </button>

        <button
          type="button"
          onClick={onNewDraft}
          className="min-h-[38px] rounded-lg bg-[#111827] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1F2937] whitespace-nowrap shrink-0 cursor-pointer dark:bg-[#F8FAFC] dark:text-[#0F172A] dark:hover:bg-[#E2E8F0]"
        >
          New Draft
        </button>
      </div>
    </header>
  );
}
