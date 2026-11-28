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

export function loadLibraryState(): LibraryState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    return {
      movies: Array.isArray(parsed.movies) ? parsed.movies : [],
      tvShows: Array.isArray(parsed.tvShows) ? parsed.tvShows : [],
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
    };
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
