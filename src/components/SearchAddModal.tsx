import { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { MediaType, SearchResult } from '../types.ts';
import { PosterImage } from './PosterImage.tsx';

interface SearchAddModalProps {
  isOpen: boolean;
  initialMode?: 'search' | 'manual';
  initialFilter?: 'all' | 'movie' | 'tv';
  existingExternalIds: Set<string>;
  watchlistExternalIds: Set<string>;
  onClose: () => void;
  onAddToLibrary: (item: SearchResult) => Promise<void>;
  onAddToWatchlist: (item: SearchResult, customReleaseDate?: string) => void;
  onAddCustom: (payload: {
    mediaType: MediaType;
    destination: 'library' | 'watchlist';
    title: string;
    yearOrDate: string;
    subtitle: string;
    overview: string;
  }) => void;
}

const QUICK_QUERIES = [
  'Severance',
  'Dune',
  'The Bear',
  'Andor',
  'The Batman',
  'Fallout',
];

export function SearchAddModal({
  isOpen,
  initialMode = 'search',
  initialFilter = 'all',
  existingExternalIds,
  watchlistExternalIds,
  onClose,
  onAddToLibrary,
  onAddToWatchlist,
  onAddCustom,
}: SearchAddModalProps) {
  const [mode, setMode] = useState<'search' | 'manual'>(initialMode);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'tv'>(
    initialFilter,
  );
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [watchlistDraftId, setWatchlistDraftId] = useState<string | null>(null);
  const [watchlistDate, setWatchlistDate] = useState('');

  // Custom manual entry state
  const [customDestination, setCustomDestination] = useState<
    'library' | 'watchlist'
  >('library');
  const [customMediaType, setCustomMediaType] = useState<MediaType>('movie');
  const [customTitle, setCustomTitle] = useState('');
  const [customDate, setCustomDate] = useState('2026-12-18');
  const [customYear, setCustomYear] = useState('2026');
  const [customSubtitle, setCustomSubtitle] = useState('');
  const [customOverview, setCustomOverview] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setTypeFilter(initialFilter);
    }
  }, [isOpen, initialMode, initialFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || mode !== 'search') return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&type=${encodeURIComponent(typeFilter)}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error('Search failed');
        const data = (await res.json()) as { results?: SearchResult[] };
        setResults(Array.isArray(data.results) ? data.results : []);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchError('Could not reach the public media catalog.');
        }
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, typeFilter, isOpen, mode]);

  if (!isOpen) return null;

  const handleLibraryAdd = async (item: SearchResult) => {
    setBusyId(item.externalId);
    try {
      await onAddToLibrary(item);
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenWatchlistDate = (item: SearchResult) => {
    setWatchlistDraftId(item.externalId);
    const defaultDate =
      item.year && item.year >= 2026 ? `${item.year}-12-01` : '2026-12-15';
    setWatchlistDate(defaultDate);
  };

  const handleConfirmWatchlist = (item: SearchResult) => {
    onAddToWatchlist(item, watchlistDate || undefined);
    setWatchlistDraftId(null);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    onAddCustom({
      mediaType: customMediaType,
      destination: customDestination,
      title: customTitle.trim(),
      yearOrDate:
        customDestination === 'watchlist' ? customDate : customYear,
      subtitle: customSubtitle.trim(),
      overview: customOverview.trim(),
    });
    setCustomTitle('');
    setCustomSubtitle('');
    setCustomOverview('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm p-4 sm:pt-16 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-title-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl bg-[#131720] border border-[#232938] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1E2432]">
          <div>
            <h2
              id="add-title-modal-heading"
              className="font-display text-lg font-semibold text-[#F8FAFC]"
            >
              Add Movie, TV Show, or Upcoming Release
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Search live TVMaze &amp; IMDb catalogs for posters and episode
              guides, or enter a custom title.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1C212E] rounded-lg transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4 flex items-center gap-2 border-b border-[#1E2432]">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`px-3 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              mode === 'search'
                ? 'border-amber-400 text-[#F8FAFC]'
                : 'border-transparent text-[#94A3B8] hover:text-[#E2E8F0]'
            }`}
          >
            Search Public Catalog
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-3 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              mode === 'manual'
                ? 'border-amber-400 text-[#F8FAFC]'
                : 'border-transparent text-[#94A3B8] hover:text-[#E2E8F0]'
            }`}
          >
            Custom Entry
          </button>
        </div>

        {mode === 'search' ? (
          <div className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search movies or TV series (e.g. Severance, Dune, The Bear)..."
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0C0E13] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-amber-400"
                />
              </div>

              <div
                className="flex items-center p-1 bg-[#0C0E13] border border-[#232938] rounded-lg shrink-0"
                role="group"
                aria-label="Filter search by media type"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'movie', label: 'Movies' },
                    { id: 'tv', label: 'TV Shows' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTypeFilter(option.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      typeFilter === option.id
                        ? 'bg-[#1D2332] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {!query.trim() && (
              <div className="py-6 text-center space-y-4">
                <p className="text-sm text-[#94A3B8]">
                  Start typing to pull live posters, episode guides, and release
                  details.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {QUICK_QUERIES.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setQuery(sample)}
                      className="px-3 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#191E2A] hover:bg-[#232A3A] border border-[#262D3E] rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isSearching && (
              <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-[#94A3B8]">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Searching public catalogs...</span>
              </div>
            )}

            {searchError && !isSearching && (
              <div className="p-4 rounded-lg bg-red-950/30 border border-red-900/50 text-sm text-red-200">
                {searchError}
              </div>
            )}

            {!isSearching && query.trim() && results.length === 0 && !searchError && (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[#94A3B8]">
                  No matches found for &ldquo;{query}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCustomTitle(query);
                    setMode('manual');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[#1C212E] hover:bg-[#252C3D] text-[#F8FAFC] rounded-lg transition-colors"
                >
                  Add &ldquo;{query}&rdquo; as Custom Title
                </button>
              </div>
            )}

            {!isSearching && results.length > 0 && (
              <div className="max-h-[420px] overflow-y-auto divide-y divide-[#1E2432] pr-1">
                {results.map((item) => {
                  const inLibrary = existingExternalIds.has(item.externalId);
                  const inWatchlist = watchlistExternalIds.has(item.externalId);
                  const isBusy = busyId === item.externalId;
                  const isDraftingDate = watchlistDraftId === item.externalId;

                  return (
                    <div
                      key={item.externalId}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        <PosterImage
                          src={item.posterUrl}
                          alt={item.title}
                          mediaType={item.mediaType}
                          className="w-12 h-[72px] rounded-md shrink-0 border border-[#232938]"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-semibold text-[#F8FAFC] truncate">
                            {item.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                            <span>
                              {item.mediaType === 'tv' ? 'TV Series' : 'Movie'}
                            </span>
                            {item.year && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.year}</span>
                              </>
                            )}
                            {item.subtitle && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[240px]">
                                  {item.subtitle}
                                </span>
                              </>
                            )}
                          </div>
                          {item.overview && (
                            <p className="text-xs text-[#64748B] line-clamp-2 mt-1 leading-relaxed">
                              {item.overview}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={inLibrary || isBusy}
                            onClick={() => handleLibraryAdd(item)}
                            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                              inLibrary
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                                : 'bg-amber-400 text-[#0C0E13] hover:bg-amber-300'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : inLibrary ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isBusy
                                ? 'Loading...'
                                : inLibrary
                                  ? 'In Library'
                                  : 'Add to Library'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={inWatchlist}
                            onClick={() => handleOpenWatchlistDate(item)}
                            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                              inWatchlist
                                ? 'bg-[#1A202C] border-[#262E40] text-emerald-300 cursor-default'
                                : 'bg-[#171B26] border-[#262D3E] text-[#CBD5E1] hover:bg-[#1F2534] hover:text-[#F8FAFC]'
                            }`}
                          >
                            {inWatchlist ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <CalendarPlus className="w-3.5 h-3.5" />
                            )}
                            <span>{inWatchlist ? 'Watchlisted' : 'Watchlist'}</span>
                          </button>
                        </div>

                        {isDraftingDate && !inWatchlist && (
                          <div className="flex items-center gap-1.5 bg-[#0C0E13] border border-[#262D3E] rounded-lg p-1.5">
                            <input
                              type="date"
                              value={watchlistDate}
                              onChange={(e) => setWatchlistDate(e.target.value)}
                              aria-label="Expected release date"
                              className="bg-transparent text-xs text-[#F8FAFC] px-1.5 py-1 focus:outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmWatchlist(item)}
                              className="px-2.5 py-1 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-md hover:bg-amber-300 whitespace-nowrap"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setWatchlistDraftId(null)}
                              className="px-2 py-1 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleManualSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Save To
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#0C0E13] border border-[#232938] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCustomDestination('library')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      customDestination === 'library'
                        ? 'bg-[#1D2332] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                    }`}
                  >
                    Library
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomDestination('watchlist')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      customDestination === 'watchlist'
                        ? 'bg-[#1D2332] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                    }`}
                  >
                    Upcoming Watchlist
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Format
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#0C0E13] border border-[#232938] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCustomMediaType('movie')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      customMediaType === 'movie'
                        ? 'bg-[#1D2332] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                    }`}
                  >
                    Movie
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomMediaType('tv')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      customMediaType === 'tv'
                        ? 'bg-[#1D2332] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                    }`}
                  >
                    TV Show
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="custom-title-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Title
                </label>
                <input
                  id="custom-title-input"
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Enter movie or show title"
                  className="w-full px-3.5 py-2.5 bg-[#0C0E13] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-date-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  {customDestination === 'watchlist' ? 'Release Date' : 'Year'}
                </label>
                {customDestination === 'watchlist' ? (
                  <input
                    id="custom-date-input"
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0C0E13] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] focus:outline-none focus:border-amber-400 tabular-nums"
                  />
                ) : (
                  <input
                    id="custom-date-input"
                    type="number"
                    min="1900"
                    max="2035"
                    value={customYear}
                    onChange={(e) => setCustomYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0C0E13] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] focus:outline-none focus:border-amber-400 tabular-nums"
                  />
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="custom-subtitle-input"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                {customMediaType === 'tv' ? 'Network / Platform' : 'Director or Cast'}
              </label>
              <input
                id="custom-subtitle-input"
                type="text"
                value={customSubtitle}
                onChange={(e) => setCustomSubtitle(e.target.value)}
                placeholder={
                  customMediaType === 'tv'
                    ? 'e.g. Apple TV, HBO, Netflix'
                    : 'e.g. Denis Villeneuve'
                }
                className="w-full px-3.5 py-2.5 bg-[#0C0E13] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label
                htmlFor="custom-overview-input"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                Notes
              </label>
              <textarea
                id="custom-overview-input"
                rows={2}
                value={customOverview}
                onChange={(e) => setCustomOverview(e.target.value)}
                placeholder="Optional synopsis or reminder note..."
                className="w-full px-3.5 py-2.5 bg-[#0C0E13] border border-[#232938] rounded-lg text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300 transition-colors"
              >
                Save Title
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
