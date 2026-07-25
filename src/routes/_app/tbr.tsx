import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useMemo } from "react";
import { getUserBooks, getPagesPerDay, removeBook, type UserBookWithDetails } from "~/lib/books-fns";
import { analyzeTBR, type TBRAnalysisResult, type PredictedEnjoyment } from "~/lib/tbr-analysis";
import { BookSearchModal } from "~/components/BookSearchModal";
import { LibrarySearch } from "~/components/LibrarySearch";
import { shareTBR, getFollowing, type UserCardInfo } from "~/lib/social-fns";
import { isPremium } from "~/lib/premium";
import { getAmazonSearchUrl } from "~/lib/amazon";

export const Route = createFileRoute("/_app/tbr")({
  component: TBR,
});

// ── Types ──────────────────────────────────────────────────────────────

type SortMode = "recent" | "enjoyment" | "shortest";

// ── Book Row Component ─────────────────────────────────────────────────

function BookRow({
  book,
  ppd,
  predicted,
  onRemove,
  isPremiumUser,
  onLibrarySearch,
}: {
  book: UserBookWithDetails;
  ppd: number;
  predicted: PredictedEnjoyment | undefined;
  onRemove: (bookId: string) => void;
  isPremiumUser: boolean;
  onLibrarySearch: (title: string, author: string) => void;
}) {
  const pages = book.pageCount ?? 0;
  const estimatedDays = pages > 0 ? Math.ceil(pages / ppd) : null;

  return (
    <div className="flex items-center gap-4 p-3 rounded-xl hover:bg-[var(--bg-primary)]-dark/50 transition-colors group">
      {/* Cover */}
      <div className="w-12 h-16 rounded-md bg-[var(--bg-primary)]-dark flex-shrink-0 overflow-hidden shadow-sm">
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt={book.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[var(--text-secondary)]/30 text-lg">
            📖
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{book.title}</p>
          {predicted?.predictedScore != null && (
            <span
              className={`flex-shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-medium ${
                predicted.confidence === "high"
                  ? "bg-green-50 text-green-700"
                  : predicted.confidence === "medium"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-gray-50 text-gray-500"
              }`}
              title={`Predicted enjoyment: ${predicted.predictedScore}/5 (${predicted.confidence} confidence, based on ${predicted.basedOn} rated books)`}
            >
              ⭐ {predicted.predictedScore}
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--text-secondary)]">{book.author}</p>
      </div>

      {/* Stats + Actions */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Library button */}
        {isPremiumUser ? (
          <button
            onClick={() => onLibrarySearch(book.title, book.author)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)]/50 hover:text-[var(--accent)] hover:bg-[var(--accent)]/5 transition-colors"
            aria-label="Check library"
            title="Check your local library"
          >
            🏛️
          </button>
        ) : (
          <a
            href="/settings?upgrade=true"
            className="p-1.5 rounded-lg text-[var(--text-secondary)]/40 hover:text-[var(--cta)] hover:bg-[var(--cta)]/5 transition-colors"
            aria-label="Library (Premium)"
            title="🏛️ Library (Premium)"
          >
            🏛️
          </a>
        )}

        {pages > 0 && (
          <div className="text-right">
            <p className="text-sm font-medium text-[var(--text-primary)]">{pages}</p>
            <p className="text-xs text-[var(--text-secondary)]/60">pages</p>
          </div>
        )}
        {estimatedDays !== null && (
          <div className="text-right min-w-[4rem]">
            <p className="text-sm font-medium text-[var(--accent-dark)]">{estimatedDays}</p>
            <p className="text-xs text-[var(--text-secondary)]/60">
              {estimatedDays === 1 ? "day" : "days"}
            </p>
          </div>
        )}

        {/* Amazon link */}
        <a
          href={getAmazonSearchUrl(book.title, book.author)}
          target="_blank"
          rel="noopener noreferrer"
          className="p-1.5 rounded-lg text-[var(--text-secondary)]/50 hover:text-orange-600 hover:bg-orange-50 transition-colors"
          aria-label="Buy on Amazon"
          title="🛒 Buy on Amazon"
        >
          🛒
        </a>

        {/* Remove */}
        <button
          onClick={() => onRemove(book.bookId)}
          className="p-1.5 rounded-lg text-[var(--text-secondary)]/30 hover:text-[var(--cta)] hover:bg-[var(--cta)]/5 opacity-0 group-hover:opacity-100 transition-all"
          aria-label="Remove from TBR"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ── Page Component ─────────────────────────────────────────────────────

function TBR() {
  const { user } = Route.useRouteContext();
  const [books, setBooks] = useState<UserBookWithDetails[]>([]);
  const [analysis, setAnalysis] = useState<TBRAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [themeFilter, setThemeFilter] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<"public" | string>("public");
  const [shareLoading, setShareLoading] = useState(false);
  const [followingUsers, setFollowingUsers] = useState<UserCardInfo[]>([]);
  const [premiumUser, setPremiumUser] = useState(false);

  // Library search modal
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [libraryBook, setLibraryBook] = useState<{ title: string; author: string } | null>(null);

  const ppd = getPagesPerDay(user?.readingSpeed);

  // Effective PPD (calibrated or self-reported)
  const effectivePPD = analysis?.readingSpeed.isCalibrated
    ? analysis.readingSpeed.calibratedPPD!
    : ppd;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [booksResult, analysisResult, premiumStatus] = await Promise.all([
        getUserBooks({ shelf: "tbr" }),
        analyzeTBR(),
        isPremium(),
      ]);
      setBooks(booksResult);
      setAnalysis(analysisResult);
      setPremiumUser(premiumStatus);
    } catch (e: unknown) {
      console.error("Failed to load TBR:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleRemove = async (bookId: string) => {
    try {
      await removeBook({ bookId });
      showToast("Book removed from TBR.");
      loadData();
    } catch {
      showToast("Failed to remove book.");
    }
  };

  const handleLibrarySearch = (title: string, author: string) => {
    setLibraryBook({ title, author });
    setLibraryModalOpen(true);
  };

  // ── Load following for share modal ──────────────────────────────────
  const openShareModal = useCallback(async () => {
    setShareOpen(true);
    setShareTarget("public");
    try {
      const following = await getFollowing({});
      setFollowingUsers(following);
    } catch {
      setFollowingUsers([]);
    }
  }, []);

  const handleShare = async () => {
    setShareLoading(true);
    try {
      const result = await shareTBR({
        sharedWithId: shareTarget === "public" ? undefined : shareTarget,
      });
      const url = `${window.location.origin}/shared-tbr/${result.shareId}`;
      await navigator.clipboard.writeText(url);
      if (shareTarget !== "public") {
        const targetUser = followingUsers.find((u) => u.id === shareTarget);
        showToast(`Shared with @${targetUser?.username ?? shareTarget}! Link copied.`);
      } else {
        showToast("Share link copied to clipboard!");
      }
      setShareOpen(false);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to share TBR";
      showToast(msg);
    } finally {
      setShareLoading(false);
    }
  };

  // ── Create predicted enjoyment lookup ──────────────────────────────
  const predictedMap = useMemo(() => {
    const map = new Map<string, PredictedEnjoyment>();
    if (analysis?.predictedEnjoyment) {
      for (const pe of analysis.predictedEnjoyment) {
        map.set(pe.bookId, pe);
      }
    }
    return map;
  }, [analysis?.predictedEnjoyment]);

  // ── Filter books by theme ──────────────────────────────────────────
  const themeBookIds = useMemo(() => {
    if (!themeFilter) return null;
    const group = analysis?.themeGroups.find((g) => g.name === themeFilter);
    return group ? new Set(group.bookIds) : null;
  }, [themeFilter, analysis?.themeGroups]);

  // ── Sort books ──────────────────────────────────────────────────────
  const sortedBooks = useMemo(() => {
    let list = [...books];

    // Apply theme filter
    if (themeBookIds) {
      list = list.filter((b) => themeBookIds.has(b.bookId));
    }

    // Apply sort
    switch (sortMode) {
      case "enjoyment":
        list.sort((a, b) => {
          const peA = predictedMap.get(a.bookId)?.predictedScore ?? -1;
          const peB = predictedMap.get(b.bookId)?.predictedScore ?? -1;
          return peB - peA;
        });
        break;
      case "shortest":
        list.sort((a, b) => {
          const daysA = (a.pageCount ?? 0) > 0 ? Math.ceil((a.pageCount ?? 0) / effectivePPD) : Infinity;
          const daysB = (b.pageCount ?? 0) > 0 ? Math.ceil((b.pageCount ?? 0) / effectivePPD) : Infinity;
          return daysA - daysB;
        });
        break;
      case "recent":
      default:
        // Already sorted by createdAt desc from the server
        break;
    }

    return list;
  }, [books, sortMode, themeBookIds, predictedMap, effectivePPD]);

  // ── Compute total stats ────────────────────────────────────────────
  const totalPages = sortedBooks.reduce((sum, b) => sum + (b.pageCount ?? 0), 0);
  const totalDays = totalPages > 0 ? Math.ceil(totalPages / effectivePPD) : null;
  const booksWithPages = sortedBooks.filter((b) => (b.pageCount ?? 0) > 0).length;

  const hasBooks = sortedBooks.length > 0;
  const hasOverallBooks = books.length > 0;

  // ── Get active sort label ──────────────────────────────────────────
  const sortLabel = {
    recent: "Sorted by recently added",
    enjoyment: "Sorted by predicted enjoyment",
    shortest: "Sorted by time to read (shortest first)",
  }[sortMode];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">My TBR</h1>
          <p className="mt-1 text-[var(--text-secondary)]">
            Your to-be-read list, organized and prioritized.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={openShareModal}
            className="rounded-full border border-[var(--accent)] bg-white px-5 py-2.5 text-[var(--accent-dark)] text-sm font-medium hover:bg-[var(--accent)]/10 transition-colors"
          >
            📤 Share TBR
          </button>
          <button
            onClick={() => setSearchOpen(true)}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
          >
            + Add to TBR
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <div className="text-center py-16 text-[var(--text-secondary)]/60">
            <div className="animate-pulse text-5xl mb-4">📋</div>
            <p className="text-lg">Loading your TBR...</p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && !hasOverallBooks && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <div className="text-center py-12 text-[var(--text-secondary)]/60">
            <div className="text-5xl mb-4">📋</div>
            <p className="text-lg font-medium text-[var(--text-primary)]">Your TBR is waiting to be filled.</p>
            <p className="mt-2 text-sm">
              Import your Goodreads shelves or start adding books manually.
            </p>
            <button
              onClick={() => setSearchOpen(true)}
              className="mt-6 rounded-full bg-[var(--accent)] px-6 py-3 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
            >
              + Add Your First Book
            </button>
          </div>
        </div>
      )}

      {/* TBR Stats + List */}
      {!loading && hasOverallBooks && (
        <>
          {/* Stats cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl p-4 border border-[var(--border-color)] shadow-sm text-center">
              <p className="text-2xl font-bold text-[var(--accent-dark)]">
                {themeFilter ? sortedBooks.length : books.length}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {themeFilter ? "In filter" : "Books in TBR"}
              </p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-[var(--border-color)] shadow-sm text-center">
              <p className="text-2xl font-bold text-[var(--accent-dark)]">
                {totalPages.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Total Pages{" "}
                <span className="text-[var(--text-secondary)]/50">
                  ({booksWithPages}/{sortedBooks.length} known)
                </span>
              </p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-[var(--border-color)] shadow-sm text-center">
              <p className="text-2xl font-bold text-[var(--accent-dark)]">
                {totalDays !== null ? totalDays : "—"}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Est. Reading Time{" "}
                <span className="text-[var(--text-secondary)]/50">@ {effectivePPD} ppd</span>
              </p>
            </div>
          </div>

          {/* Reading speed card */}
          {analysis?.readingSpeed && (
            <div className="bg-white rounded-xl p-4 border border-[var(--border-color)] shadow-sm">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">📊 Your Reading Speed</h3>
              <div className="flex flex-wrap gap-6 text-sm">
                <div>
                  <span className="text-[var(--text-secondary)]">Self-reported:</span>{" "}
                  <span className="font-medium text-[var(--text-primary)]">
                    {analysis.readingSpeed.selfReportedPPD} pages/day
                    <span className="text-[var(--text-secondary)]/50 ml-1">
                      ({analysis.readingSpeed.selfReportedSpeed ?? "not set"})
                    </span>
                  </span>
                </div>
                {analysis.readingSpeed.isCalibrated && analysis.readingSpeed.calibratedPPD != null ? (
                  <div>
                    <span className="text-[var(--text-secondary)]">Actual (calibrated):</span>{" "}
                    <span className="font-medium text-[var(--accent-dark)]">
                      {analysis.readingSpeed.calibratedPPD} pages/day
                    </span>
                    <span className="text-[var(--text-secondary)]/50 ml-1">
                      (from {analysis.readingSpeed.finishedBooksWithTiming} finished books)
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[var(--text-secondary)]">Actual (calibrated):</span>{" "}
                    <span className="text-[var(--text-secondary)]/50 italic">
                      {analysis.readingSpeed.finishedBooksWithTiming > 0
                        ? `Need ${3 - analysis.readingSpeed.finishedBooksWithTiming} more finished books with timing data`
                        : "Finish books to calibrate"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sort & Filter controls */}
          <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-primary)] flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-[var(--text-primary)]">{sortLabel}</p>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Sort buttons */}
                <div className="flex items-center gap-1 bg-[var(--bg-primary)]-dark/50 rounded-lg p-0.5">
                  {([
                    { mode: "recent" as SortMode, label: "Recent" },
                    { mode: "enjoyment" as SortMode, label: "⭐ Predicted" },
                    { mode: "shortest" as SortMode, label: "Shortest" },
                  ]).map(({ mode, label }) => (
                    <button
                      key={mode}
                      onClick={() => setSortMode(mode)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        sortMode === mode
                          ? "bg-white text-[var(--accent-dark)] shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Theme filter */}
                {analysis?.themeGroups && analysis.themeGroups.length > 0 && (
                  <select
                    value={themeFilter ?? ""}
                    onChange={(e) => setThemeFilter(e.target.value || null)}
                    className="text-xs rounded-lg border border-[var(--border-color)] bg-white px-2.5 py-1.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  >
                    <option value="">All themes</option>
                    {analysis.themeGroups.map((g) => (
                      <option key={g.name} value={g.name}>
                        {g.name} ({g.count})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Book list */}
            <div className="divide-y divide-cream-dark">
              {sortedBooks.length > 0 ? (
                sortedBooks.map((book) => (
                  <BookRow
                    key={book.id}
                    book={book}
                    ppd={effectivePPD}
                    predicted={predictedMap.get(book.bookId)}
                    onRemove={handleRemove}
                    isPremiumUser={premiumUser}
                    onLibrarySearch={handleLibrarySearch}
                  />
                ))
              ) : (
                <div className="text-center py-12 text-[var(--text-secondary)]/60">
                  <p>
                    {themeFilter
                      ? `No books match the "${themeFilter}" theme.`
                      : "No books to show."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Search Modal */}
      <BookSearchModal
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          loadData();
        }}
        defaultShelf="tbr"
      />

      {/* Share TBR Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]">
          <div className="fixed inset-0 bg-[var(--footer-bg)]/40" onClick={() => setShareOpen(false)} />
          <div className="relative z-50 w-full max-w-md mx-4 bg-white rounded-2xl shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">Share Your TBR</h2>
              <button
                onClick={() => setShareOpen(false)}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]-dark transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Share your current TBR list ({books.length} books) with the StoryCircle community or a specific reader.
              </p>

              {/* Public / Private toggle */}
              <div className="space-y-2">
                <label className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border-color)] cursor-pointer hover:bg-[var(--bg-primary)]/50 transition-colors">
                  <input
                    type="radio"
                    name="shareTarget"
                    value="public"
                    checked={shareTarget === "public"}
                    onChange={() => setShareTarget("public")}
                    className="text-[var(--accent)] focus:ring-[var(--accent)]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">🌐 Public Share</p>
                    <p className="text-xs text-[var(--text-secondary)]">Anyone with the link can view</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border-color)] cursor-pointer hover:bg-[var(--bg-primary)]/50 transition-colors">
                  <input
                    type="radio"
                    name="shareTarget"
                    value="private"
                    checked={shareTarget !== "public"}
                    onChange={() => setShareTarget(followingUsers[0]?.id ?? "private")}
                    className="text-[var(--accent)] focus:ring-[var(--accent)]"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[var(--text-primary)]">🔒 Share with a reader</p>
                    <p className="text-xs text-[var(--text-secondary)]">Only they can view</p>
                  </div>
                </label>
              </div>

              {/* User dropdown for private share */}
              {shareTarget !== "public" && (
                <div>
                  <label className="text-xs font-medium text-[var(--text-primary)]">Select reader:</label>
                  {followingUsers.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      You&apos;re not following anyone yet. Follow readers in the Circle first!
                    </p>
                  ) : (
                    <select
                      value={shareTarget}
                      onChange={(e) => setShareTarget(e.target.value)}
                      className="mt-1 w-full text-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {followingUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.displayName || u.username} (@{u.username})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 p-4 border-t border-[var(--border-color)]">
              <button
                onClick={() => setShareOpen(false)}
                className="px-4 py-2 rounded-full text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleShare}
                disabled={shareLoading || (shareTarget !== "public" && followingUsers.length === 0)}
                className="px-5 py-2 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {shareLoading ? "Sharing..." : "Share & Copy Link"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Library Search Modal */}
      {libraryModalOpen && libraryBook && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]">
          <div
            className="fixed inset-0 bg-[var(--footer-bg)]/40"
            onClick={() => {
              setLibraryModalOpen(false);
              setLibraryBook(null);
            }}
          />
          <div className="relative z-50 w-full max-w-md mx-4 bg-white rounded-2xl shadow-xl max-h-[80vh] flex flex-col">
            <LibrarySearch
              bookTitle={libraryBook.title}
              bookAuthor={libraryBook.author}
              onClose={() => {
                setLibraryModalOpen(false);
                setLibraryBook(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[var(--footer-bg)] text-white px-5 py-3 rounded-xl shadow-lg text-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
