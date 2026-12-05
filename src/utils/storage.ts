import type { EpisodeItem, LibraryState, TvShowItem } from '../types.ts';

const STORAGE_KEY = 'framelog_library_v1';
const RELEASE_ALERTS_KEY = 'framelog_release_alerts_v1';

export function loadReleaseAlertsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(RELEASE_ALERTS_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveReleaseAlertsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(RELEASE_ALERTS_KEY, String(enabled));
  } catch {
    // Storage unavailable
  }
}

export function normalizeLibraryState(raw: unknown): LibraryState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as {
    movies?: unknown;
    tvShows?: unknown;
    watchlist?: unknown;
  };
  const now = new Date().toISOString();

  const movies = Array.isArray(parsed.movies)
    ? parsed.movies
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m, idx) => ({
          id: typeof m.id === 'string' && m.id ? m.id : `mov-recovered-${idx}`,
          externalId:
            typeof m.externalId === 'string' ? m.externalId : `recovered-${idx}`,
          title: typeof m.title === 'string' && m.title ? m.title : 'Untitled Movie',
          year: typeof m.year === 'number' && Number.isFinite(m.year) ? m.year : null,
          posterUrl: typeof m.posterUrl === 'string' ? m.posterUrl : null,
          genres: Array.isArray(m.genres)
            ? m.genres.filter((g): g is string => typeof g === 'string')
            : [],
          cast: typeof m.cast === 'string' ? m.cast : '',
          overview: typeof m.overview === 'string' ? m.overview : '',
          watched: Boolean(m.watched),
          watchedAt: typeof m.watchedAt === 'string' ? m.watchedAt : null,
          rating:
            typeof m.rating === 'number' && Number.isFinite(m.rating)
              ? m.rating
              : null,
          addedAt: typeof m.addedAt === 'string' && m.addedAt ? m.addedAt : now,
        }))
    : [];

  const tvShows = Array.isArray(parsed.tvShows)
    ? parsed.tvShows
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s, idx) => ({
          id: typeof s.id === 'string' && s.id ? s.id : `tv-recovered-${idx}`,
          tvmazeId:
            typeof s.tvmazeId === 'number' && Number.isFinite(s.tvmazeId)
              ? s.tvmazeId
              : 0,
          title: typeof s.title === 'string' && s.title ? s.title : 'Untitled Series',
          year: typeof s.year === 'number' && Number.isFinite(s.year) ? s.year : null,
          posterUrl: typeof s.posterUrl === 'string' ? s.posterUrl : null,
          network: typeof s.network === 'string' ? s.network : 'Television',
          status: typeof s.status === 'string' ? s.status : 'Running',
          genres: Array.isArray(s.genres)
            ? s.genres.filter((g): g is string => typeof g === 'string')
            : [],
          overview: typeof s.overview === 'string' ? s.overview : '',
          episodes: Array.isArray(s.episodes)
            ? s.episodes
                .filter(
                  (ep): ep is Record<string, unknown> =>
                    Boolean(ep && typeof ep === 'object'),
                )
                .map((ep, epIdx) => ({
                  id:
                    typeof ep.id === 'number' && Number.isFinite(ep.id)
                      ? ep.id
                      : epIdx + 1,
                  season:
                    typeof ep.season === 'number' && Number.isFinite(ep.season)
                      ? ep.season
                      : 1,
                  number:
                    typeof ep.number === 'number' && Number.isFinite(ep.number)
                      ? ep.number
                      : epIdx + 1,
                  name:
                    typeof ep.name === 'string' && ep.name
                      ? ep.name
                      : `Episode ${epIdx + 1}`,
                  airdate: typeof ep.airdate === 'string' ? ep.airdate : null,
                  runtime:
                    typeof ep.runtime === 'number' && Number.isFinite(ep.runtime)
                      ? ep.runtime
                      : null,
                  overview: typeof ep.overview === 'string' ? ep.overview : '',
                  stillUrl: typeof ep.stillUrl === 'string' ? ep.stillUrl : null,
                  watched: Boolean(ep.watched),
                  watchedAt:
                    typeof ep.watchedAt === 'string' ? ep.watchedAt : null,
                }))
            : [],
          addedAt: typeof s.addedAt === 'string' && s.addedAt ? s.addedAt : now,
        }))
    : [];

  const watchlist = Array.isArray(parsed.watchlist)
    ? parsed.watchlist
        .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
        .map((w, idx) => ({
          id: typeof w.id === 'string' && w.id ? w.id : `wl-recovered-${idx}`,
          externalId:
            typeof w.externalId === 'string' ? w.externalId : `recovered-wl-${idx}`,
          tvmazeId:
            typeof w.tvmazeId === 'number' && Number.isFinite(w.tvmazeId)
              ? w.tvmazeId
              : undefined,
          mediaType: w.mediaType === 'tv' ? ('tv' as const) : ('movie' as const),
          title: typeof w.title === 'string' && w.title ? w.title : 'Untitled Release',
          releaseDate: typeof w.releaseDate === 'string' ? w.releaseDate : '',
          posterUrl: typeof w.posterUrl === 'string' ? w.posterUrl : null,
          subtitle: typeof w.subtitle === 'string' ? w.subtitle : '',
          overview: typeof w.overview === 'string' ? w.overview : '',
          addedAt: typeof w.addedAt === 'string' && w.addedAt ? w.addedAt : now,
        }))
    : [];

  return { movies, tvShows, watchlist };
}

export function loadLibraryState(): LibraryState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return normalizeLibraryState(parsed);
  } catch {
    return null;
  }
}

export function saveLibraryState(state: LibraryState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function formatEpisodeCode(season: number, number: number): string {
  return `S${String(season).padStart(2, '0')}E${String(number).padStart(2, '0')}`;
}

export function getNextUnwatchedEpisode(show: TvShowItem): EpisodeItem | null {
  const sorted = [...show.episodes].sort((a, b) => {
    if (a.season !== b.season) return a.season - b.season;
    return a.number - b.number;
  });
  return sorted.find((ep) => !ep.watched) ?? null;
}

export function getShowProgress(show: TvShowItem): {
  watchedCount: number;
  totalCount: number;
  percent: number;
} {
  const totalCount = show.episodes.length;
  const watchedCount = show.episodes.filter((ep) => ep.watched).length;
  const percent = totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;
  return { watchedCount, totalCount, percent };
}

export function getDaysUntilRelease(releaseDate: string): number | null {
  if (!releaseDate) return null;
  const isoMatch = releaseDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!isoMatch) return null;
  const target = new Date(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T00:00:00Z`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffMs = target.getTime() - todayUtc;
  return Math.round(diffMs / 86400000);
}

export function formatReleaseLabel(releaseDate: string): {
  formattedDate: string;
  countdownText: string;
  isReleased: boolean;
  isSoon: boolean;
} {
  const days = getDaysUntilRelease(releaseDate);
  if (days === null) {
    return {
      formattedDate: releaseDate || 'TBA',
      countdownText: releaseDate ? `Expected ${releaseDate}` : 'Date TBA',
      isReleased: false,
      isSoon: false,
    };
  }

  const parsed = new Date(`${releaseDate.slice(0, 10)}T00:00:00Z`);
  const formattedDate = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  if (days < 0) {
    return {
      formattedDate,
      countdownText: 'Out now',
      isReleased: true,
      isSoon: true,
    };
  }
  if (days === 0) {
    return {
      formattedDate,
      countdownText: 'Releases today',
      isReleased: true,
      isSoon: true,
    };
  }
  if (days === 1) {
    return {
      formattedDate,
      countdownText: 'Releases tomorrow',
      isReleased: false,
      isSoon: true,
    };
  }
  return {
    formattedDate,
    countdownText: `In ${days} days`,
    isReleased: false,
    isSoon: days <= 30,
  };
}
