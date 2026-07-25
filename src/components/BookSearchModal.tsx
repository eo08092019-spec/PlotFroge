import { useState, useEffect, useRef, useCallback } from "react";
import { searchBooks, saveGoogleBooksId, type BookSearchResult } from "~/lib/book-search";
import { addBookToShelf, type Shelf } from "~/lib/books-fns";
import { getSearchCount, incrementSearchCount } from "~/lib/premium";
import { autoDetectTropesForBook } from "~/lib/ai-tropes";
import { LibrarySearch } from "~/components/LibrarySearch";
import { getAmazonSearchUrl, FTC_DISCLOSURE } from "~/lib/amazon";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultShelf?: Shelf;
}

const SHELF_OPTIONS: { value: Shelf; label: string }[] = [
  { value: "tbr", label: "📋 To Be Read" },
  { value: "reading", label: "📖 Currently Reading" },
  { value: "wishlist", label: "✨ Wishlist" },
  { value: "read", label: "✅ Read" },
  { value: "dnf", label: "🚫 Did Not Finish" },
];

function StarDisplay({ rating, count }: { rating: number | null; count: number | null }) {
  if (!rating) return null;
  const stars = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]/70">
      <span className="flex gap-0.5">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={i < stars ? "text-yellow-500" : "text-[var(--text-secondary)]/20"}>
            ★
          </span>
        ))}
      </span>
      {count != null && <span>({count.toLocaleString()})</span>}
    </span>
  );
}

function SourceBadge({ source }: { source: BookSearchResult["source"] }) {
  switch (source) {
    case "merged":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full">
          🔍 📚 Merged
        </span>
      );
    case "google":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
          🔍 Google Books
        </span>
      );
    case "openlibrary":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full">
          📚 OpenLibrary
        </span>
      );
  }
}

export function BookSearchModal({ open, onClose, defaultShelf = "tbr" }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [shelf, setShelf] = useState<Shelf>(defaultShelf);
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Search counter state
  const [searchCount, setSearchCount] = useState(0);
  const [searchLimit, setSearchLimit] = useState(5);
  const [canSearch, setCanSearch] = useState(true);
  const [premium, setPremium] = useState(false);

  // Library search state
  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryBook, setLibraryBook] = useState<{ title: string; author: string } | null>(null);

  // Reset state when opened
  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setShelf(defaultShelf);
      setShowLibrary(false);
      setLibraryBook(null);
      // Load search status
      getSearchCount().then((s) => {
        setSearchCount(s.count);
        setSearchLimit(s.limit);
        setCanSearch(s.canSearch);
        setPremium(s.limit === Infinity);
      });
      inputRef.current?.focus();
    }
  }, [open, defaultShelf]);

  // Debounced search
  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults([]);
      return;
    }

    // First check if user can search
    try {
      const status = await getSearchCount();
      setSearchCount(status.count);
      setCanSearch(status.canSearch);
      setPremium(status.limit === Infinity);

      if (!status.canSearch && !premium) {
        setResults([]);
        return;
      }
    } catch {
      // Fall through to search
    }

    setLoading(true);
    try {
      const res = await searchBooks({ query: q });
      setResults(res);
      // Increment search counter
      await incrementSearchCount();
      // Refresh counter after increment
      const newStatus = await getSearchCount();
      setSearchCount(newStatus.count);
      setCanSearch(newStatus.canSearch);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [premium]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(query), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, doSearch]);

  // Add book to shelf
  const handleAdd = async (book: BookSearchResult) => {
    setAddingId(book.olid || book.googleBooksId || book.title);
    try {
      await addBookToShelf({
        bookData: {
          title: book.title,
          author: book.author,
          coverUrl: book.coverUrl,
          pageCount: book.pageCount,
          publishedYear: book.publishedYear,
          description: book.description,
        },
        shelf,
      });
      // Save Google Books ID for enrichment
      if (book.googleBooksId) {
        try {
          await saveGoogleBooksId({
            title: book.title,
            author: book.author,
            googleBooksId: book.googleBooksId,
          });
        } catch {
          // Non-critical
        }
      }
      // Auto-detect tropes in background (non-blocking)
      if (book.description) {
        autoDetectTropesForBook({
          title: book.title,
          author: book.author,
          description: book.description,
        }).catch(() => {
          // Non-critical — tropes can be enriched later
        });
      }
      showToast(
        `"${book.title}" added to ${SHELF_OPTIONS.find((s) => s.value === shelf)?.label ?? shelf}!`,
      );
      // Remove from results
      setResults((prev) =>
        prev.filter((r) => {
          const rId = r.olid || r.googleBooksId || r.title;
          const bId = book.olid || book.googleBooksId || book.title;
          return rId !== bId;
        }),
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to add book";
      showToast(msg);
    } finally {
      setAddingId(null);
    }
  };

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const handleOpenLibraryForBook = (book: BookSearchResult) => {
    setLibraryBook({ title: book.title, author: book.author });
    setShowLibrary(true);
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]">
        <div className="fixed inset-0 bg-[var(--footer-bg)]/40" onClick={onClose} />

        {/* Modal */}
        <div className="relative z-50 w-full max-w-lg mx-4 bg-white rounded-2xl shadow-xl max-h-[80vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
            <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              {showLibrary ? "Find at Your Library" : "Find a Book"}
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]-dark transition-colors"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {showLibrary ? (
            <div className="flex-1 overflow-y-auto">
              <LibrarySearch
                bookTitle={libraryBook?.title}
                bookAuthor={libraryBook?.author}
                onClose={() => {
                  setShowLibrary(false);
                  setLibraryBook(null);
                }}
              />
            </div>
          ) : (
            <>
              {/* Search input */}
              <div className="p-4 border-b border-[var(--border-color)]">
                <div className="relative">
                  <svg
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]/50"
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
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by title or author..."
                    className="w-full pl-10 pr-4 py-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-color)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-colors text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40"
                  />
                </div>

                {/* Shelf picker + Search count */}
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[var(--text-secondary)]">Add to:</span>
                    <select
                      value={shelf}
                      onChange={(e) => setShelf(e.target.value as Shelf)}
                      className="text-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-1.5 text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {SHELF_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Search counter */}
                  {!premium && (
                    <span className="text-xs text-[var(--text-secondary)]/60">
                      {searchCount}/{searchLimit} searches today
                    </span>
                  )}
                </div>
              </div>

              {/* Upgrade overlay when at limit */}
              {!premium && !canSearch && (
                <div className="p-6 text-center border-b border-[var(--border-color)] bg-[var(--cta)]/5">
                  <p className="text-sm font-medium text-[var(--cta-hover)] mb-2">
                    🔒 You've used all {searchLimit} free searches today
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mb-3">
                    Upgrade to Premium for unlimited library searches.
                  </p>
                  <a
                    href="/settings?upgrade=true"
                    className="inline-block rounded-full bg-[var(--accent)] text-white px-5 py-2 text-sm font-semibold hover:bg-[var(--accent-dark)] transition-colors"
                  >
                    Upgrade to Premium
                  </a>
                </div>
              )}

              {/* Results */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {!canSearch && !premium && (
                  <div className="text-center py-8 text-[var(--text-secondary)]/60">
                    <p className="text-4xl mb-2">🔒</p>
                    <p>Search limit reached for today</p>
                  </div>
                )}

                {canSearch && loading && (
                  <div className="text-center py-8 text-[var(--text-secondary)]/60">
                    <div className="animate-pulse">Searching...</div>
                  </div>
                )}

                {canSearch && !loading && query.length >= 2 && results.length === 0 && (
                  <div className="text-center py-8 text-[var(--text-secondary)]/60">
                    <p>No books found for &quot;{query}&quot;</p>
                  </div>
                )}

                {canSearch && !loading && query.length < 2 && (
                  <div className="text-center py-8 text-[var(--text-secondary)]/60">
                    <p className="text-4xl mb-2">🔍</p>
                    <p>Type at least 2 characters to search</p>
                  </div>
                )}

                {results.map((book) => {
                  const bookKey = book.olid || book.googleBooksId || book.title;
                  return (
                    <div
                      key={bookKey}
                      className="flex items-start gap-3 p-3 rounded-xl hover:bg-[var(--bg-primary)]-dark/50 transition-colors group"
                    >
                      {/* Cover thumbnail */}
                      <div className="w-10 h-14 rounded-md bg-[var(--bg-primary)]-dark flex-shrink-0 overflow-hidden">
                        {book.coverUrl ? (
                          <img
                            src={book.coverUrl}
                            alt={book.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[var(--text-secondary)]/30 text-lg">
                            📖
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {book.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">{book.author}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                          {book.pageCount && (
                            <span className="text-xs text-[var(--text-secondary)]/60">
                              {book.pageCount} pages
                            </span>
                          )}
                          {book.publishedYear && (
                            <span className="text-xs text-[var(--text-secondary)]/60">
                              {book.publishedYear}
                            </span>
                          )}
                          <StarDisplay rating={book.averageRating} count={book.ratingsCount} />
                        </div>
                        <div className="mt-1">
                          <SourceBadge source={book.source} />
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleAdd(book)}
                          disabled={addingId === bookKey}
                          className="px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {addingId === bookKey ? "Adding..." : "Add"}
                        </button>
                        <button
                          onClick={() => handleOpenLibraryForBook(book)}
                          className="px-2 py-1 rounded-full text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/5 transition-colors"
                        >
                          🏛️ Library
                        </button>
                        <a
                          href={getAmazonSearchUrl(book.title, book.author)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded-full text-xs text-[var(--text-secondary)] hover:text-orange-600 hover:bg-orange-50 transition-colors"
                        >
                          🛒 Amazon
                        </a>
                        <span className="text-[10px] text-[var(--text-secondary)]/40 italic leading-tight text-right max-w-[80px]">
                          {FTC_DISCLOSURE}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[var(--footer-bg)] text-white px-5 py-3 rounded-xl shadow-lg text-sm animate-fade-in">
          {toast}
        </div>
      )}
    </>
  );
}
