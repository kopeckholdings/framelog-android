import { useMemo, useState } from 'react';
import { Check, ListChecks, Plus, Search, Tv } from 'lucide-react';
import type { TvShowItem } from '../types.ts';
import {
  formatEpisodeCode,
  getNextUnwatchedEpisode,
  getShowProgress,
} from '../utils/storage.ts';
import { PosterImage } from './PosterImage.tsx';

interface TvShowsViewProps {
  tvShows: TvShowItem[];
  onToggleEpisode: (showId: string, episodeId: number) => void;
  onSelectShow: (showId: string) => void;
  onOpenAddTv: () => void;
}

type TvFilter = 'all' | 'watching' | 'completed' | 'unstarted';

export function TvShowsView({
  tvShows,
  onToggleEpisode,
  onSelectShow,
  onOpenAddTv,
}: TvShowsViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TvFilter>('all');

  const filteredShows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tvShows.filter((show) => {
      const progress = getShowProgress(show);
      if (
        filter === 'watching' &&
        (progress.watchedCount === 0 ||
          (progress.totalCount > 0 &&
            progress.watchedCount === progress.totalCount))
      ) {
        return false;
      }
      if (
        filter === 'completed' &&
        (progress.totalCount === 0 ||
          progress.watchedCount < progress.totalCount)
      ) {
        return false;
      }
      if (filter === 'unstarted' && progress.watchedCount > 0) {
        return false;
      }
      if (
        q &&
        !show.title.toLowerCase().includes(q) &&
        !show.network.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tvShows, search, filter]);

  const totalEpisodesWatched = tvShows.reduce(
    (sum, s) => sum + s.episodes.filter((e) => e.watched).length,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            TV Shows
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 tabular-nums">
            {tvShows.length} series · {totalEpisodesWatched} episodes checked off
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddTv}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[40px] self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add TV Show</span>
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter your TV shows by title or network..."
            className="w-full pl-10 pr-4 py-2 bg-[#131720] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-amber-400"
          />
        </div>

        <div
          className="flex items-center p-1 bg-[#131720] border border-[#232938] rounded-lg overflow-x-auto"
          role="group"
          aria-label="Filter TV shows by progress"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'watching', label: 'In Progress' },
              { id: 'completed', label: 'Completed' },
              { id: 'unstarted', label: 'Not Started' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-[#1F2636] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {tvShows.length === 0 ? (
        <div className="p-12 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-3">
          <Tv className="w-8 h-8 text-[#64748B] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            No TV shows added yet
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
            Add any TV series to load full season and episode checklists from
            TVMaze and check off each episode as you watch.
          </p>
          <button
            type="button"
            onClick={onOpenAddTv}
            className="px-4 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300"
          >
            Add First TV Show
          </button>
        </div>
      ) : filteredShows.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#131720] border border-[#1E2330] text-center">
          <p className="text-sm text-[#94A3B8]">
            No TV shows match your current filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredShows.map((show) => {
            const progress = getShowProgress(show);
            const nextEp = getNextUnwatchedEpisode(show);
            const isComplete =
              progress.totalCount > 0 &&
              progress.watchedCount === progress.totalCount;

            return (
              <article
                key={show.id}
                className="p-5 rounded-xl bg-[#131720] border border-[#1E2330] hover:border-[#2B3345] transition-colors flex flex-col sm:flex-row gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectShow(show.id)}
                  className="shrink-0 rounded-lg overflow-hidden border border-[#232938] self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <PosterImage
                    src={show.posterUrl}
                    alt={show.title}
                    mediaType="tv"
                    className="w-24 h-36"
                  />
                </button>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectShow(show.id)}
                        className="text-left font-display text-lg font-semibold text-[#F8FAFC] hover:text-amber-300 transition-colors truncate"
                      >
                        {show.title}
                      </button>
                      <span className="font-mono text-xs text-amber-400 tabular-nums shrink-0">
                        {progress.percent}%
                      </span>
                    </div>

                    <div className="text-xs text-[#94A3B8] mt-0.5 truncate tabular-nums">
                      {show.network}
                      {show.year ? ` · ${show.year}` : ''}
                      {show.status ? ` · ${show.status}` : ''}
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-[#CBD5E1] tabular-nums">
                        <span>
                          {progress.watchedCount} / {progress.totalCount}{' '}
                          episodes watched
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#1C212E] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            isComplete ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                    </div>

                    {nextEp ? (
                      <div className="mt-3 text-xs text-[#94A3B8] truncate">
                        <span className="text-[#64748B]">Up next: </span>
                        <span className="font-mono text-amber-400 tabular-nums">
                          {formatEpisodeCode(nextEp.season, nextEp.number)}
                        </span>{' '}
                        <span className="text-[#E2E8F0]">{nextEp.name}</span>
                      </div>
                    ) : (
                      <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>All episodes completed</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#1C212E] flex items-center gap-2.5">
                    {nextEp && (
                      <button
                        type="button"
                        onClick={() => onToggleEpisode(show.id, nextEp.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-400 text-[#0C0E13] hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          Check Off{' '}
                          {formatEpisodeCode(nextEp.season, nextEp.number)}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectShow(show.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#181D29] hover:bg-[#212838] text-[#E2E8F0] border border-[#262E40] rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
                    >
                      <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>All Episodes</span>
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
