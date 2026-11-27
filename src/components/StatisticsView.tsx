import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { MovieItem, TvShowItem } from '../types.ts';
import type { NavTab } from './TopBar.tsx';

interface StatisticsViewProps {
  movies: MovieItem[];
  tvShows: TvShowItem[];
  onNavigate: (tab: NavTab) => void;
}

type GroupDimension = 'genre' | 'month';
type MediaScope = 'all' | 'movies' | 'episodes';

interface ChartDatum {
  name: string;
  movies: number;
  episodes: number;
  total: number;
}

const MOVIES_COLOR = '#F59E0B';
const EPISODES_COLOR = '#34D399';
const GENRE_PALETTE = [
  '#F59E0B',
  '#34D399',
  '#38BDF8',
  '#A78BFA',
  '#FB7185',
  '#FBBF24',
  '#2DD4BF',
  '#818CF8',
];

function formatMonthKey(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const match = dateStr.match(/^(\d{4})-(\d{2})/);
  if (!match) return null;
  return `${match[1]}-${match[2]}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
}

function StatsTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload.reduce((sum, entry) => sum + (entry.value ?? 0), 0);

  return (
    <div className="rounded-lg bg-[#0C0E13] border border-[#262E40] px-3.5 py-2.5 shadow-xl text-xs">
      <div className="font-display font-semibold text-[#F8FAFC] mb-1.5">
        {label}
      </div>
      <div className="space-y-1 tabular-nums">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-5"
          >
            <span className="inline-flex items-center gap-2 text-[#CBD5E1]">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-medium text-[#F8FAFC]">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
        {payload.length > 1 && (
          <div className="pt-1 mt-1 border-t border-[#1E2432] flex items-center justify-between gap-5 text-[#94A3B8]">
            <span>Total</span>
            <span className="font-mono font-semibold text-[#F8FAFC]">
              {total}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function StatisticsView({
  movies,
  tvShows,
  onNavigate,
}: StatisticsViewProps) {
  const [dimension, setDimension] = useState<GroupDimension>('genre');
  const [scope, setScope] = useState<MediaScope>('all');

  const watchedMovies = useMemo(
    () => movies.filter((m) => m.watched),
    [movies],
  );

  const watchedEpisodes = useMemo(() => {
    const list: Array<{
      showTitle: string;
      genres: string[];
      runtime: number | null;
      date: string | null;
    }> = [];
    for (const show of tvShows) {
      const showGenres =
        show.genres.length > 0 ? show.genres : ['Uncategorized'];
      for (const ep of show.episodes) {
        if (!ep.watched) continue;
        list.push({
          showTitle: show.title,
          genres: showGenres,
          runtime: ep.runtime,
          date: ep.watchedAt || ep.airdate || show.addedAt,
        });
      }
    }
    return list;
  }, [tvShows]);

  const totalWatchedItems = watchedMovies.length + watchedEpisodes.length;

  const estimatedHours = useMemo(() => {
    const movieMinutes = watchedMovies.length * 115;
    const episodeMinutes = watchedEpisodes.reduce(
      (sum, ep) => sum + (ep.runtime && ep.runtime > 0 ? ep.runtime : 45),
      0,
    );
    return Math.round(((movieMinutes + episodeMinutes) / 60) * 10) / 10;
  }, [watchedMovies, watchedEpisodes]);

  const averageMovieRating = useMemo(() => {
    const rated = watchedMovies.filter(
      (m) => typeof m.rating === 'number' && m.rating > 0,
    );
    if (rated.length === 0) return null;
    const avg =
      rated.reduce((sum, m) => sum + (m.rating ?? 0), 0) / rated.length;
    return Math.round(avg * 10) / 10;
  }, [watchedMovies]);

  const genreData = useMemo<ChartDatum[]>(() => {
    const map = new Map<string, { movies: number; episodes: number }>();

    if (scope !== 'episodes') {
      for (const movie of watchedMovies) {
        const genres =
          movie.genres.length > 0 ? movie.genres : ['Feature Film'];
        for (const genre of genres) {
          const entry = map.get(genre) ?? { movies: 0, episodes: 0 };
          entry.movies += 1;
          map.set(genre, entry);
        }
      }
    }

    if (scope !== 'movies') {
      for (const ep of watchedEpisodes) {
        for (const genre of ep.genres) {
          const entry = map.get(genre) ?? { movies: 0, episodes: 0 };
          entry.episodes += 1;
          map.set(genre, entry);
        }
      }
    }

    return Array.from(map.entries())
      .map(([name, counts]) => ({
        name,
        movies: counts.movies,
        episodes: counts.episodes,
        total: counts.movies + counts.episodes,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [watchedMovies, watchedEpisodes, scope]);

  const monthData = useMemo<ChartDatum[]>(() => {
    const map = new Map<string, { movies: number; episodes: number }>();

    if (scope !== 'episodes') {
      for (const movie of watchedMovies) {
        const key = formatMonthKey(movie.watchedAt || movie.addedAt);
        if (!key) continue;
        const entry = map.get(key) ?? { movies: 0, episodes: 0 };
        entry.movies += 1;
        map.set(key, entry);
      }
    }

    if (scope !== 'movies') {
      for (const ep of watchedEpisodes) {
        const key = formatMonthKey(ep.date);
        if (!key) continue;
        const entry = map.get(key) ?? { movies: 0, episodes: 0 };
        entry.episodes += 1;
        map.set(key, entry);
      }
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([key, counts]) => ({
        name: formatMonthLabel(key),
        movies: counts.movies,
        episodes: counts.episodes,
        total: counts.movies + counts.episodes,
      }));
  }, [watchedMovies, watchedEpisodes, scope]);

  const activeData = dimension === 'genre' ? genreData : monthData;

  const topGenreName = useMemo(() => {
    const allGenres = new Map<string, number>();
    for (const m of watchedMovies) {
      for (const g of m.genres) {
        allGenres.set(g, (allGenres.get(g) ?? 0) + 1);
      }
    }
    for (const ep of watchedEpisodes) {
      for (const g of ep.genres) {
        allGenres.set(g, (allGenres.get(g) ?? 0) + 1);
      }
    }
    let best: string | null = null;
    let bestCount = 0;
    for (const [g, count] of allGenres.entries()) {
      if (count > bestCount) {
        best = g;
        bestCount = count;
      }
    }
    return best ?? '—';
  }, [watchedMovies, watchedEpisodes]);

  const donutData = useMemo(() => {
    if (dimension === 'genre') {
      return activeData.slice(0, 6).map((item) => ({
        name: item.name,
        value: item.total,
      }));
    }
    const items: Array<{ name: string; value: number }> = [];
    if (scope !== 'episodes' && watchedMovies.length > 0) {
      items.push({ name: 'Movies', value: watchedMovies.length });
    }
    if (scope !== 'movies' && watchedEpisodes.length > 0) {
      items.push({ name: 'TV Episodes', value: watchedEpisodes.length });
    }
    return items;
  }, [dimension, activeData, scope, watchedMovies.length, watchedEpisodes.length]);

  const tableTotalSum = useMemo(
    () => activeData.reduce((sum, row) => sum + row.total, 0),
    [activeData],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            Statistics
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 tabular-nums">
            {watchedMovies.length} movies · {watchedEpisodes.length} TV episodes
            · {estimatedHours} hrs estimated watch time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center p-1 bg-[#131720] border border-[#232938] rounded-lg"
            role="group"
            aria-label="Group statistics by dimension"
          >
            <button
              type="button"
              onClick={() => setDimension('genre')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                dimension === 'genre'
                  ? 'bg-amber-400 text-[#0C0E13] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              By Genre
            </button>
            <button
              type="button"
              onClick={() => setDimension('month')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                dimension === 'month'
                  ? 'bg-amber-400 text-[#0C0E13] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              By Month
            </button>
          </div>

          <div
            className="flex items-center p-1 bg-[#131720] border border-[#232938] rounded-lg"
            role="group"
            aria-label="Filter media included in statistics"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'movies', label: 'Movies' },
                { id: 'episodes', label: 'Episodes' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setScope(option.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scope === option.id
                    ? 'bg-[#1F2636] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section
        aria-label="Viewing totals"
        className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#1E2330] divide-y lg:divide-y-0 lg:divide-x divide-[#1E2330]"
      >
        <div className="py-5 pr-4 lg:px-6 lg:first:pl-0">
          <div className="text-xs font-medium text-[#94A3B8]">
            Total Watched
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
              {totalWatchedItems}
            </span>
            <span className="text-xs text-[#64748B]">items logged</span>
          </div>
        </div>

        <div className="py-5 pl-4 lg:px-6">
          <div className="text-xs font-medium text-[#94A3B8]">
            Estimated Watch Time
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
              {estimatedHours}
            </span>
            <span className="text-xs text-[#64748B]">hours</span>
          </div>
        </div>

        <div className="py-5 pr-4 lg:px-6">
          <div className="text-xs font-medium text-[#94A3B8]">Top Genre</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-semibold text-amber-400 truncate">
              {topGenreName}
            </span>
          </div>
        </div>

        <div className="py-5 pl-4 lg:px-6 lg:last:pr-0">
          <div className="text-xs font-medium text-[#94A3B8]">
            Avg Movie Rating
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
              {averageMovieRating !== null ? averageMovieRating : '—'}
            </span>
            {averageMovieRating !== null && (
              <span className="text-xs text-[#64748B]">out of 5</span>
            )}
          </div>
        </div>
      </section>

      {totalWatchedItems === 0 ? (
        <div className="p-12 rounded-xl bg-[#131720] border border-[#1E2330] text-center space-y-4">
          <BarChart3
            className="w-8 h-8 text-[#64748B] mx-auto"
            aria-hidden="true"
          />
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            No watched history to chart yet
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
            Mark movies as watched or check off TV episodes to populate your
            genre and monthly viewing breakdowns.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('movies')}
              className="px-4 py-2 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300"
            >
              Browse Movies
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tv')}
              className="px-4 py-2 text-xs font-medium bg-[#191E2A] text-[#F8FAFC] border border-[#262E40] rounded-lg hover:bg-[#222938]"
            >
              Browse TV Shows
            </button>
          </div>
        </div>
      ) : (
        <>
          <section className="p-5 sm:p-6 rounded-xl bg-[#131720] border border-[#1E2330] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  {dimension === 'genre'
                    ? 'Watched Movies & Episodes by Genre'
                    : 'Watched Movies & Episodes by Month'}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  {dimension === 'genre'
                    ? 'Counts reflect each genre tag attached to watched films and checked-off episodes.'
                    : 'Monthly activity based on logged watch dates and episode air dates.'}
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs text-[#CBD5E1] shrink-0">
                {scope !== 'episodes' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ backgroundColor: MOVIES_COLOR }}
                      aria-hidden="true"
                    />
                    <span>Movies</span>
                  </span>
                )}
                {scope !== 'movies' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ backgroundColor: EPISODES_COLOR }}
                      aria-hidden="true"
                    />
                    <span>TV Episodes</span>
                  </span>
                )}
              </div>
            </div>

            {activeData.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-sm text-[#94A3B8]">
                No data available for the selected filter.
              </div>
            ) : (
              <div className="w-full h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeData}
                    margin={{ top: 12, right: 12, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid
                      stroke="#1E2432"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#94A3B8', fontSize: 12 }}
                      axisLine={{ stroke: '#232938' }}
                      tickLine={false}
                      interval={0}
                      angle={activeData.length > 6 ? -20 : 0}
                      textAnchor={activeData.length > 6 ? 'end' : 'middle'}
                      height={activeData.length > 6 ? 56 : 32}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#94A3B8', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                      content={<StatsTooltip />}
                    />
                    {scope !== 'episodes' && (
                      <Bar
                        dataKey="movies"
                        name="Movies"
                        stackId="watched"
                        fill={MOVIES_COLOR}
                        radius={
                          scope === 'movies' ? [4, 4, 0, 0] : [0, 0, 0, 0]
                        }
                        maxBarSize={44}
                      />
                    )}
                    {scope !== 'movies' && (
                      <Bar
                        dataKey="episodes"
                        name="TV Episodes"
                        stackId="watched"
                        fill={EPISODES_COLOR}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={44}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 p-5 sm:p-6 rounded-xl bg-[#131720] border border-[#1E2330] space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  {dimension === 'genre'
                    ? 'Top Genre Distribution'
                    : 'Format Balance'}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  {dimension === 'genre'
                    ? 'Share across your most-watched genres.'
                    : 'Split between watched feature films and TV episodes.'}
                </p>
              </div>

              {donutData.length === 0 ? (
                <div className="h-[240px] flex items-center justify-center text-sm text-[#94A3B8]">
                  No distribution data yet.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
                  <div className="w-full sm:w-52 lg:w-full xl:w-52 h-[220px] shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={2}
                          stroke="#131720"
                          strokeWidth={2}
                        >
                          {donutData.map((entry, idx) => (
                            <Cell
                              key={entry.name}
                              fill={
                                dimension === 'month'
                                  ? entry.name === 'Movies'
                                    ? MOVIES_COLOR
                                    : EPISODES_COLOR
                                  : GENRE_PALETTE[idx % GENRE_PALETTE.length]
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<StatsTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex-1 w-full space-y-2">
                    {donutData.map((entry, idx) => {
                      const total = donutData.reduce(
                        (sum, d) => sum + d.value,
                        0,
                      );
                      const pct =
                        total > 0 ? Math.round((entry.value / total) * 100) : 0;
                      const color =
                        dimension === 'month'
                          ? entry.name === 'Movies'
                            ? MOVIES_COLOR
                            : EPISODES_COLOR
                          : GENRE_PALETTE[idx % GENRE_PALETTE.length];
                      return (
                        <div
                          key={entry.name}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0 text-[#CBD5E1]">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{entry.name}</span>
                          </span>
                          <span className="font-mono text-[#94A3B8] tabular-nums shrink-0">
                            {entry.value} · {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <section className="lg:col-span-7 p-5 sm:p-6 rounded-xl bg-[#131720] border border-[#1E2330] space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  {dimension === 'genre' ? 'Genre Breakdown' : 'Monthly Log'}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Exact counts for each {dimension === 'genre' ? 'genre' : 'month'} in view.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E2432] text-xs font-medium text-[#94A3B8]">
                      <th className="py-2.5 pr-4">
                        {dimension === 'genre' ? 'Genre' : 'Month'}
                      </th>
                      <th className="py-2.5 px-3 text-right">Movies</th>
                      <th className="py-2.5 px-3 text-right">Episodes</th>
                      <th className="py-2.5 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A202D] text-sm">
                    {activeData.map((row) => {
                      const share =
                        tableTotalSum > 0
                          ? Math.round((row.total / tableTotalSum) * 100)
                          : 0;
                      return (
                        <tr key={row.name} className="hover:bg-[#171C27]">
                          <td className="py-2.5 pr-4">
                            <div className="font-medium text-[#F8FAFC]">
                              {row.name}
                            </div>
                            <div className="mt-1 h-1 w-24 bg-[#1C212E] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-amber-400"
                                style={{ width: `${share}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-[#CBD5E1] tabular-nums">
                            {row.movies}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-[#CBD5E1] tabular-nums">
                            {row.episodes}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-xs font-semibold text-[#F8FAFC] tabular-nums">
                            {row.total}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
