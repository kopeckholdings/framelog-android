import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import type {
  DiscoverUpcomingItem,
  EpisodeItem,
  LibraryState,
  SearchResult,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_POSTER_HOSTS = new Set([
  'static.tvmaze.com',
  'm.media-amazon.com',
  'ia.media-imdb.com',
]);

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

function toProxiedPoster(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const httpsUrl = rawUrl.replace(/^http:\/\//i, 'https://');
    const parsedHttps = new URL(httpsUrl);
    if (!ALLOWED_POSTER_HOSTS.has(parsedHttps.hostname)) {
      return null;
    }
    return `/api/poster?url=${encodeURIComponent(parsedHttps.toString())}`;
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FrameLog/1.0',
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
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
  score: number;
  show: TvMazeShowRaw;
}

interface ImdbSuggestionItem {
  id: string;
  l: string; // title
  q?: string; // "feature", "TV series", "TV mini series", etc.
  qid?: string; // "movie", "tvSeries", "tvMiniSeries"
  s?: string; // cast/subtitle
  y?: number; // year
  i?: {
    imageUrl?: string;
    width?: number;
    height?: number;
  };
}

interface ImdbSuggestionResponse {
  d?: ImdbSuggestionItem[];
}

interface TvMazeScheduleEntry {
  id: number;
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

async function searchImdbMovies(query: string): Promise<SearchResult[]> {
  const cleaned = query.trim().toLowerCase();
  if (!cleaned) return [];
  const firstCharMatch = cleaned.match(/[a-z0-9]/);
  const bucket = firstCharMatch ? firstCharMatch[0] : 'a';
  const encodedQuery = encodeURIComponent(cleaned.replace(/\s+/g, '_'));
  const url = `https://v3.sg.media-imdb.com/suggestion/${bucket}/${encodedQuery}.json`;

  const data = await fetchJsonWithTimeout<ImdbSuggestionResponse>(url);
  if (!data?.d) return [];

  const results: SearchResult[] = [];
  for (const item of data.d) {
    if (!item.id || !item.l) continue;
    const isMovie =
      item.qid === 'movie' ||
      item.q === 'feature' ||
      item.qid === 'tvMovie';
    if (!isMovie) continue;

    results.push({
      externalId: `imdb:${item.id}`,
      source: 'imdb',
      mediaType: 'movie',
      title: item.l,
      year: typeof item.y === 'number' ? item.y : null,
      posterUrl: toProxiedPoster(item.i?.imageUrl),
      subtitle: item.s || 'Feature Film',
      genres: [],
      overview: item.s ? `Featuring ${item.s}.` : 'Feature film indexed via IMDb.',
    });
  }
  return results.slice(0, 12);
}

async function searchTvMazeShows(query: string): Promise<SearchResult[]> {
  const cleaned = query.trim();
  if (!cleaned) return [];
  const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(cleaned)}`;
  const data = await fetchJsonWithTimeout<TvMazeSearchEntry[]>(url);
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
      posterUrl: toProxiedPoster(show.image?.original || show.image?.medium),
      subtitle: `${networkName}${show.status ? ` · ${show.status}` : ''}`,
      genres: Array.isArray(show.genres) ? show.genres.slice(0, 3) : [],
      overview: stripHtml(show.summary) || 'Television series indexed via TVMaze.',
      network: networkName,
      status: show.status || 'Unknown',
    };
  });
}

async function fetchTvMazeShowWithEpisodes(tvmazeId: number): Promise<{
  tvmazeId: number;
  title: string;
  year: number | null;
  posterUrl: string | null;
  network: string;
  status: string;
  genres: string[];
  overview: string;
  episodes: EpisodeItem[];
} | null> {
  const url = `https://api.tvmaze.com/shows/${tvmazeId}?embed=episodes`;
  const show = await fetchJsonWithTimeout<TvMazeShowRaw>(url);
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
      stillUrl: toProxiedPoster(ep.image?.medium || ep.image?.original),
      watched: false,
    }));

  return {
    tvmazeId: show.id,
    title: show.name,
    year: yearMatch ? Number(yearMatch[1]) : null,
    posterUrl: toProxiedPoster(show.image?.original || show.image?.medium),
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

const UPCOMING_FILM_CURATION: Array<{
  query: string;
  expectedReleaseDate: string;
}> = [
  { query: 'Dune: Part Three', expectedReleaseDate: '2026-12-18' },
  { query: 'Avengers: Doomsday', expectedReleaseDate: '2026-12-18' },
  { query: 'The Batman Part II', expectedReleaseDate: '2027-10-01' },
  { query: 'Spider-Man: Brand New Day', expectedReleaseDate: '2026-07-31' },
  { query: 'The Odyssey', expectedReleaseDate: '2026-07-17' },
  { query: 'Shrek 5', expectedReleaseDate: '2027-06-30' },
  { query: 'Toy Story 5', expectedReleaseDate: '2026-06-19' },
  { query: 'Project Hail Mary', expectedReleaseDate: '2026-03-20' },
];

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Strict allowlisted image proxy to ensure public API posters load cleanly without referrer/CORS issues
  app.get('/api/poster', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).send('Missing url');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid url');
      return;
    }

    if (parsed.protocol !== 'https:' || !ALLOWED_POSTER_HOSTS.has(parsed.hostname)) {
      res.status(403).send('Host not allowed');
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const upstream = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'FrameLog/1.0',
          Accept: 'image/*',
        },
      });
      if (!upstream.ok) {
        res.status(404).send('Image unavailable');
        return;
      }

      if (upstream.url) {
        const finalUrl = new URL(upstream.url);
        if (finalUrl.protocol !== 'https:' || !ALLOWED_POSTER_HOSTS.has(finalUrl.hostname)) {
          res.status(403).send('Redirect host not allowed');
          return;
        }
      }

      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported media type');
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(502).send('Image fetch error');
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type : 'all';

    if (!q || q.length > 100) {
      res.json({ results: [] });
      return;
    }

    const tasks: Array<Promise<SearchResult[]>> = [];
    if (type === 'all' || type === 'movie') {
      tasks.push(searchImdbMovies(q));
    }
    if (type === 'all' || type === 'tv') {
      tasks.push(searchTvMazeShows(q));
    }

    const settled = await Promise.all(tasks);
    const merged: SearchResult[] = [];
    const maxLen = Math.max(...settled.map((list) => list.length), 0);
    for (let i = 0; i < maxLen; i += 1) {
      for (const list of settled) {
        if (list[i]) merged.push(list[i]);
      }
    }

    res.json({ results: merged.slice(0, 20) });
  });

  app.get('/api/tv/:tvmazeId', async (req: Request, res: Response) => {
    const rawId = req.params.tvmazeId;
    if (!/^\d+$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid TVMaze show ID' });
      return;
    }

    const show = await fetchTvMazeShowWithEpisodes(Number(rawId));
    if (!show) {
      res.status(404).json({ error: 'Show not found' });
      return;
    }

    res.json({ show });
  });

  app.get('/api/discover/upcoming', async (_req: Request, res: Response) => {
    const upcomingMoviesPromise = Promise.all(
      UPCOMING_FILM_CURATION.map(async ({ query, expectedReleaseDate }) => {
        const hits = await searchImdbMovies(query);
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
        fetchJsonWithTimeout<TvMazeScheduleEntry[]>(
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
          posterUrl: toProxiedPoster(show.image?.original || show.image?.medium),
          subtitle: `${network} · ${epTag}`,
          overview: stripHtml(entry.summary || show.summary) || 'Upcoming scheduled airing.',
        });
        if (seenShowIds.size >= 8) break;
      }
      if (seenShowIds.size >= 8) break;
    }

    res.json({ items });
  });

  app.get('/api/starter', async (_req: Request, res: Response) => {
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
      searchImdbMovies('Dune: Part Two'),
      searchImdbMovies('The Substance'),
      searchImdbMovies('Sinners'),
      searchImdbMovies('Dune: Part Three'),
      searchImdbMovies('The Batman Part II'),
      fetchTvMazeShowWithEpisodes(44933), // Severance
      fetchTvMazeShowWithEpisodes(60760), // The Bear
    ]);

    const movies: LibraryState['movies'] = [];
    const starterMovies = [
      {
        hit: duneHits[0],
        fallbackTitle: 'Dune: Part Two',
        fallbackYear: 2024,
        watched: true,
        rating: 5,
        genres: ['Sci-Fi', 'Adventure'],
      },
      {
        hit: substanceHits[0],
        fallbackTitle: 'The Substance',
        fallbackYear: 2024,
        watched: true,
        rating: 4,
        genres: ['Drama', 'Horror'],
      },
      {
        hit: sinnersHits[0],
        fallbackTitle: 'Sinners',
        fallbackYear: 2025,
        watched: false,
        rating: null,
        genres: ['Thriller', 'Drama'],
      },
    ];

    for (const item of starterMovies) {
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
      const episodes = severanceShow.episodes.map((ep) => ({
        ...ep,
        watched: ep.season === 1 || (ep.season === 2 && ep.number <= 2),
      }));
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
        episodes,
        addedAt: now,
      });
    }

    if (bearShow) {
      const episodes = bearShow.episodes.map((ep) => ({
        ...ep,
        watched: ep.season === 1 && ep.number <= 4,
      }));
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
        episodes,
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

    const state: LibraryState = { movies, tvShows, watchlist };
    res.json(state);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FrameLog running on http://0.0.0.0:${PORT}`);
  });
}

createServer();
