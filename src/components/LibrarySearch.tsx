import { useState, useRef, useEffect } from "react";
import { findLibraries, getLibrarySearchUrl } from "~/lib/library-fns";
import { type Library } from "~/lib/library-data";

interface Props {
  bookTitle?: string;
  bookAuthor?: string;
  compact?: boolean;
  onClose?: () => void;
}

export function LibrarySearch({ bookTitle, bookAuthor, compact = false, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLibrary, setSelectedLibrary] = useState<Library | null>(null);
  const [catalogUrl, setCatalogUrl] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);

  const handleSearch = async (q: string) => {
    setQuery(q);
    if (q.length < 2) {
      setLibraries([]);
      return;
    }

    setLoading(true);
    try {
      const results = await findLibraries({ query: q });
      setLibraries(results);
    } catch {
      setLibraries([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectLibrary = async (library: Library) => {
    if (!bookTitle) {
      // Just show the library info, let the user know they need a book
      setSelectedLibrary(library);
      return;
    }

    setSelectedLibrary(library);
    setCatalogLoading(true);
    try {
      const result = await getLibrarySearchUrl({
        librarySlug: library.slug,
        title: bookTitle,
        author: bookAuthor,
      });
      if (result) {
        setCatalogUrl(result.url);
      }
    } catch {
      setCatalogUrl(null);
    } finally {
      setCatalogLoading(false);
    }
  };

  const handleOpenCatalog = () => {
    if (catalogUrl) {
      window.open(catalogUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleBack = () => {
    setSelectedLibrary(null);
    setCatalogUrl(null);
  };

  return (
    <div className={compact ? "" : "p-4"}>
      {/* Header */}
      {!compact && (
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            🏛️ Find at Your Library
          </h3>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]-dark transition-colors"
              aria-label="Close library search"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Selected library view */}
      {selectedLibrary ? (
        <div className="space-y-3">
          <button
            onClick={handleBack}
            className="text-sm text-[var(--accent)] hover:underline flex items-center gap-1"
          >
            ← Back to library search
          </button>

          <div className="bg-[var(--bg-primary)] rounded-xl p-4 border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🏛️</span>
              <div>
                <p className="font-medium text-[var(--text-primary)]">{selectedLibrary.name}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedLibrary.city}, {selectedLibrary.state}
                </p>
              </div>
            </div>

            {bookTitle && (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-[var(--text-secondary)]">
                  Searching for:{" "}
                  <span className="font-medium text-[var(--text-primary)]">
                    {bookTitle}
                    {bookAuthor ? ` by ${bookAuthor}` : ""}
                  </span>
                </p>

                {catalogLoading ? (
                  <div className="animate-pulse text-sm text-[var(--text-secondary)]/60">
                    Preparing catalog link...
                  </div>
                ) : (
                  <>
                    <button
                      onClick={handleOpenCatalog}
                      className="w-full rounded-full bg-[var(--accent)] px-5 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
                    >
                      Search {selectedLibrary.name}&apos;s Catalog
                    </button>
                    <p className="text-xs text-[var(--text-secondary)]/60 text-center">
                      This will open {selectedLibrary.name}&apos;s catalog in a new tab
                    </p>
                  </>
                )}
              </div>
            )}

            {!bookTitle && (
              <p className="text-sm text-[var(--text-secondary)]/60 mt-2">
                Select a book first to search this library&apos;s catalog.
              </p>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Search input */}
          <div className="relative mb-3">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]/50"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Enter city, zip, or library name..."
              className="w-full pl-9 pr-4 py-2.5 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-color)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-colors text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40"
            />
          </div>

          {bookTitle && (
            <p className="text-xs text-[var(--text-secondary)]/60 mb-3">
              Searching for:{" "}
              <span className="font-medium text-[var(--text-primary)]">{bookTitle}</span>
            </p>
          )}

          {/* Results */}
          {loading && (
            <div className="text-center py-4 text-[var(--text-secondary)]/60">
              <div className="animate-pulse text-sm">Finding libraries...</div>
            </div>
          )}

          {!loading && query.length >= 2 && libraries.length === 0 && (
            <div className="text-center py-4 text-[var(--text-secondary)]/60 text-sm">
              No libraries found for &quot;{query}&quot;. Try a city name.
            </div>
          )}

          {libraries.length > 0 && (
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {libraries.map((lib) => (
                <button
                  key={lib.slug}
                  onClick={() => handleSelectLibrary(lib)}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-[var(--bg-primary)]-dark transition-colors group"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg flex-shrink-0">🏛️</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {lib.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {lib.city}, {lib.state}
                      </p>
                    </div>
                    <span className="text-[var(--text-secondary)]/30 group-hover:text-[var(--accent)] transition-colors flex-shrink-0">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
