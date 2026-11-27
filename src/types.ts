export type MediaType = 'movie' | 'tv';

export interface MovieItem {
  id: string;
  externalId: string;
  title: string;
  year: number | null;
  posterUrl: string | null;
  genres: string[];
  cast: string;
  overview: string;
  watched: boolean;
  watchedAt: string | null;
  rating: number | null;
  addedAt: string;
}

export interface EpisodeItem {
  id: number;
  season: number;
  number: number;
  name: string;
  airdate: string | null;
  runtime: number | null;
  overview: string;
  stillUrl: string | null;
  watched: boolean;
  watchedAt?: string | null;
}

export interface TvShowItem {
  id: string;
  tvmazeId: number;
  title: string;
  year: number | null;
  posterUrl: string | null;
  network: string;
  status: string;
  genres: string[];
  overview: string;
  episodes: EpisodeItem[];
  addedAt: string;
}

export interface WatchlistItem {
  id: string;
  externalId: string;
  tvmazeId?: number;
  mediaType: MediaType;
  title: string;
  releaseDate: string; // YYYY-MM-DD or YYYY
  posterUrl: string | null;
  subtitle: string;
  overview: string;
  addedAt: string;
}

export interface SearchResult {
  externalId: string;
  source: 'tvmaze' | 'imdb';
  tvmazeId?: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterUrl: string | null;
  subtitle: string;
  genres: string[];
  overview: string;
  network?: string;
  status?: string;
}

export interface DiscoverUpcomingItem {
  externalId: string;
  tvmazeId?: number;
  mediaType: MediaType;
  title: string;
  releaseDate: string;
  posterUrl: string | null;
  subtitle: string;
  overview: string;
}

export interface LibraryState {
  movies: MovieItem[];
  tvShows: TvShowItem[];
  watchlist: WatchlistItem[];
}
