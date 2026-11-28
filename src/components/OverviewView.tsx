import { ArrowRight, BellRing, Check, Film, Tv } from 'lucide-react';
import type { MovieItem, TvShowItem, WatchlistItem } from '../types.ts';
import {
  formatEpisodeCode,
  formatReleaseLabel,
  getNextUnwatchedEpisode,
  getShowProgress,
} from '../utils/storage.ts';
import { PosterImage } from './PosterImage.tsx';
import type { NavTab } from './TopBar.tsx';

interface OverviewViewProps {
  movies: MovieItem[];
  tvShows: TvShowItem[];
  watchlist: WatchlistItem[];
  isLoadingStarter: boolean;
  releaseAlertsEnabled: boolean;
  onToggleReleaseAlerts: (enabled: boolean) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenAddModal: (filter?: 'all' | 'movie' | 'tv') => void;
  onToggleMovieWatched: (movieId: string) => void;
  onToggleEpisode: (showId: string, episodeId: number) => void;
  onSelectShow: (showId: string) => void;
}

export function OverviewView({
  movies,
  tvShows,
  watchlist,
  isLoadingStarter,
  releaseAlertsEnabled,
  onToggleReleaseAlerts,
  onNavigate,
  onOpenAddModal,
  onToggleMovieWatched,
  onToggleEpisode,
  onSelectShow,
}: OverviewViewProps) {
  const watchedMoviesCount = movies.filter((m) => m.watched).length;
  const totalEpisodesWatched = tvShows.reduce(
    (sum, show) => sum + show.episodes.filter((ep) => ep.watched).length,
    0,
  );
  const activeShows = tvShows.filter((show) => {
    const p = getShowProgress(show);
    return p.totalCount === 0 || p.watchedCount < p.totalCount;
  });

  const sortedWatchlist = [...watchlist].sort((a, b) =>
    a.releaseDate.localeCompare(b.releaseDate),
  );
  const releasedWatchlist = sortedWatchlist.filter(
    (item) => formatReleaseLabel(item.releaseDate).isReleased,
  );

  return (
    <div className="space-y-10">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] text-balance">
            Your personal cinema and episode ledger.
          </h1>
          <p className="text-sm sm:text-base text-[#94A3B8] mt-2 leading-relaxed">
            Log watched films, check off TV episodes season by season, and keep
            upcoming premieres on your radar.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenAddModal('all')}
            className="px-4 py-2 text-sm font-medium text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#141822] hover:bg-[#1B202E] border border-[#232938] rounded-lg transition-colors whitespace-nowrap"
          >
            Browse Public Catalog
          </button>
        </div>
      </section>

      <section
        aria-label="Library summary"
        className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#1E2330] divide-y lg:divide-y-0 lg:divide-x divide-[#1E2330]"
      >
        <div className="py-5 pr-4 lg:px-6 lg:first:pl-0">
          <div className="text-xs font-medium text-[#94A3B8]">
            Movies Watched
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
              {watchedMoviesCount}
            </span>
            <span className="text-xs text-[#64748B]">
              of {movies.length} logged
            </span>
          </div>
        </div>

        <div className="py-5 pl-4 lg:px-6">
          <div className="text-xs font-medium text-[#94A3B8]">
            Episodes Checked
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
              {totalEpisodesWatched}
            </span>
            <span className="text-xs text-[#64748B]">
              across {tvShows.length} series
            </span>
          </div>
        </div>

        <div className="py-5 pr-4 lg:px-6">
          <div className="text-xs font-medium text-[#94A3B8]">
            Shows In Progress
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
              {activeShows.length}
            </span>
            <span className="text-xs text-[#64748B]">active queue</span>
          </div>
        </div>

        <div className="py-5 pl-4 lg:px-6 lg:last:pr-0">
          <div className="text-xs font-medium text-[#94A3B8]">
            Upcoming Watchlist
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-amber-400">
              {watchlist.length}
            </span>
            <span className="text-xs text-[#64748B]">tracked releases</span>
          </div>
        </div>
      </section>

      {releaseAlertsEnabled && releasedWatchlist.length > 0 && (
        <section
          role="status"
          aria-live="polite"
          className="p-4 sm:p-5 rounded-xl bg-emerald-950/25 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <BellRing
              className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC]">
                {releasedWatchlist.length === 1
                  ? `"${releasedWatchlist[0].title}" is now released`
                  : `${releasedWatchlist.length} watchlisted titles are now released`}
              </h2>
              <p className="text-xs text-[#CBD5E1] mt-0.5 truncate">
                {releasedWatchlist.map((i) => i.title).join(', ')} — ready to
                move into your library.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('watchlist')}
              className="px-3.5 py-2 text-xs font-semibold bg-emerald-500 text-[#0C0E13] hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap"
            >
              View in Watchlist
            </button>
            <button
              type="button"
              onClick={() => onToggleReleaseAlerts(false)}
              className="px-3 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] bg-[#131720] border border-[#232938] rounded-lg transition-colors whitespace-nowrap"
            >
              Disable Alerts
            </button>
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
            Continue Watching
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('tv')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-amber-400 transition-colors whitespace-nowrap"
          >
            <span>All TV Shows</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {isLoadingStarter && tvShows.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-36 rounded-xl bg-[#131720] border border-[#1E2330] animate-pulse"
              />
            ))}
          </div>
        ) : tvShows.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-3">
            <Tv className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
            <p className="text-sm text-[#94A3B8]">
              No TV shows in your tracker yet. Add a series to check off
              episodes as you watch.
            </p>
            <button
              type="button"
              onClick={() => onOpenAddModal('tv')}
              className="px-4 py-2 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300"
            >
              Add TV Show
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tvShows.slice(0, 4).map((show) => {
              const progress = getShowProgress(show);
              const nextEp = getNextUnwatchedEpisode(show);
              return (
                <div
                  key={show.id}
                  className="p-4 rounded-xl bg-[#131720] border border-[#1E2330] hover:border-[#2B3345] transition-colors flex gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onSelectShow(show.id)}
                    className="shrink-0 rounded-lg overflow-hidden border border-[#232938] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <PosterImage
                      src={show.posterUrl}
                      alt={show.title}
                      mediaType="tv"
                      className="w-20 h-[120px]"
                    />
                  </button>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectShow(show.id)}
                          className="text-left font-display text-base font-semibold text-[#F8FAFC] hover:text-amber-300 transition-colors truncate"
                        >
                          {show.title}
                        </button>
                        <span className="font-mono text-xs text-[#94A3B8] tabular-nums shrink-0">
                          {progress.watchedCount}/{progress.totalCount} ep
                        </span>
                      </div>

                      <div className="text-xs text-[#94A3B8] mt-0.5 truncate">
                        {show.network}
                        {show.year ? ` · ${show.year}` : ''}
                      </div>

                      <div className="mt-2.5 h-1.5 w-full bg-[#1C212E] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all duration-200"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      {nextEp ? (
                        <>
                          <div className="min-w-0 flex-1">
                            <span className="font-mono text-xs text-amber-400 mr-1.5 tabular-nums">
                              {formatEpisodeCode(nextEp.season, nextEp.number)}
                            </span>
                            <span className="text-xs text-[#CBD5E1] truncate">
                              {nextEp.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleEpisode(show.id, nextEp.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-400/15 hover:bg-amber-400 text-amber-300 hover:text-[#0C0E13] border border-amber-400/30 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Check Off</span>
                          </button>
                        </>
                      ) : (
                        <div className="flex items-center justify-between w-full">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>All episodes watched</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectShow(show.id)}
                            className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
                          >
                            View Episodes
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
              Recent Movies
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('movies')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-amber-400 transition-colors whitespace-nowrap"
            >
              <span>All Movies</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {isLoadingStarter && movies.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-xl bg-[#131720] border border-[#1E2330] animate-pulse"
                />
              ))}
            </div>
          ) : movies.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-3">
              <Film className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#94A3B8]">
                No movies tracked yet. Add films to log what you have watched.
              </p>
              <button
                type="button"
                onClick={() => onOpenAddModal('movie')}
                className="px-4 py-2 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300"
              >
                Add Movie
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1E2330] rounded-xl bg-[#131720] border border-[#1E2330]">
              {movies.slice(0, 5).map((movie) => (
                <div
                  key={movie.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <PosterImage
                      src={movie.posterUrl}
                      alt={movie.title}
                      mediaType="movie"
                      className="w-12 h-[72px] rounded-md shrink-0 border border-[#232938]"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#F8FAFC] truncate">
                        {movie.title}
                      </h3>
                      <div className="text-xs text-[#94A3B8] mt-0.5 truncate tabular-nums">
                        {movie.year || 'Film'}
                        {movie.cast ? ` · ${movie.cast}` : ''}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleMovieWatched(movie.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                      movie.watched
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-[#181D29] border-[#262E40] text-[#CBD5E1] hover:border-amber-400/60 hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{movie.watched ? 'Watched' : 'Mark Watched'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
              Upcoming Releases
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('watchlist')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-amber-400 transition-colors whitespace-nowrap"
            >
              <span>Full Watchlist</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {sortedWatchlist.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-3">
              <p className="text-sm text-[#94A3B8]">
                Your upcoming watchlist is empty. Track premiere dates for
                upcoming films and series.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('watchlist')}
                className="px-4 py-2 text-xs font-semibold bg-[#1A202D] hover:bg-[#232B3B] text-[#F8FAFC] border border-[#283144] rounded-lg"
              >
                Explore Upcoming
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1E2330] rounded-xl bg-[#131720] border border-[#1E2330] overflow-hidden">
              {sortedWatchlist.slice(0, 4).map((item) => {
                const release = formatReleaseLabel(item.releaseDate);
                const highlight = releaseAlertsEnabled && release.isReleased;
                return (
                  <div
                    key={item.id}
                    className={`p-4 flex items-center gap-3.5 ${
                      highlight ? 'bg-emerald-950/20' : ''
                    }`}
                  >
                    <PosterImage
                      src={item.posterUrl}
                      alt={item.title}
                      mediaType={item.mediaType}
                      className="w-11 h-16 rounded-md shrink-0 border border-[#232938]"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[#F8FAFC] truncate">
                        {item.title}
                      </h3>
                      <div className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                        {item.mediaType === 'tv' ? 'TV Series' : 'Movie'} ·{' '}
                        {release.formattedDate}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums shrink-0 ${
                        highlight
                          ? 'text-emerald-400 font-semibold'
                          : release.isReleased
                            ? 'text-emerald-400'
                            : release.isSoon
                              ? 'text-amber-400'
                              : 'text-[#94A3B8]'
                      }`}
                    >
                      {highlight && (
                        <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{release.countdownText}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
