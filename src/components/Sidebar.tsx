import {
  PenLine,
  ShieldCheck,
  History,
  MonitorDown,
  Sun,
  Moon,
  Plus,
  FileText,
} from 'lucide-react';
import { AppTab, HistoryItem, UploadedDocMeta } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onNewDraft: () => void;
  history: HistoryItem[];
  onRestoreHistory: (item: HistoryItem) => void;
  activeWordCount: number;
  uploadedDoc: UploadedDocMeta | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function Sidebar({
  activeTab,
  onTabChange,
  onNewDraft,
  history,
  onRestoreHistory,
  activeWordCount,
  uploadedDoc,
  theme,
  onToggleTheme,
}: SidebarProps) {
  const navItems: { id: AppTab; label: string; Icon: typeof PenLine; count?: number }[] = [
    { id: 'humanizer', label: 'Humanizer', Icon: PenLine },
    { id: 'detector', label: 'Detector', Icon: ShieldCheck },
    { id: 'history', label: 'Saved Drafts', Icon: History, count: history.length },
    { id: 'desktop', label: 'Desktop & Deploy', Icon: MonitorDown },
  ];

  const recent = history.slice(0, 3);

  return (
    <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E4E7EC] lg:bg-white lg:dark:border-[#1E2430] lg:dark:bg-[#11151C]">
      <div className="sticky top-0 flex h-screen flex-col">
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-[#F1F5F9] px-5 dark:border-[#1E2430]">
          <button
            type="button"
            onClick={() => onTabChange('humanizer')}
            className="font-display text-2xl font-semibold tracking-tight text-[#111827] cursor-pointer dark:text-white"
          >
            Cadence
          </button>
        </div>

        {/* New Draft CTA */}
        <div className="px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={onNewDraft}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1F2937] cursor-pointer dark:bg-[#F8FAFC] dark:text-[#0F172A] dark:hover:bg-[#E2E8F0]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Draft
          </button>
        </div>

        {/* Primary Nav */}
        <nav aria-label="Workspace navigation" className="space-y-0.5 px-3 py-2">
          {navItems.map(({ id, label, Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-[#60A5FA]'
                    : 'text-[#4B5563] hover:bg-[#F8FAFC] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#181E2A] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.1 : 1.8} />
                  <span className="whitespace-nowrap">{label}</span>
                </span>
                {typeof count === 'number' && count > 0 && (
                  <span className="font-mono-tabular text-xs text-[#6B7280] dark:text-[#64748B]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active document summary */}
        <div className="mx-4 my-3 border-t border-[#F1F5F9] pt-4 dark:border-[#1E2430]">
          <p className="mb-1.5 text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
            Current document
          </p>
          <div className="flex items-start gap-2 text-xs text-[#111827] dark:text-[#E2E8F0]">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
            <div className="min-w-0">
              <p className="truncate font-medium">
                {uploadedDoc ? uploadedDoc.filename : 'Untitled draft'}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                {activeWordCount.toLocaleString()} words ·{' '}
                {Math.max(1, Math.ceil(activeWordCount / 420))} section
                {Math.ceil(activeWordCount / 420) > 1 ? 's' : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Recent Drafts Quick Jump */}
        {recent.length > 0 && (
          <div className="mx-4 mt-1 flex-1 overflow-y-auto border-t border-[#F1F5F9] pt-4 dark:border-[#1E2430]">
            <p className="mb-2 text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
              Recent drafts
            </p>
            <div className="space-y-1">
              {recent.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onRestoreHistory(item)}
                  className="block w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-[#F8FAFC] cursor-pointer dark:hover:bg-[#181E2A]"
                >
                  <p className="truncate text-xs font-medium text-[#374151] dark:text-[#CBD5E1]">
                    {item.title}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#6B7280] dark:text-[#64748B]">
                    {item.wordCount.toLocaleString()}w · {100 - item.outputAiRisk}% human
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-auto space-y-2 border-t border-[#F1F5F9] p-4 dark:border-[#1E2430]">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex w-full items-center justify-between rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-3 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] cursor-pointer dark:border-[#2A3242] dark:bg-[#161B26] dark:text-[#CBD5E1] dark:hover:bg-[#1E2534]"
          >
            <span>Appearance</span>
            <span className="inline-flex items-center gap-1.5">
              {theme === 'light' ? (
                <>
                  <Sun className="h-3.5 w-3.5" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
