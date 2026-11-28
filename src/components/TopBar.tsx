import { Plus } from 'lucide-react';

export type NavTab = 'overview' | 'movies' | 'tv' | 'watchlist' | 'stats';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddModal: () => void;
  releasedAlertCount?: number;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'movies', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'stats', label: 'Statistics' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenAddModal,
  releasedAlertCount = 0,
}: TopBarProps) {
  return (
    <header className="md:sticky md:top-0 z-30 bg-[#0C0E13]/95 backdrop-blur-md border-b border-[#1E2330] pt-[env(safe-area-inset-top)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="font-display text-xl font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
        >
          FrameLog
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const showCount =
              item.id === 'watchlist' && releasedAlertCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                  isActive
                    ? 'text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                <span>{item.label}</span>
                {showCount && (
                  <span
                    className="font-mono text-xs font-semibold text-emerald-400 tabular-nums"
                    aria-label={`${releasedAlertCount} released`}
                  >
                    {releasedAlertCount}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300 active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0E13]"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add Title</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-[#1A1F2B] px-4 flex items-center justify-between overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const showCount = item.id === 'watchlist' && releasedAlertCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2.5 px-2 text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
                isActive ? 'text-amber-400' : 'text-[#94A3B8]'
              }`}
            >
              <span>{item.label}</span>
              {showCount && (
                <span className="font-mono text-[11px] font-semibold text-emerald-400 tabular-nums">
                  {releasedAlertCount}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1 bottom-0 h-0.5 bg-amber-400"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
