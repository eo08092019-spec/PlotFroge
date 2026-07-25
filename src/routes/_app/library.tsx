import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  getUserBooks,
  importGoodreadsCSV,
  moveBook,
  removeBook,
  type UserBookWithDetails,
  type Shelf,
} from "~/lib/books-fns";
import { enrichLibrary } from "~/lib/book-search";
import { batchEnrichTropes } from "~/lib/ai-tropes";
import { BookSearchModal } from "~/components/BookSearchModal";
import { getAmazonSearchUrl } from "~/lib/amazon";

export const Route = createFileRoute("/_app/library")({
  component: Library,
});

// ── Shelf display config ───────────────────────────────────────────────

const SHELF_CONFIG: Record<Shelf, { label: string; icon: string; color: string }> = {
  reading: { label: "Reading", icon: "📖", color: "border-[var(--accent)]" },
  tbr: { label: "To Be Read", icon: "📋", color: "border-[var(--footer-bg)]-light" },
  read: { label: "Read", icon: "✅", color: "border-[var(--accent)]-light" },
  dnf: { label: "Did Not Finish", icon: "🚫", color: "border-[var(--cta)]" },
  wishlist: { label: "Wishlist", icon: "✨", color: "border-[var(--cta)]-light" },
};

const SHELF_ORDER: Shelf[] = ["reading", "tbr", "wishlist", "read", "dnf"];

// ── Star Rating ────────────────────────────────────────────────────────

function StarRating({ rating }: { rating: number | null }) {
  if (!rating || rating <= 0) return null;
  const stars = Math.round(rating);
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={`text-xs ${i < stars ? "text-yellow-500" : "text-[var(--text-secondary)]/20"}`}>
          ★
        </span>
      ))}
    </div>
  );
}

// ── Book Card ──────────────────────────────────────────────────────────

function BookCard({
  book,
  onMove,
  onRemove,
}: {
  book: UserBookWithDetails;
  onMove: (bookId: string, shelf: Shelf) => void;
  onRemove: (bookId: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative flex-shrink-0 w-36 group">
      {/* Cover */}
      <div className="w-36 h-52 rounded-lg overflow-hidden bg-[var(--bg-primary)]-dark shadow-sm mb-2 relative">
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt={book.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[var(--text-secondary)]/30 p-3 text-center">
            <span className="text-3xl mb-1">📖</span>
            <span className="text-xs line-clamp-3">{book.title}</span>
          </div>
        )}

        {/* Hover menu button */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="absolute top-1 right-1 p-1 rounded-full bg-white/80 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white"
          aria-label="Book actions"
        >
          <svg className="w-4 h-4 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01" />
          </svg>
        </button>

        {/* Dropdown */}
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute top-8 right-1 z-20 bg-white rounded-lg shadow-lg border border-[var(--border-color)] py-1 w-40 text-xs">
              <p className="px-3 py-1.5 text-[var(--text-secondary)]/60 font-medium">Move to…</p>
              {SHELF_ORDER.filter((s) => s !== book.shelf).map((s) => {
                const cfg = SHELF_CONFIG[s];
                return (
                  <button
                    key={s}
                    onClick={() => {
                      onMove(book.bookId, s);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-primary)]-dark text-[var(--text-primary)] transition-colors"
                  >
                    {cfg.icon} {cfg.label}
                  </button>
                );
              })}
              <hr className="border-[var(--border-color)] my-1" />
              <button
                onClick={() => {
                  onRemove(book.bookId);
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[var(--cta)]/5 text-[var(--cta)] transition-colors"
              >
                🗑️ Remove
              </button>
            </div>
          </>
        )}
      </div>

      {/* Info */}
      <p className="text-sm font-medium text-[var(--text-primary)] leading-tight line-clamp-2">{book.title}</p>
      <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">{book.author}</p>
      <a
        href={getAmazonSearchUrl(book.title, book.author)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block mt-1 text-xs text-orange-600 hover:text-orange-800 hover:underline transition-colors"
      >
        🛒 Buy on Amazon
      </a>
      <StarRating rating={book.userRating} />
    </div>
  );
}

// ── Page Component ─────────────────────────────────────────────────────

function Library() {
  const [books, setBooks] = useState<UserBookWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState<string | null>(null);
  const [enrichingTropes, setEnrichingTropes] = useState(false);
  const [tropeProgress, setTropeProgress] = useState<string | null>(null);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getUserBooks({});
      setBooks(result);
    } catch (e: unknown) {
      console.error("Failed to load books:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleMove = async (bookId: string, newShelf: Shelf) => {
    try {
      await moveBook({ bookId, newShelf });
      showToast("Book moved!");
      loadBooks();
    } catch {
      showToast("Failed to move book.");
    }
  };

  const handleRemove = async (bookId: string) => {
    try {
      await removeBook({ bookId });
      showToast("Book removed.");
      loadBooks();
    } catch {
      showToast("Failed to remove book.");
    }
  };

  const handleEnrich = async () => {
    setEnriching(true);
    setEnrichProgress("Starting enrichment...");
    try {
      const result = await enrichLibrary();
      setEnrichProgress(null);
      if (result.total === 0) {
        showToast("All books already have covers and descriptions!");
      } else {
        showToast(result.message);
      }
      loadBooks();
    } catch {
      showToast("Enrichment failed. Try again later.");
      setEnrichProgress(null);
    } finally {
      setEnriching(false);
    }
  };

  const handleEnrichTropes = async () => {
    setEnrichingTropes(true);
    setTropeProgress("Detecting tropes with AI...");
    try {
      const result = await batchEnrichTropes();
      setTropeProgress(null);
      showToast(result.message);
      loadBooks();
    } catch {
      showToast("Trope enrichment failed. Try again later.");
      setTropeProgress(null);
    } finally {
      setEnrichingTropes(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const result = await importGoodreadsCSV({ csvText: text });
      setImportResult(result);
      await loadBooks();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Import failed.";
      showToast(msg);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Group books by shelf
  const grouped = SHELF_ORDER.reduce(
    (acc, shelf) => {
      const shelfBooks = books.filter((b) => b.shelf === shelf);
      if (shelfBooks.length > 0) acc[shelf] = shelfBooks;
      return acc;
    },
    {} as Partial<Record<Shelf, UserBookWithDetails[]>>,
  );

  const hasBooks = books.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">My Library</h1>
          <p className="mt-1 text-[var(--text-secondary)]">
            Every book you&apos;ve read, rated, and reviewed.
          </p>
        </div>

        {hasBooks && (
          <div className="flex gap-2">
            <button
              onClick={handleEnrich}
              disabled={enriching}
              className="rounded-full border-2 border-[var(--accent)] text-[var(--accent)] px-5 py-2.5 text-sm font-medium hover:bg-[var(--accent)]/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {enriching ? (enrichProgress ?? "Enriching...") : "✨ Enrich book data"}
            </button>
            <button
              onClick={handleEnrichTropes}
              disabled={enrichingTropes}
              className="rounded-full border-2 border-[var(--accent)] text-[var(--accent)] px-5 py-2.5 text-sm font-medium hover:bg-[var(--accent)]/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {enrichingTropes ? (tropeProgress ?? "Detecting...") : "🔍 Enrich tropes"}
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
            >
              + Add Book
            </button>
          </div>
        )}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <div className="text-center py-16 text-[var(--text-secondary)]/60">
            <div className="animate-pulse text-5xl mb-4">📚</div>
            <p className="text-lg">Loading your library...</p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && !hasBooks && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <div className="text-center py-12 text-[var(--text-secondary)]/60">
            <div className="text-5xl mb-4">📖</div>
            <p className="text-lg font-medium text-[var(--text-primary)]">Your library shelves are empty for now.</p>
            <p className="mt-2 text-sm">
              Import your Goodreads data or start adding books to build your library.
            </p>
            <div className="mt-8 flex items-center justify-center gap-4 flex-wrap">
              {/* Import from Goodreads */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
                id="goodreads-csv-upload"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="rounded-full bg-[var(--accent)] px-6 py-3 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50"
              >
                {importing ? "Importing..." : "📥 Import from Goodreads"}
              </button>

              <button
                onClick={() => setSearchOpen(true)}
                className="rounded-full border-2 border-[var(--accent)] text-[var(--accent)] px-6 py-3 text-sm font-medium hover:bg-[var(--accent)]/5 transition-colors"
              >
                + Add a Book
              </button>
            </div>

            {/* Import results */}
            {importResult && (
              <div className="mt-6 mx-auto max-w-md bg-[var(--bg-primary)] rounded-xl p-4 text-left text-sm">
                <p className="font-medium text-[var(--text-primary)]">
                  ✅ Imported {importResult.imported} book{importResult.imported !== 1 ? "s" : ""}
                </p>
                {importResult.skipped > 0 && (
                  <p className="text-[var(--text-secondary)] mt-1">
                    ⏭️ Skipped {importResult.skipped} row{importResult.skipped !== 1 ? "s" : ""}
                  </p>
                )}
                {importResult.errors.length > 0 && (
                  <details className="mt-2">
                    <summary className="text-[var(--cta)] cursor-pointer">
                      ⚠️ {importResult.errors.length} error{importResult.errors.length !== 1 ? "s" : ""}
                    </summary>
                    <ul className="mt-1 space-y-1 text-xs text-[var(--text-secondary)]">
                      {importResult.errors.slice(0, 10).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                      {importResult.errors.length > 10 && (
                        <li>...and {importResult.errors.length - 10} more</li>
                      )}
                    </ul>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shelves */}
      {!loading &&
        hasBooks &&
        Object.entries(grouped).map(([shelf, shelfBooks]) => {
          const cfg = SHELF_CONFIG[shelf as Shelf];
          return (
            <section key={shelf}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">{cfg.icon}</span>
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">{cfg.label}</h2>
                <span className="text-sm text-[var(--text-secondary)]/60">({shelfBooks.length})</span>
              </div>

              <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1 scrollbar-thin">
                {shelfBooks.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    onMove={handleMove}
                    onRemove={handleRemove}
                  />
                ))}
              </div>
            </section>
          );
        })}

      {/* Search Modal */}
      <BookSearchModal open={searchOpen} onClose={() => { setSearchOpen(false); loadBooks(); }} />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[var(--footer-bg)] text-white px-5 py-3 rounded-xl shadow-lg text-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
