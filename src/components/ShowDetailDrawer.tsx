import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { TvShowItem } from '../types.ts';
import { formatEpisodeCode, getShowProgress } from '../utils/storage.ts';
import { PosterImage } from './PosterImage.tsx';

interface ShowDetailDrawerProps {
  show: TvShowItem | null;
  onClose: () => void;
  onToggleEpisode: (showId: string, episodeId: number) => void;
  onToggleSeason: (showId: string, season: number, watched: boolean) => void;
  onMarkAllWatched: (showId: string, watched: boolean) => void;
  onRefreshEpisodes: (showId: string, tvmazeId: number) => Promise<void>;
  onAddManualEpisode: (
    showId: string,
    payload: { season: number; number: number; name: string },
  ) => void;
  onRemoveShow: (showId: string) => void;
}

export function ShowDetailDrawer({
  show,
  onClose,
  onToggleEpisode,
  onToggleSeason,
  onMarkAllWatched,
  onRefreshEpisodes,
  onAddManualEpisode,
  onRemoveShow,
}: ShowDetailDrawerProps) {
  const [activeSeason, setActiveSeason] = useState<number>(1);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAddEpisodeForm, setShowAddEpisodeForm] = useState(false);
  const [manualEpSeason, setManualEpSeason] = useState('1');
  const [manualEpNumber, setManualEpNumber] = useState('1');
  const [manualEpName, setManualEpName] = useState('');

  const seasons = useMemo(() => {
    if (!show) return [];
    const set = new Set<number>();
    for (const ep of show.episodes) {
      set.add(ep.season);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [show]);

  useEffect(() => {
    if (!show) return;
    if (seasons.length > 0 && !seasons.includes(activeSeason)) {
      const firstUnwatched = show.episodes.find((ep) => !ep.watched);
      setActiveSeason(firstUnwatched ? firstUnwatched.season : seasons[0]);
    }
  }, [show, seasons, activeSeason]);

  useEffect(() => {
    if (!show) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [show, onClose]);

  if (!show) return null;

  const progress = getShowProgress(show);
  const seasonEpisodes = show.episodes
    .filter((ep) => ep.season === activeSeason)
    .sort((a, b) => a.number - b.number);
  const seasonWatchedCount = seasonEpisodes.filter((ep) => ep.watched).length;
  const isSeasonComplete =
    seasonEpisodes.length > 0 && seasonWatchedCount === seasonEpisodes.length;

  const handleRefresh = async () => {
    if (!show.tvmazeId) return;
    setIsRefreshing(true);
    try {
      await onRefreshEpisodes(show.id, show.tvmazeId);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleManualEpisodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = Math.max(1, Number(manualEpSeason) || 1);
    const n = Math.max(1, Number(manualEpNumber) || 1);
    onAddManualEpisode(show.id, {
      season: s,
      number: n,
      name: manualEpName.trim() || `Episode ${n}`,
    });
    setActiveSeason(s);
    setManualEpNumber(String(n + 1));
    setManualEpName('');
    setShowAddEpisodeForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-show-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#11151E] border-l border-[#232938] h-full flex flex-col shadow-2xl pt-[var(--app-safe-top)]">
        <div className="p-5 sm:p-6 border-b border-[#1E2432] flex items-start gap-4">
          <PosterImage
            src={show.posterUrl}
            alt={show.title}
            mediaType="tv"
            className="w-20 h-[120px] rounded-lg shrink-0 border border-[#232938]"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <h2
                id="drawer-show-title"
                className="font-display text-xl font-bold text-[#F8FAFC] leading-tight"
              >
                {show.title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close episode tracker"
                className="p-2 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1B202D] rounded-lg transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8] mt-1 tabular-nums">
              <span>{show.network}</span>
              {show.year && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{show.year}</span>
                </>
              )}
              {show.status && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{show.status}</span>
                </>
              )}
              {show.genres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{show.genres.join(', ')}</span>
                </>
              )}
            </div>

            {show.overview && (
              <p className="text-xs text-[#94A3B8] line-clamp-2 mt-2 leading-relaxed">
                {show.overview}
              </p>
            )}

            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-[#CBD5E1] font-medium">
                  {progress.watchedCount} of {progress.totalCount} episodes watched
                </span>
                <span className="font-mono text-amber-400">
                  {progress.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#1C212E] rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-3 border-b border-[#1E2432] flex flex-wrap items-center justify-between gap-3 bg-[#0E1118]">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {seasons.map((seasonNum) => {
              const epList = show.episodes.filter((e) => e.season === seasonNum);
              const done = epList.length > 0 && epList.every((e) => e.watched);
              return (
                <button
                  key={seasonNum}
                  type="button"
                  onClick={() => setActiveSeason(seasonNum)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    activeSeason === seasonNum
                      ? 'bg-amber-400 text-[#0C0E13] font-semibold'
                      : 'bg-[#171C27] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E2433]'
                  }`}
                >
                  <span>Season {seasonNum}</span>
                  {done && <Check className="w-3 h-3" aria-hidden="true" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowAddEpisodeForm((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] bg-[#171C27] hover:bg-[#1E2433] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Episode</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {seasonEpisodes.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onToggleSeason(show.id, activeSeason, !isSeasonComplete)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181D29] hover:bg-[#212838] text-[#E2E8F0] border border-[#262E40] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>
                  {isSeasonComplete
                    ? `Uncheck S${activeSeason}`
                    : `Watch All S${activeSeason}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onMarkAllWatched(
                  show.id,
                  progress.watchedCount < progress.totalCount,
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#181D29] hover:bg-[#212838] border border-[#262E40] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                {progress.watchedCount === progress.totalCount && progress.totalCount > 0
                  ? 'Reset All Episodes'
                  : 'Mark Entire Series Watched'}
              </span>
            </button>

            {show.tvmazeId > 0 && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                title="Sync latest episodes from TVMaze"
                className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] bg-[#181D29] hover:bg-[#212838] border border-[#262E40] rounded-md transition-colors"
                aria-label="Sync episodes from TVMaze"
              >
                {isRefreshing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onRemoveShow(show.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 bg-[#181D29] hover:bg-red-950/40 border border-red-500/25 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove Show</span>
            </button>
          </div>
        </div>

        {showAddEpisodeForm && (
          <form
            onSubmit={handleManualEpisodeSubmit}
            className="px-6 py-3 bg-[#151A24] border-b border-[#1E2432] flex flex-wrap items-end gap-3"
          >
            <div className="w-20">
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Season
              </label>
              <input
                type="number"
                min="1"
                value={manualEpSeason}
                onChange={(e) => setManualEpSeason(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-[#0C0E13] border border-[#232938] rounded-md text-[#F8FAFC] tabular-nums"
              />
            </div>
            <div className="w-20">
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Episode
              </label>
              <input
                type="number"
                min="1"
                value={manualEpNumber}
                onChange={(e) => setManualEpNumber(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-[#0C0E13] border border-[#232938] rounded-md text-[#F8FAFC] tabular-nums"
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Episode Title
              </label>
              <input
                type="text"
                value={manualEpName}
                onChange={(e) => setManualEpName(e.target.value)}
                placeholder="Episode title"
                className="w-full px-2.5 py-1.5 text-xs bg-[#0C0E13] border border-[#232938] rounded-md text-[#F8FAFC]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-md hover:bg-amber-300"
            >
              Add
            </button>
          </form>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-[#1A202D] pb-[calc(1.5rem+var(--app-safe-bottom))]">
          {seasonEpisodes.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#94A3B8]">
                No episodes recorded for this series yet.
              </p>
              <button
                type="button"
                onClick={() => setShowAddEpisodeForm(true)}
                className="px-4 py-2 text-xs font-medium bg-[#1C212E] hover:bg-[#252C3D] text-[#F8FAFC] rounded-lg"
              >
                Add First Episode
              </button>
            </div>
          ) : (
            seasonEpisodes.map((ep) => {
              const code = formatEpisodeCode(ep.season, ep.number);
              return (
                <div
                  key={ep.id}
                  className={`px-6 py-4 flex items-start gap-4 transition-colors ${
                    ep.watched ? 'bg-[#0E121A]' : 'hover:bg-[#161B26]'
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={ep.watched}
                    aria-label={`Mark ${code} ${ep.name} as ${ep.watched ? 'unwatched' : 'watched'}`}
                    onClick={() => onToggleEpisode(show.id, ep.id)}
                    className={`mt-0.5 w-10 h-10 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      ep.watched
                        ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                        : 'bg-[#151A26] border-white/80 text-transparent hover:border-white hover:text-white/40'
                    }`}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono text-xs font-medium text-amber-400 tabular-nums">
                        {code}
                      </span>
                      <h3
                        className={`text-sm font-medium leading-snug ${
                          ep.watched ? 'text-[#94A3B8]' : 'text-[#F8FAFC]'
                        }`}
                      >
                        {ep.name}
                      </h3>
                      {ep.watched && (
                        <span className="text-[11px] font-medium text-emerald-400">
                          · Watched
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] mt-1 tabular-nums">
                      <span>{ep.airdate || 'Airdate TBA'}</span>
                      {ep.runtime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{ep.runtime}m</span>
                        </>
                      )}
                    </div>

                    {ep.overview && (
                      <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed line-clamp-2">
                        {ep.overview}
                      </p>
                    )}
                  </div>

                  {ep.stillUrl && (
                    <PosterImage
                      src={ep.stillUrl}
                      alt={ep.name}
                      mediaType="tv"
                      className="hidden sm:block w-24 h-14 rounded-md shrink-0 border border-[#232938]"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
