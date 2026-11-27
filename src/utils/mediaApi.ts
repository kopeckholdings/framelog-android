import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type {
  DiscoverUpcomingItem,
  EpisodeItem,
  LibraryState,
  SearchResult,
} from '../types.ts';

export interface ApiTvShowPayload {
  tvmazeId: number;
  title: string;
  year: number | null;
  posterUrl: string | null;
  network: string;
  status: string;
  genres: string[];
  overview: string;
  episodes: EpisodeItem[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function stripHtml(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function toHttpsUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  return rawUrl.replace(/^http:\/\//i, 'https://');
}

async function nativeGetJson<T>(url: string): Promise<T | null> {
  try {
    const res = await CapacitorHttp.get({
      url,
      headers: {
        Accept: 'application/json',
      },
      connectTimeout: 8000,
      readTimeout: 8000,
    });
    if (res.status < 200 || res.status >= 300) return null;
    if (typeof res.data === 'string') {
      return JSON.parse(res.data) as T;
    }
    return res.data as T;
  } catch {
    return null;
  }
}

interface TvMazeShowRaw {
  id: number;
  name: string;
  language?: string;
  genres?: string[];
  status?: string;
  premiered?: string | null;
  summary?: string | null;
  network?: { name?: string } | null;
  webChannel?: { name?: string } | null;
  image?: { medium?: string; original?: string } | null;
  _embedded?: {
    episodes?: Array<{
      id: number;
      season: number;
      number: number | null;
      name: string;
      airdate?: string | null;
      runtime?: number | null;
      summary?: string | null;
      image?: { medium?: string; original?: string } | null;
    }>;
  };
}

interface TvMazeSearchEntry {
  show: TvMazeShowRaw;
}

interface ImdbSuggestionItem {
  id: string;
  l: string;
  q?: string;
  qid?: string;
  s?: string;
  y?: number;
  i?: {
    imageUrl?: string;
  };
}

interface ImdbSuggestionResponse {
  d?: ImdbSuggestionItem[];
}

interface TvMazeScheduleEntry {
  name: string;
  season: number;
  number: number | null;
  airdate: string;
  summary?: string | null;
  show?: TvMazeShowRaw;
  _embedded?: {
    show?: TvMazeShowRaw;
  };
}

async function nativeSearchImdbMovies(query: string): Promise<SearchResult[]> {
  const cleaned = query.trim().toLowerCase();
  if (!cleaned) return [];
  const firstCharMatch = cleaned.match(/[a-z0-9]/);
  const bucket = firstCharMatch ? firstCharMatch[0] : 'a';
  const encodedQuery = encodeURIComponent(cleaned.replace(/\s+/g, '_'));
  const url = `https://v3.sg.media-imdb.com/suggestion/${bucket}/${encodedQuery}.json`;

  const data = await nativeGetJson<ImdbSuggestionResponse>(url);
  if (!data?.d) return [];

  const results: SearchResult[] = [];
  for (const item of data.d) {
    if (!item.id || !item.l) continue;
    const isMovie =
      item.qid === 'movie' || item.q === 'feature' || item.qid === 'tvMovie';
    if (!isMovie) continue;
    results.push({
      externalId: `imdb:${item.id}`,
      source: 'imdb',
      mediaType: 'movie',
      title: item.l,
      year: typeof item.y === 'number' ? item.y : null,
      posterUrl: toHttpsUrl(item.i?.imageUrl),
      subtitle: item.s || 'Feature Film',
      genres: [],
      overview: item.s ? `Featuring ${item.s}.` : 'Feature film indexed via IMDb.',
    });
  }
  return results.slice(0, 12);
}

async function nativeSearchTvMazeShows(query: string): Promise<SearchResult[]> {
  const cleaned = query.trim();
  if (!cleaned) return [];
  const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(cleaned)}`;
  const data = await nativeGetJson<TvMazeSearchEntry[]>(url);
  if (!Array.isArray(data)) return [];

  return data.slice(0, 12).map((entry) => {
    const show = entry.show;
    const yearMatch = show.premiered?.match(/^(\d{4})/);
    const networkName =
      show.webChannel?.name || show.network?.name || 'Streaming / Broadcast';
    return {
      externalId: `tvmaze:${show.id}`,
      source: 'tvmaze',
      tvmazeId: show.id,
      mediaType: 'tv',
      title: show.name,
      year: yearMatch ? Number(yearMatch[1]) : null,
      posterUrl: toHttpsUrl(show.image?.original || show.image?.medium),
      subtitle: `${networkName}${show.status ? ` · ${show.status}` : ''}`,
      genres: Array.isArray(show.genres) ? show.genres.slice(0, 3) : [],
      overview: stripHtml(show.summary) || 'Television series indexed via TVMaze.',
      network: networkName,
      status: show.status || 'Unknown',
    };
  });
}

async function nativeFetchTvShowDetails(
  tvmazeId: number,
): Promise<ApiTvShowPayload | null> {
  const url = `https://api.tvmaze.com/shows/${tvmazeId}?embed=episodes`;
  const show = await nativeGetJson<TvMazeShowRaw>(url);
  if (!show || !show.id) return null;

  const yearMatch = show.premiered?.match(/^(\d{4})/);
  const networkName =
    show.webChannel?.name || show.network?.name || 'Streaming / Broadcast';

  const rawEpisodes = show._embedded?.episodes || [];
  const episodes: EpisodeItem[] = rawEpisodes
    .filter((ep) => typeof ep.season === 'number' && typeof ep.number === 'number')
    .map((ep) => ({
      id: ep.id,
      season: ep.season,
      number: ep.number as number,
      name: ep.name || `Episode ${ep.number}`,
      airdate: ep.airdate || null,
      runtime: typeof ep.runtime === 'number' ? ep.runtime : null,
      overview: stripHtml(ep.summary),
      stillUrl: toHttpsUrl(ep.image?.medium || ep.image?.original),
      watched: false,
    }));

  return {
    tvmazeId: show.id,
    title: show.name,
    year: yearMatch ? Number(yearMatch[1]) : null,
    posterUrl: toHttpsUrl(show.image?.original || show.image?.medium),
    network: networkName,
    status: show.status || 'Running',
    genres: Array.isArray(show.genres) ? show.genres.slice(0, 3) : [],
    overview: stripHtml(show.summary) || 'Television series.',
    episodes,
  };
}

function getIsoDateOffset(daysFromToday: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

const UPCOMING_FILM_CURATION = [
  { query: 'Dune: Part Three', expectedReleaseDate: '2026-12-18' },
  { query: 'Avengers: Doomsday', expectedReleaseDate: '2026-12-18' },
  { query: 'The Batman Part II', expectedReleaseDate: '2027-10-01' },
  { query: 'Spider-Man: Brand New Day', expectedReleaseDate: '2026-07-31' },
  { query: 'The Odyssey', expectedReleaseDate: '2026-07-17' },
  { query: 'Shrek 5', expectedReleaseDate: '2027-06-30' },
  { query: 'Toy Story 5', expectedReleaseDate: '2026-06-19' },
  { query: 'Project Hail Mary', expectedReleaseDate: '2026-03-20' },
];

export async function searchMedia(
  query: string,
  type: 'all' | 'movie' | 'tv',
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  if (Capacitor.isNativePlatform() && !API_BASE) {
    const tasks: Array<Promise<SearchResult[]>> = [];
    if (type === 'all' || type === 'movie') {
      tasks.push(nativeSearchImdbMovies(query));
    }
    if (type === 'all' || type === 'tv') {
      tasks.push(nativeSearchTvMazeShows(query));
    }
    const settled = await Promise.all(tasks);
    const merged: SearchResult[] = [];
    const maxLen = Math.max(...settled.map((l) => l.length), 0);
    for (let i = 0; i < maxLen; i += 1) {
      for (const list of settled) {
        if (list[i]) merged.push(list[i]);
      }
    }
    return merged.slice(0, 20);
  }

  const res = await fetch(
    `${API_BASE}/api/search?q=${encodeURIComponent(query)}&type=${encodeURIComponent(type)}`,
    { signal },
  );
  if (!res.ok) throw new Error('Search failed');
  const data = (await res.json()) as { results?: SearchResult[] };
  return Array.isArray(data.results) ? data.results : [];
}

export async function fetchTvShowDetails(
  tvmazeId: number,
): Promise<ApiTvShowPayload | null> {
  if (Capacitor.isNativePlatform() && !API_BASE) {
    return nativeFetchTvShowDetails(tvmazeId);
  }

  const res = await fetch(`${API_BASE}/api/tv/${tvmazeId}`);
  if (!res.ok) return null;
  const json = (await res.json()) as { show?: ApiTvShowPayload };
  return json.show ?? null;
}

export async function fetchDiscoverUpcoming(): Promise<DiscoverUpcomingItem[]> {
  if (Capacitor.isNativePlatform() && !API_BASE) {
    const upcomingMoviesPromise = Promise.all(
      UPCOMING_FILM_CURATION.map(async ({ query, expectedReleaseDate }) => {
        const hits = await nativeSearchImdbMovies(query);
        const best = hits[0];
        if (!best) return null;
        return {
          externalId: best.externalId,
          mediaType: 'movie' as const,
          title: best.title,
          releaseDate: expectedReleaseDate,
          posterUrl: best.posterUrl,
          subtitle: best.subtitle,
          overview: best.overview,
        };
      }),
    );

    const targetDates = [getIsoDateOffset(1), getIsoDateOffset(2), getIsoDateOffset(3)];
    const upcomingTvPromise = Promise.all(
      targetDates.map((d) =>
        nativeGetJson<TvMazeScheduleEntry[]>(
          `https://api.tvmaze.com/schedule/web?date=${encodeURIComponent(d)}`,
        ),
      ),
    );

    const [movieResults, tvPages] = await Promise.all([
      upcomingMoviesPromise,
      upcomingTvPromise,
    ]);

    const items: DiscoverUpcomingItem[] = [];
    for (const m of movieResults) {
      if (m) items.push(m);
    }

    const seenShowIds = new Set<number>();
    for (const page of tvPages) {
      if (!Array.isArray(page)) continue;
      for (const entry of page) {
        const show = entry._embedded?.show || entry.show;
        if (!show || !show.id || seenShowIds.has(show.id)) continue;
        if (show.language && show.language !== 'English') continue;
        if (!show.image?.medium && !show.image?.original) continue;
        seenShowIds.add(show.id);

        const network =
          show.webChannel?.name || show.network?.name || 'Streaming';
        const epTag =
          typeof entry.season === 'number' && typeof entry.number === 'number'
            ? `S${String(entry.season).padStart(2, '0')}E${String(entry.number).padStart(2, '0')} · ${entry.name}`
            : entry.name;

        items.push({
          externalId: `tvmaze:${show.id}`,
          tvmazeId: show.id,
          mediaType: 'tv',
          title: show.name,
          releaseDate: entry.airdate || getIsoDateOffset(1),
          posterUrl: toHttpsUrl(show.image?.original || show.image?.medium),
          subtitle: `${network} · ${epTag}`,
          overview: stripHtml(entry.summary || show.summary) || 'Upcoming scheduled airing.',
        });
        if (seenShowIds.size >= 8) break;
      }
      if (seenShowIds.size >= 8) break;
    }

    return items;
  }

  const res = await fetch(`${API_BASE}/api/discover/upcoming`);
  if (!res.ok) throw new Error('Failed to load upcoming releases');
  const data = (await res.json()) as { items?: DiscoverUpcomingItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchStarterLibrary(): Promise<LibraryState | null> {
  if (Capacitor.isNativePlatform() && !API_BASE) {
    const now = new Date().toISOString();
    const [
      duneHits,
      substanceHits,
      sinnersHits,
      duneThreeHits,
      batmanTwoHits,
      severanceShow,
      bearShow,
    ] = await Promise.all([
      nativeSearchImdbMovies('Dune: Part Two'),
      nativeSearchImdbMovies('The Substance'),
      nativeSearchImdbMovies('Sinners'),
      nativeSearchImdbMovies('Dune: Part Three'),
      nativeSearchImdbMovies('The Batman Part II'),
      nativeFetchTvShowDetails(44933),
      nativeFetchTvShowDetails(60760),
    ]);

    const movies: LibraryState['movies'] = [];
    for (const item of [
      {
        hit: duneHits[0],
        fallbackYear: 2024,
        watched: true,
        rating: 5,
        genres: ['Sci-Fi', 'Adventure'],
      },
      {
        hit: substanceHits[0],
        fallbackYear: 2024,
        watched: true,
        rating: 4,
        genres: ['Drama', 'Horror'],
      },
      {
        hit: sinnersHits[0],
        fallbackYear: 2025,
        watched: false,
        rating: null,
        genres: ['Thriller', 'Drama'],
      },
    ]) {
      if (item.hit) {
        movies.push({
          id: `mov-${item.hit.externalId}`,
          externalId: item.hit.externalId,
          title: item.hit.title,
          year: item.hit.year || item.fallbackYear,
          posterUrl: item.hit.posterUrl,
          genres: item.genres,
          cast: item.hit.subtitle,
          overview: item.hit.overview,
          watched: item.watched,
          watchedAt: item.watched ? now : null,
          rating: item.rating,
          addedAt: now,
        });
      }
    }

    const tvShows: LibraryState['tvShows'] = [];
    if (severanceShow) {
      tvShows.push({
        id: `tv-tvmaze:${severanceShow.tvmazeId}`,
        tvmazeId: severanceShow.tvmazeId,
        title: severanceShow.title,
        year: severanceShow.year,
        posterUrl: severanceShow.posterUrl,
        network: severanceShow.network,
        status: severanceShow.status,
        genres: severanceShow.genres,
        overview: severanceShow.overview,
        episodes: severanceShow.episodes.map((ep) => ({
          ...ep,
          watched: ep.season === 1 || (ep.season === 2 && ep.number <= 2),
        })),
        addedAt: now,
      });
    }
    if (bearShow) {
      tvShows.push({
        id: `tv-tvmaze:${bearShow.tvmazeId}`,
        tvmazeId: bearShow.tvmazeId,
        title: bearShow.title,
        year: bearShow.year,
        posterUrl: bearShow.posterUrl,
        network: bearShow.network,
        status: bearShow.status,
        genres: bearShow.genres,
        overview: bearShow.overview,
        episodes: bearShow.episodes.map((ep) => ({
          ...ep,
          watched: ep.season === 1 && ep.number <= 4,
        })),
        addedAt: now,
      });
    }

    const watchlist: LibraryState['watchlist'] = [];
    if (duneThreeHits[0]) {
      watchlist.push({
        id: `wl-${duneThreeHits[0].externalId}`,
        externalId: duneThreeHits[0].externalId,
        mediaType: 'movie',
        title: duneThreeHits[0].title,
        releaseDate: getIsoDateOffset(22),
        posterUrl: duneThreeHits[0].posterUrl,
        subtitle: duneThreeHits[0].subtitle,
        overview: duneThreeHits[0].overview,
        addedAt: now,
      });
    }
    if (batmanTwoHits[0]) {
      watchlist.push({
        id: `wl-${batmanTwoHits[0].externalId}`,
        externalId: batmanTwoHits[0].externalId,
        mediaType: 'movie',
        title: batmanTwoHits[0].title,
        releaseDate: getIsoDateOffset(95),
        posterUrl: batmanTwoHits[0].posterUrl,
        subtitle: batmanTwoHits[0].subtitle,
        overview: batmanTwoHits[0].overview,
        addedAt: now,
      });
    }

    return { movies, tvShows, watchlist };
  }

  const res = await fetch(`${API_BASE}/api/starter`);
  if (!res.ok) return null;
  return (await res.json()) as LibraryState;
}
