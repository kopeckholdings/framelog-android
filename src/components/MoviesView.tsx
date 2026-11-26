import { useMemo, useState } from 'react';
import { Check, Film, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { MovieItem } from '../types.ts';
import { PosterImage } from './PosterImage.tsx';

interface MoviesViewProps {
  movies: MovieItem[];
  onToggleWatched: (movieId: string) => void;
  onRateMovie: (movieId: string, rating: number | null) => void;
  onRemoveMovie: (movieId: string) => void;
  onOpenAddMovie: () => void;
}

type MovieFilter = 'all' | 'watched' | 'unwatched';
type MovieSort = 'recent' | 'title' | 'year';

export function MoviesView({
  movies,
  onToggleWatched,
  onRateMovie,
  onRemoveMovie,
  onOpenAddMovie,
}: MoviesViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MovieFilter>('all');
  const [sort, setSort] = useState<MovieSort>('recent');

  const filteredMovies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movies
      .filter((m) => {
        if (filter === 'watched' && !m.watched) return false;
        if (filter === 'unwatched' && m.watched) return false;
        if (
          q &&
          !m.title.toLowerCase().includes(q) &&
          !m.cast.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === 'title') return a.title.localeCompare(b.title);
        if (sort === 'year') return (b.year || 0) - (a.year || 0);
        return b.addedAt.localeCompare(a.addedAt);
      });
  }, [movies, search, filter, sort]);

  const watchedCount = movies.filter((m) => m.watched).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            Movies
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 tabular-nums">
            {watchedCount} watched · {movies.length - watchedCount} to watch ·{' '}
            {movies.length} total
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddMovie}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[40px] self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Movie</span>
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
            placeholder="Filter your movies by title or cast..."
            className="w-full pl-10 pr-4 py-2 bg-[#131720] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center p-1 bg-[#131720] border border-[#232938] rounded-lg"
            role="group"
            aria-label="Filter movies by status"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'watched', label: 'Watched' },
                { id: 'unwatched', label: 'Unwatched' },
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

          <select
            aria-label="Sort movies"
            value={sort}
            onChange={(e) => setSort(e.target.value as MovieSort)}
            className="px-3 py-2 bg-[#131720] border border-[#232938] rounded-lg text-xs font-medium text-[#CBD5E1] focus:outline-none focus:border-amber-400"
          >
            <option value="recent">Recently Added</option>
            <option value="title">Title A–Z</option>
            <option value="year">Release Year</option>
          </select>
        </div>
      </div>

      {movies.length === 0 ? (
        <div className="p-12 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-3">
          <Film className="w-8 h-8 text-[#64748B] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            No movies logged yet
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
            Search the public film catalog to pull posters and metadata, then
            check off films as you watch them.
          </p>
          <button
            type="button"
            onClick={onOpenAddMovie}
            className="px-4 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300"
          >
            Add First Movie
          </button>
        </div>
      ) : filteredMovies.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#131720] border border-[#1E2330] text-center">
          <p className="text-sm text-[#94A3B8]">
            No movies match your current filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredMovies.map((movie) => (
            <article
              key={movie.id}
              className="p-4 rounded-xl bg-[#131720] border border-[#1E2330] hover:border-[#2A3244] transition-colors flex gap-4"
            >
              <PosterImage
                src={movie.posterUrl}
                alt={movie.title}
                mediaType="movie"
                className="w-24 h-36 rounded-lg shrink-0 border border-[#232938]"
              />

              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[#F8FAFC] leading-snug line-clamp-2">
                      {movie.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onRemoveMovie(movie.id)}
                      aria-label={`Remove ${movie.title}`}
                      className="p-1.5 text-[#64748B] hover:text-red-400 rounded-md transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="text-xs text-[#94A3B8] mt-1 tabular-nums">
                    {movie.year || 'Year N/A'}
                    {movie.genres.length > 0
                      ? ` · ${movie.genres.join(', ')}`
                      : ''}
                  </div>

                  {movie.cast && (
                    <p className="text-xs text-[#64748B] mt-1 truncate">
                      {movie.cast}
                    </p>
                  )}

                  <div
                    className="flex items-center gap-1 mt-2.5"
                    aria-label="Personal rating"
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (movie.rating || 0) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            onRateMovie(
                              movie.id,
                              movie.rating === star ? null : star,
                            )
                          }
                          aria-label={`Rate ${star} out of 5 stars`}
                          className="p-0.5 text-[#64748B] hover:text-amber-300 transition-colors"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              active
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-[#475569]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-[#1C212E] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleWatched(movie.id)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors min-h-[38px] ${
                      movie.watched
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-[#191E2B] border-[#262E40] text-[#E2E8F0] hover:border-amber-400/70 hover:text-amber-200'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{movie.watched ? 'Watched' : 'Mark Watched'}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
