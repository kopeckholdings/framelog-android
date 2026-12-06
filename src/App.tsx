import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { MoviesView } from './components/MoviesView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { SearchAddModal } from './components/SearchAddModal.tsx';
import { ShowDetailDrawer } from './components/ShowDetailDrawer.tsx';
import { StatisticsView } from './components/StatisticsView.tsx';
import { TopBar } from './components/TopBar.tsx';
import type { NavTab } from './components/TopBar.tsx';
import { TvShowsView } from './components/TvShowsView.tsx';
import { WatchlistView } from './components/WatchlistView.tsx';
import type {
  DiscoverUpcomingItem,
  LibraryState,
  MediaType,
  MovieItem,
  SearchResult,
  TvShowItem,
  WatchlistItem,
} from './types.ts';
import {
  fetchStarterLibrary,
  fetchTvShowDetails,
  type ApiTvShowPayload,
} from './utils/mediaApi.ts';
import { exportJsonBackup } from './utils/backup.ts';
import {
  formatReleaseLabel,
  loadLibraryState,
  loadReleaseAlertsEnabled,
  normalizeLibraryState,
  saveLibraryState,
  saveReleaseAlertsEnabled,
} from './utils/storage.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [library, setLibrary] = useState<LibraryState>(() => {
    return (
      loadLibraryState() ?? {
        movies: [],
        tvShows: [],
        watchlist: [],
      }
    );
  });
  const [isLoadingStarter, setIsLoadingStarter] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalFilter, setAddModalFilter] = useState<'all' | 'movie' | 'tv'>(
    'all',
  );
  const [selectedShowId, setSelectedShowId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [releaseAlertsEnabled, setReleaseAlertsEnabled] = useState<boolean>(() =>
    loadReleaseAlertsEnabled(),
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Seed initial library from live public APIs on first run
  useEffect(() => {
    const existing = loadLibraryState();
    if (existing) return;

    let cancelled = false;
    setIsLoadingStarter(true);
    fetchStarterLibrary()
      .then((data: LibraryState | null) => {
        if (cancelled || !data) return;
        const normalized = normalizeLibraryState(data);
        if (!normalized) return;
        setLibrary(normalized);
        saveLibraryState(normalized);
      })
      .catch(() => {
        // Keep empty state cleanly if offline
      })
      .finally(() => {
        if (!cancelled) setIsLoadingStarter(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist every library change
  useEffect(() => {
    saveLibraryState(library);
  }, [library]);

  const existingExternalIds = useMemo(() => {
    const set = new Set<string>();
    for (const m of library.movies) set.add(m.externalId);
    for (const s of library.tvShows) set.add(`tvmaze:${s.tvmazeId}`);
    return set;
  }, [library.movies, library.tvShows]);

  const watchlistExternalIds = useMemo(() => {
    const set = new Set<string>();
    for (const w of library.watchlist) set.add(w.externalId);
    return set;
  }, [library.watchlist]);

  const selectedShow = useMemo(
    () => library.tvShows.find((s) => s.id === selectedShowId) ?? null,
    [library.tvShows, selectedShowId],
  );

  const releasedWatchlistCount = useMemo(() => {
    if (!releaseAlertsEnabled) return 0;
    return library.watchlist.filter(
      (w) => formatReleaseLabel(w.releaseDate).isReleased,
    ).length;
  }, [library.watchlist, releaseAlertsEnabled]);

  const handleToggleReleaseAlerts = (enabled: boolean) => {
    setReleaseAlertsEnabled(enabled);
    saveReleaseAlertsEnabled(enabled);
    showToast(enabled ? 'Release alerts enabled' : 'Release alerts disabled');
  };

  const openAddModal = (filter: 'all' | 'movie' | 'tv' = 'all') => {
    setAddModalFilter(filter);
    setAddModalOpen(true);
  };

  const handleAddToLibrary = async (item: SearchResult) => {
    const now = new Date().toISOString();

    if (item.mediaType === 'movie') {
      if (library.movies.some((m) => m.externalId === item.externalId)) return;
      const newMovie: MovieItem = {
        id: `mov-${item.externalId}-${Date.now()}`,
        externalId: item.externalId,
        title: item.title,
        year: item.year,
        posterUrl: item.posterUrl,
        genres: item.genres,
        cast: item.subtitle,
        overview: item.overview,
        watched: false,
        watchedAt: null,
        rating: null,
        addedAt: now,
      };
      setLibrary((prev) => ({
        ...prev,
        movies: [newMovie, ...prev.movies],
        watchlist: prev.watchlist.filter((w) => w.externalId !== item.externalId),
      }));
      showToast(`Added "${item.title}" to Movies`);
      return;
    }

    // TV Show: fetch full episode list from TVMaze
    if (
      item.tvmazeId &&
      library.tvShows.some((s) => s.tvmazeId === item.tvmazeId)
    ) {
      return;
    }

    let showData: ApiTvShowPayload | null = null;
    if (item.tvmazeId) {
      showData = await fetchTvShowDetails(item.tvmazeId);
    }

    const newShow: TvShowItem = {
      id: `tv-${item.externalId}-${Date.now()}`,
      tvmazeId: showData?.tvmazeId ?? item.tvmazeId ?? 0,
      title: showData?.title ?? item.title,
      year: showData?.year ?? item.year,
      posterUrl: showData?.posterUrl ?? item.posterUrl,
      network: showData?.network ?? item.network ?? 'Television',
      status: showData?.status ?? item.status ?? 'Running',
      genres: showData?.genres ?? item.genres,
      overview: showData?.overview ?? item.overview,
      episodes: showData?.episodes ?? [],
      addedAt: now,
    };

    setLibrary((prev) => ({
      ...prev,
      tvShows: [newShow, ...prev.tvShows],
      watchlist: prev.watchlist.filter((w) => w.externalId !== item.externalId),
    }));
    showToast(
      `Added "${newShow.title}" (${newShow.episodes.length} episodes)`,
    );
  };

  const handleAddToWatchlist = (
    item: SearchResult,
    customReleaseDate?: string,
  ) => {
    if (library.watchlist.some((w) => w.externalId === item.externalId)) return;
    const now = new Date().toISOString();
    const releaseDate =
      customReleaseDate ||
      (item.year && item.year >= 2026 ? `${item.year}-12-01` : '2026-12-18');

    const entry: WatchlistItem = {
      id: `wl-${item.externalId}-${Date.now()}`,
      externalId: item.externalId,
      tvmazeId: item.tvmazeId,
      mediaType: item.mediaType,
      title: item.title,
      releaseDate,
      posterUrl: item.posterUrl,
      subtitle: item.subtitle,
      overview: item.overview,
      addedAt: now,
    };

    setLibrary((prev) => ({
      ...prev,
      watchlist: [entry, ...prev.watchlist],
    }));
    showToast(`Added "${item.title}" to Upcoming Watchlist`);
  };

  const handleAddCustom = (payload: {
    mediaType: MediaType;
    destination: 'library' | 'watchlist';
    title: string;
    yearOrDate: string;
    subtitle: string;
    overview: string;
  }) => {
    const now = new Date().toISOString();
    const customId = `custom-${Date.now()}`;

    if (payload.destination === 'watchlist') {
      const entry: WatchlistItem = {
        id: `wl-${customId}`,
        externalId: customId,
        mediaType: payload.mediaType,
        title: payload.title,
        releaseDate: payload.yearOrDate || '2026-12-18',
        posterUrl: null,
        subtitle: payload.subtitle || (payload.mediaType === 'tv' ? 'TV Series' : 'Movie'),
        overview: payload.overview,
        addedAt: now,
      };
      setLibrary((prev) => ({
        ...prev,
        watchlist: [entry, ...prev.watchlist],
      }));
      showToast(`Added "${payload.title}" to Watchlist`);
      return;
    }

    if (payload.mediaType === 'movie') {
      const parsedYear = Number(payload.yearOrDate);
      const movie: MovieItem = {
        id: `mov-${customId}`,
        externalId: customId,
        title: payload.title,
        year: Number.isFinite(parsedYear) && parsedYear > 1800 ? parsedYear : null,
        posterUrl: null,
        genres: [],
        cast: payload.subtitle,
        overview: payload.overview,
        watched: false,
        watchedAt: null,
        rating: null,
        addedAt: now,
      };
      setLibrary((prev) => ({
        ...prev,
        movies: [movie, ...prev.movies],
      }));
      showToast(`Added "${payload.title}" to Movies`);
    } else {
      const parsedYear = Number(payload.yearOrDate);
      const show: TvShowItem = {
        id: `tv-${customId}`,
        tvmazeId: 0,
        title: payload.title,
        year: Number.isFinite(parsedYear) && parsedYear > 1800 ? parsedYear : null,
        posterUrl: null,
        network: payload.subtitle || 'Custom Series',
        status: 'Tracking',
        genres: [],
        overview: payload.overview,
        episodes: [
          {
            id: Date.now(),
            season: 1,
            number: 1,
            name: 'Episode 1',
            airdate: null,
            runtime: null,
            overview: '',
            stillUrl: null,
            watched: false,
          },
        ],
        addedAt: now,
      };
      setLibrary((prev) => ({
        ...prev,
        tvShows: [show, ...prev.tvShows],
      }));
      showToast(`Added "${payload.title}" to TV Shows`);
    }
  };

  const handleToggleMovieWatched = (movieId: string) => {
    const now = new Date().toISOString();
    setLibrary((prev) => ({
      ...prev,
      movies: prev.movies.map((m) =>
        m.id === movieId
          ? {
              ...m,
              watched: !m.watched,
              watchedAt: !m.watched ? now : null,
            }
          : m,
      ),
    }));
  };

  const handleRateMovie = (movieId: string, rating: number | null) => {
    setLibrary((prev) => ({
      ...prev,
      movies: prev.movies.map((m) =>
        m.id === movieId ? { ...m, rating } : m,
      ),
    }));
  };

  const handleRemoveMovie = (movieId: string) => {
    setLibrary((prev) => ({
      ...prev,
      movies: prev.movies.filter((m) => m.id !== movieId),
    }));
  };

  const handleToggleEpisode = (showId: string, episodeId: number) => {
    const now = new Date().toISOString();
    setLibrary((prev) => ({
      ...prev,
      tvShows: prev.tvShows.map((show) =>
        show.id === showId
          ? {
              ...show,
              episodes: show.episodes.map((ep) =>
                ep.id === episodeId
                  ? {
                      ...ep,
                      watched: !ep.watched,
                      watchedAt: !ep.watched ? now : null,
                    }
                  : ep,
              ),
            }
          : show,
      ),
    }));
  };

  const handleToggleSeason = (
    showId: string,
    season: number,
    watched: boolean,
  ) => {
    const now = new Date().toISOString();
    setLibrary((prev) => ({
      ...prev,
      tvShows: prev.tvShows.map((show) =>
        show.id === showId
          ? {
              ...show,
              episodes: show.episodes.map((ep) =>
                ep.season === season
                  ? { ...ep, watched, watchedAt: watched ? now : null }
                  : ep,
              ),
            }
          : show,
      ),
    }));
  };

  const handleMarkAllWatched = (showId: string, watched: boolean) => {
    const now = new Date().toISOString();
    setLibrary((prev) => ({
      ...prev,
      tvShows: prev.tvShows.map((show) =>
        show.id === showId
          ? {
              ...show,
              episodes: show.episodes.map((ep) => ({
                ...ep,
                watched,
                watchedAt: watched ? now : null,
              })),
            }
          : show,
      ),
    }));
  };

  const handleRefreshEpisodes = async (showId: string, tvmazeId: number) => {
    const fresh = await fetchTvShowDetails(tvmazeId);
    if (!fresh) return;
    setLibrary((prev) => ({
      ...prev,
      tvShows: prev.tvShows.map((existing) => {
        if (existing.id !== showId) return existing;
        const existingMap = new Map(
          existing.episodes.map((e) => [e.id, e]),
        );
        const mergedEpisodes = fresh.episodes.map((ep) => {
          const prevEp = existingMap.get(ep.id);
          return {
            ...ep,
            watched: prevEp?.watched ?? false,
            watchedAt: prevEp?.watchedAt ?? null,
          };
        });
        return {
          ...existing,
          status: fresh.status,
          posterUrl: fresh.posterUrl || existing.posterUrl,
          episodes: mergedEpisodes,
        };
      }),
    }));
    showToast('Episode list synced with TVMaze');
  };

  const handleAddManualEpisode = (
    showId: string,
    payload: { season: number; number: number; name: string },
  ) => {
    setLibrary((prev) => ({
      ...prev,
      tvShows: prev.tvShows.map((show) =>
        show.id === showId
          ? {
              ...show,
              episodes: [
                ...show.episodes,
                {
                  id: Date.now(),
                  season: payload.season,
                  number: payload.number,
                  name: payload.name,
                  airdate: null,
                  runtime: null,
                  overview: '',
                  stillUrl: null,
                  watched: false,
                },
              ],
            }
          : show,
      ),
    }));
  };

  const handleRemoveShow = (showId: string) => {
    setLibrary((prev) => ({
      ...prev,
      tvShows: prev.tvShows.filter((s) => s.id !== showId),
    }));
  };

  const handleUpdateReleaseDate = (id: string, releaseDate: string) => {
    setLibrary((prev) => ({
      ...prev,
      watchlist: prev.watchlist.map((item) =>
        item.id === id ? { ...item, releaseDate } : item,
      ),
    }));
  };

  const handleMoveToLibrary = async (item: WatchlistItem) => {
    const asSearchResult: SearchResult = {
      externalId: item.externalId,
      source: item.tvmazeId ? 'tvmaze' : 'imdb',
      tvmazeId: item.tvmazeId,
      mediaType: item.mediaType,
      title: item.title,
      year: Number(item.releaseDate.slice(0, 4)) || null,
      posterUrl: item.posterUrl,
      subtitle: item.subtitle,
      genres: [],
      overview: item.overview,
    };
    await handleAddToLibrary(asSearchResult);
    setLibrary((prev) => ({
      ...prev,
      watchlist: prev.watchlist.filter((w) => w.id !== item.id),
    }));
  };

  const handleRemoveWatchlistItem = (id: string) => {
    setLibrary((prev) => ({
      ...prev,
      watchlist: prev.watchlist.filter((w) => w.id !== id),
    }));
  };

  const handleAddDiscoveredToWatchlist = (item: DiscoverUpcomingItem) => {
    if (library.watchlist.some((w) => w.externalId === item.externalId)) return;
    const entry: WatchlistItem = {
      id: `wl-${item.externalId}-${Date.now()}`,
      externalId: item.externalId,
      tvmazeId: item.tvmazeId,
      mediaType: item.mediaType,
      title: item.title,
      releaseDate: item.releaseDate,
      posterUrl: item.posterUrl,
      subtitle: item.subtitle,
      overview: item.overview,
      addedAt: new Date().toISOString(),
    };
    setLibrary((prev) => ({
      ...prev,
      watchlist: [entry, ...prev.watchlist],
    }));
    showToast(`Added "${item.title}" to Watchlist`);
  };

  const handleExportJson = async () => {
    const filename = `framelog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const content = JSON.stringify(library, null, 2);
    const outcome = await exportJsonBackup(filename, content);
    if (outcome === 'saved') {
      showToast('Backup saved');
    } else if (outcome === 'shared') {
      showToast('Backup ready to save or share');
    } else if (outcome === 'copied') {
      showToast('Backup JSON copied to clipboard');
    } else if (outcome === 'failed') {
      showToast('Unable to export backup on this device');
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as unknown;
        const normalized = normalizeLibraryState(parsed);
        if (!normalized) {
          showToast('Invalid JSON backup file');
          return;
        }
        setLibrary(normalized);
        showToast('Library imported successfully');
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0C0E13] text-[#F1F5F9] pb-[var(--app-safe-bottom)]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAddModal={() => openAddModal('all')}
        releasedAlertCount={releasedWatchlistCount}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-10">
        {activeTab === 'overview' && (
          <OverviewView
            movies={library.movies}
            tvShows={library.tvShows}
            watchlist={library.watchlist}
            isLoadingStarter={isLoadingStarter}
            releaseAlertsEnabled={releaseAlertsEnabled}
            onToggleReleaseAlerts={handleToggleReleaseAlerts}
            onNavigate={setActiveTab}
            onOpenAddModal={(filter) => openAddModal(filter ?? 'all')}
            onToggleMovieWatched={handleToggleMovieWatched}
            onToggleEpisode={handleToggleEpisode}
            onSelectShow={(id) => setSelectedShowId(id)}
          />
        )}

        {activeTab === 'movies' && (
          <MoviesView
            movies={library.movies}
            onToggleWatched={handleToggleMovieWatched}
            onRateMovie={handleRateMovie}
            onRemoveMovie={handleRemoveMovie}
            onOpenAddMovie={() => openAddModal('movie')}
          />
        )}

        {activeTab === 'tv' && (
          <TvShowsView
            tvShows={library.tvShows}
            onToggleEpisode={handleToggleEpisode}
            onSelectShow={(id) => setSelectedShowId(id)}
            onOpenAddTv={() => openAddModal('tv')}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistView
            watchlist={library.watchlist}
            watchlistExternalIds={watchlistExternalIds}
            releaseAlertsEnabled={releaseAlertsEnabled}
            onToggleReleaseAlerts={handleToggleReleaseAlerts}
            onUpdateReleaseDate={handleUpdateReleaseDate}
            onMoveToLibrary={handleMoveToLibrary}
            onRemoveWatchlistItem={handleRemoveWatchlistItem}
            onAddDiscoveredToWatchlist={handleAddDiscoveredToWatchlist}
            onOpenAddModal={() => openAddModal('all')}
          />
        )}

        {activeTab === 'stats' && (
          <StatisticsView
            movies={library.movies}
            tvShows={library.tvShows}
            onNavigate={setActiveTab}
          />
        )}
      </main>

      <footer className="border-t border-[#1A1F2B] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>
            FrameLog · Artwork &amp; episode data sourced via TVMaze &amp; IMDb
            public catalogs
          </span>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Backup</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Import Backup</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>
      </footer>

      <SearchAddModal
        isOpen={addModalOpen}
        initialFilter={addModalFilter}
        existingExternalIds={existingExternalIds}
        watchlistExternalIds={watchlistExternalIds}
        onClose={() => setAddModalOpen(false)}
        onAddToLibrary={handleAddToLibrary}
        onAddToWatchlist={handleAddToWatchlist}
        onAddCustom={handleAddCustom}
      />

      <ShowDetailDrawer
        show={selectedShow}
        onClose={() => setSelectedShowId(null)}
        onToggleEpisode={handleToggleEpisode}
        onToggleSeason={handleToggleSeason}
        onMarkAllWatched={handleMarkAllWatched}
        onRefreshEpisodes={handleRefreshEpisodes}
        onAddManualEpisode={handleAddManualEpisode}
        onRemoveShow={handleRemoveShow}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(1.25rem+var(--app-safe-bottom))] right-5 z-50 px-4 py-2.5 bg-[#181D29] border border-amber-400/40 text-sm font-medium text-[#F8FAFC] rounded-lg shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
