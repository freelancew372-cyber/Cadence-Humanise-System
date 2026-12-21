import { PenLine, ShieldCheck, History, MonitorDown } from 'lucide-react';
import { AppTab } from '../types';

interface MobileNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  historyCount: number;
}

export function MobileNav({ activeTab, onTabChange, historyCount }: MobileNavProps) {
  const tabs: { id: AppTab; label: string; Icon: typeof PenLine }[] = [
    { id: 'humanizer', label: 'Humanize', Icon: PenLine },
    { id: 'detector', label: 'Detector', Icon: ShieldCheck },
    { id: 'history', label: historyCount > 0 ? `Drafts (${historyCount})` : 'Drafts', Icon: History },
    { id: 'desktop', label: 'Desktop', Icon: MonitorDown },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E4E7EC] bg-white/95 backdrop-blur-md lg:hidden dark:border-[#1E2430] dark:bg-[#11151C]/95"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid h-[58px] grid-cols-4">
        {tabs.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'text-[#6B7280] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.8} />
              <span className="text-[10.5px] font-medium whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
