import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { DiscoverUpcomingItem, WatchlistItem } from '../types.ts';
import { fetchDiscoverUpcoming } from '../utils/mediaApi.ts';
import { formatReleaseLabel } from '../utils/storage.ts';
import { PosterImage } from './PosterImage.tsx';

interface WatchlistViewProps {
  watchlist: WatchlistItem[];
  watchlistExternalIds: Set<string>;
  releaseAlertsEnabled: boolean;
  onToggleReleaseAlerts: (enabled: boolean) => void;
  onUpdateReleaseDate: (id: string, releaseDate: string) => void;
  onMoveToLibrary: (item: WatchlistItem) => Promise<void>;
  onRemoveWatchlistItem: (id: string) => void;
  onAddDiscoveredToWatchlist: (item: DiscoverUpcomingItem) => void;
  onOpenAddModal: () => void;
}

type WatchlistFilter = 'all' | 'released' | 'movie' | 'tv' | 'soon';

export function WatchlistView({
  watchlist,
  watchlistExternalIds,
  releaseAlertsEnabled,
  onToggleReleaseAlerts,
  onUpdateReleaseDate,
  onMoveToLibrary,
  onRemoveWatchlistItem,
  onAddDiscoveredToWatchlist,
  onOpenAddModal,
}: WatchlistViewProps) {
  const [filter, setFilter] = useState<WatchlistFilter>('all');
  const [movingId, setMovingId] = useState<string | null>(null);
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [draftDate, setDraftDate] = useState('');

  const [discoverItems, setDiscoverItems] = useState<DiscoverUpcomingItem[]>(
    [],
  );
  const [isLoadingDiscover, setIsLoadingDiscover] = useState(true);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const loadDiscover = async () => {
    setIsLoadingDiscover(true);
    setDiscoverError(null);
    try {
      const items = await fetchDiscoverUpcoming();
      setDiscoverItems(items);
    } catch {
      setDiscoverError('Unable to load upcoming releases from public feeds.');
    } finally {
      setIsLoadingDiscover(false);
    }
  };

  useEffect(() => {
    loadDiscover();
  }, []);

  const releasedItems = useMemo(
    () =>
      watchlist.filter((item) => formatReleaseLabel(item.releaseDate).isReleased),
    [watchlist],
  );

  const filteredWatchlist = useMemo(() => {
    return [...watchlist]
      .filter((item) => {
        if (filter === 'released') {
          return formatReleaseLabel(item.releaseDate).isReleased;
        }
        if (filter === 'movie' && item.mediaType !== 'movie') return false;
        if (filter === 'tv' && item.mediaType !== 'tv') return false;
        if (filter === 'soon') {
          const info = formatReleaseLabel(item.releaseDate);
          if (!info.isSoon) return false;
        }
        return true;
      })
      .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  }, [watchlist, filter]);

  const handleMove = async (item: WatchlistItem) => {
    setMovingId(item.id);
    try {
      await onMoveToLibrary(item);
    } finally {
      setMovingId(null);
    }
  };

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
              Upcoming Watchlist
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1 tabular-nums">
              Track upcoming movies and TV premieres, then move them straight into
              your library when they release.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={releaseAlertsEnabled}
              onClick={() => onToggleReleaseAlerts(!releaseAlertsEnabled)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                releaseAlertsEnabled
                  ? 'bg-[#17211E] border-emerald-500/40 text-emerald-300 hover:bg-[#1B2925]'
                  : 'bg-[#131720] border-[#232938] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1A202C]'
              }`}
            >
              {releaseAlertsEnabled ? (
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                Release Alerts: {releaseAlertsEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Upcoming Release</span>
            </button>
          </div>
        </div>

        {releaseAlertsEnabled && releasedItems.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <BellRing
                className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  {releasedItems.length === 1
                    ? `${releasedItems[0].title} is released and ready to watch.`
                    : `${releasedItems.length} watchlisted titles are released and ready to watch.`}
                </p>
                <p className="text-xs text-[#CBD5E1] mt-0.5">
                  Move released titles into your library to start logging or
                  checking off episodes.
                </p>
              </div>
            </div>
            {filter !== 'released' && (
              <button
                type="button"
                onClick={() => setFilter('released')}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-500 text-[#0C0E13] hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Show Released ({releasedItems.length})
              </button>
            )}
          </div>
        )}

        <div
          className="inline-flex items-center p-1 bg-[#131720] border border-[#232938] rounded-lg overflow-x-auto max-w-full"
          role="group"
          aria-label="Filter upcoming watchlist"
        >
          {(
            [
              { id: 'all', label: 'All Upcoming' },
              { id: 'released', label: `Released (${releasedItems.length})` },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'TV Shows' },
              { id: 'soon', label: 'Within 30 Days' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filter === tab.id
                  ? 'bg-[#1F2636] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {watchlist.length === 0 ? (
          <div className="p-10 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-3">
            <Calendar
              className="w-8 h-8 text-[#64748B] mx-auto"
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              No upcoming releases tracked yet
            </h2>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
              Add upcoming movies or shows below from live public catalogs, or
              search any title to track its release date.
            </p>
          </div>
        ) : filteredWatchlist.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#131720] border border-[#1E2330] text-center">
            <p className="text-sm text-[#94A3B8]">
              No watchlist items match this filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredWatchlist.map((item) => {
              const release = formatReleaseLabel(item.releaseDate);
              const isEditing = editingDateId === item.id;
              const isMoving = movingId === item.id;
              const highlightReleased = releaseAlertsEnabled && release.isReleased;

              return (
                <article
                  key={item.id}
                  className={`p-4 rounded-xl border transition-colors flex gap-4 ${
                    highlightReleased
                      ? 'bg-emerald-950/15 border-emerald-500/50 hover:border-emerald-400/70'
                      : 'bg-[#131720] border-[#1E2330] hover:border-[#2B3345]'
                  }`}
                >
                  <PosterImage
                    src={item.posterUrl}
                    alt={item.title}
                    mediaType={item.mediaType}
                    className="w-24 h-36 rounded-lg shrink-0 border border-[#232938]"
                  />

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      {highlightReleased && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 mb-1">
                          <BellRing className="w-3 h-3" aria-hidden="true" />
                          <span>Released · Ready to Watch</span>
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-display text-base font-semibold text-[#F8FAFC] leading-snug line-clamp-2">
                          {item.title}
                        </h2>
                        <button
                          type="button"
                          onClick={() => onRemoveWatchlistItem(item.id)}
                          aria-label={`Remove ${item.title} from watchlist`}
                          className="p-1.5 text-[#64748B] hover:text-red-400 rounded-md transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="text-xs text-[#94A3B8] mt-0.5 truncate">
                        {item.mediaType === 'tv' ? 'TV Series' : 'Movie'}
                        {item.subtitle ? ` · ${item.subtitle}` : ''}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span
                          className={`font-mono font-medium ${
                            release.isReleased
                              ? 'text-emerald-400'
                              : release.isSoon
                                ? 'text-amber-400'
                                : 'text-[#CBD5E1]'
                          }`}
                        >
                          {release.countdownText}
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">
                          ·
                        </span>
                        {isEditing ? (
                          <span className="inline-flex items-center gap-1.5">
                            <input
                              type="date"
                              value={draftDate}
                              onChange={(e) => setDraftDate(e.target.value)}
                              className="bg-[#0C0E13] border border-[#2A3244] rounded px-1.5 py-0.5 text-xs text-[#F8FAFC]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (draftDate) {
                                  onUpdateReleaseDate(item.id, draftDate);
                                }
                                setEditingDateId(null);
                              }}
                              className="text-amber-400 hover:text-amber-300 font-medium"
                            >
                              Save
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDateId(item.id);
                              setDraftDate(
                                /^\d{4}-\d{2}-\d{2}$/.test(item.releaseDate)
                                  ? item.releaseDate
                                  : '2026-12-18',
                              );
                            }}
                            className="text-[#94A3B8] hover:text-[#F8FAFC] underline decoration-dotted underline-offset-2"
                          >
                            {release.formattedDate}
                          </button>
                        )}
                      </div>

                      {item.overview && (
                        <p className="text-xs text-[#64748B] line-clamp-2 mt-2 leading-relaxed">
                          {item.overview}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-3 border-t border-[#1C212E] flex items-center justify-end">
                      <button
                        type="button"
                        disabled={isMoving}
                        onClick={() => handleMove(item)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap min-h-[36px] ${
                          highlightReleased
                            ? 'bg-emerald-500 text-[#0C0E13] border-emerald-400 hover:bg-emerald-400'
                            : 'bg-[#181D29] hover:bg-amber-400 text-[#E2E8F0] hover:text-[#0C0E13] border-[#262E40] hover:border-amber-400'
                        }`}
                      >
                        {isMoving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isMoving ? 'Moving...' : 'Move to Library'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <section className="pt-8 border-t border-[#1E2330] space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
              Discover Upcoming Releases
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Live upcoming films and streaming TV schedule pulled from public
              feeds.
            </p>
          </div>
          <button
            type="button"
            onClick={loadDiscover}
            disabled={isLoadingDiscover}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#131720] hover:bg-[#1A202D] border border-[#232938] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingDiscover ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {isLoadingDiscover ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-44 rounded-xl bg-[#131720] border border-[#1E2330] animate-pulse"
              />
            ))}
          </div>
        ) : discoverError ? (
          <div className="p-6 rounded-xl bg-[#131720] border border-[#1E2330] flex items-center justify-between gap-4">
            <span className="text-sm text-[#94A3B8]">{discoverError}</span>
            <button
              type="button"
              onClick={loadDiscover}
              className="px-3 py-1.5 text-xs font-semibold bg-[#1C212E] text-[#F8FAFC] rounded-md"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {discoverItems.map((item) => {
              const alreadyAdded = watchlistExternalIds.has(item.externalId);
              const release = formatReleaseLabel(item.releaseDate);
              return (
                <div
                  key={item.externalId}
                  className="p-3.5 rounded-xl bg-[#131720] border border-[#1E2330] flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3">
                    <PosterImage
                      src={item.posterUrl}
                      alt={item.title}
                      mediaType={item.mediaType}
                      className="w-16 h-24 rounded-md shrink-0 border border-[#232938]"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[#F8FAFC] line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <div className="text-xs text-[#94A3B8] mt-1 tabular-nums">
                        {item.mediaType === 'tv' ? 'TV' : 'Movie'} ·{' '}
                        {release.formattedDate}
                      </div>
                      <p className="text-xs text-[#64748B] line-clamp-2 mt-1">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => onAddDiscoveredToWatchlist(item)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors min-h-[36px] ${
                      alreadyAdded
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 cursor-default'
                        : 'bg-[#191E2B] border-[#262E40] text-[#E2E8F0] hover:bg-amber-400 hover:text-[#0C0E13] hover:border-amber-400'
                    }`}
                  >
                    {alreadyAdded ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {alreadyAdded ? 'In Watchlist' : 'Add to Watchlist'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
