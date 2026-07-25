import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { getSharedTBR, type TBRShareDetail } from "~/lib/social-fns";

export const Route = createFileRoute("/shared-tbr/$shareId")({
  component: SharedTBR,
});

function SharedTBR() {
  const { shareId } = Route.useParams();
  const [data, setData] = useState<TBRShareDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const result = await getSharedTBR({ shareId });
        if (!result) {
          setError("This shared TBR doesn't exist or has been removed.");
        } else {
          setData(result);
        }
      } catch (e: unknown) {
        setError("Failed to load shared TBR.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [shareId]);

  const displayName =
    data?.user.displayName || data?.user.username || "Reader";
  const totalPages = data?.books.reduce(
    (sum, b) => sum + (b.pageCount ?? 0),
    0,
  ) ?? 0;
  const estimatedDays =
    totalPages > 0 ? Math.ceil(totalPages / 30) : null;

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)]">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <Link
            to="/"
            className="flex items-center gap-2 text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
          >
            <span className="text-2xl">📖</span>
            <span className="font-serif text-lg font-semibold">
              StoryCircle
            </span>
          </Link>
        </div>

        {loading && (
          <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
            <div className="text-center py-16 text-[var(--text-secondary)]/60">
              <div className="animate-pulse text-5xl mb-4">📋</div>
              <p className="text-lg">Loading shared TBR...</p>
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm text-center py-16">
            <div className="text-5xl mb-4">😕</div>
            <p className="text-lg text-[var(--text-secondary)]">{error}</p>
            <Link
              to="/"
              className="mt-4 inline-block rounded-full bg-[var(--accent)] px-6 py-2 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
            >
              Go to StoryCircle
            </Link>
          </div>
        )}

        {!loading && data && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm p-6">
              <div className="flex items-center gap-4 flex-wrap">
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-semibold ${
                    data.user.archetypeColor
                      ? getAvatarClasses(data.user.archetypeColor)
                      : "bg-[var(--accent)]/20 text-[var(--accent-dark)]"
                  }`}
                >
                  {displayName.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] truncate">
                    {displayName}&apos;s TBR
                  </h1>
                  {data.user.archetypeName && data.user.archetypeEmoji && (
                    <span
                      className={`mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        getArchetypeBadge(data.user.archetypeColor)
                      }`}
                    >
                      {data.user.archetypeEmoji} {data.user.archetypeName}
                    </span>
                  )}
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    @{data.user.username}
                  </p>
                </div>

                <div className="flex gap-4 flex-shrink-0">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-[var(--accent-dark)]">
                      {data.books.length}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Books</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-[var(--accent-dark)]">
                      {totalPages.toLocaleString()}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Pages</p>
                  </div>
                  {estimatedDays !== null && (
                    <div className="text-center">
                      <p className="text-2xl font-bold text-[var(--accent-dark)]">
                        {estimatedDays}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {estimatedDays === 1 ? "Day" : "Days"} est.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <p className="mt-4 text-xs text-[var(--text-secondary)]/60">
                Shared{" "}
                {new Date(data.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--border-color)] bg-[var(--bg-primary)]">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  📋 {data.books.length} Books to Read
                </h2>
              </div>
              <div className="divide-y divide-cream-dark">
                {data.books.length === 0 ? (
                  <div className="text-center py-12 text-[var(--text-secondary)]/60">
                    <p>This TBR is empty.</p>
                  </div>
                ) : (
                  data.books.map((book) => (
                    <div
                      key={book.bookId}
                      className="flex items-center gap-4 p-3"
                    >
                      <div className="w-10 h-14 rounded-md bg-[var(--bg-primary)]-dark flex-shrink-0 overflow-hidden shadow-sm">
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

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {book.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {book.author}
                        </p>
                      </div>

                      {book.pageCount && (
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {book.pageCount}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]/60">
                            pages
                          </p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {estimatedDays !== null && (
              <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm p-4 text-center">
                <p className="text-sm text-[var(--text-secondary)]">
                  📊 Estimated total reading time:{" "}
                  <span className="font-semibold text-[var(--text-primary)]">
                    ~{estimatedDays} day{estimatedDays !== 1 ? "s" : ""}
                  </span>{" "}
                  <span className="text-[var(--text-secondary)]/50">
                    (at 30 pages/day)
                  </span>
                </p>
              </div>
            )}

            <div className="bg-gradient-to-br from-[var(--accent)]/10 to-[var(--bg-primary)] rounded-xl border border-[var(--accent)]/20 p-6 text-center">
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] mb-2">
                Ready to organize your own reading life?
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mb-4 max-w-md mx-auto">
                Join StoryCircle to get your own reading archetype,
                personalized TBR analysis, and connect with kindred book
                souls.
              </p>
              <div className="flex items-center justify-center gap-3">
                <Link
                  to="/onboarding"
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
                >
                  Get Started Free
                </Link>
                <Link
                  to="/login"
                  className="rounded-full border border-[var(--accent)] bg-white px-6 py-2.5 text-[var(--accent-dark)] text-sm font-medium hover:bg-[var(--accent)]/10 transition-colors"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function getAvatarClasses(color: string): string {
  switch (color) {
    case "sage":
      return "bg-[var(--accent)]/20 text-[var(--accent-dark)]";
    case "rose":
      return "bg-[var(--cta)]/20 text-[var(--cta)]";
    case "brown":
      return "bg-[var(--footer-bg)]/20 text-[var(--text-primary)]";
    default:
      return "bg-[var(--accent)]/20 text-[var(--accent-dark)]";
  }
}

function getArchetypeBadge(color: string): string {
  switch (color) {
    case "sage":
      return "bg-[var(--accent)]/10 text-[var(--accent-dark)]";
    case "rose":
      return "bg-[var(--cta)]/10 text-[var(--cta)]";
    case "brown":
      return "bg-[var(--footer-bg)]/10 text-[var(--text-primary)]";
    default:
      return "bg-[var(--accent)]/10 text-[var(--accent-dark)]";
  }
}
