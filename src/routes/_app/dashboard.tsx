import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { analyzeTBR, type TBRAnalysisResult } from "~/lib/tbr-analysis";
import { getAIRecommendations, type AIRecommendation } from "~/lib/ai-recommendations";
import { isPremium } from "~/lib/premium";
import { addBookToShelf } from "~/lib/books-fns";
import { getAmazonSearchUrl } from "~/lib/amazon";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

type UpNextTab = "predictions" | "ai-picks";

function Dashboard() {
  const { user } = Route.useRouteContext();
  const [analysis, setAnalysis] = useState<TBRAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiRecs, setAiRecs] = useState<AIRecommendation[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [premium, setPremium] = useState(false);
  const [activeTab, setActiveTab] = useState<UpNextTab>("predictions");
  const [addingTBR, setAddingTBR] = useState<string | null>(null);

  const displayName = user.displayName || user.username || "Reader";

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [result, prem] = await Promise.all([
          analyzeTBR(),
          isPremium(),
        ]);
        if (!cancelled) {
          setAnalysis(result);
          setPremium(prem);
        }
      } catch (e) {
        console.error("Failed to load analysis:", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load AI recommendations
  useEffect(() => {
    let cancelled = false;
    async function loadAI() {
      setAiLoading(true);
      try {
        const recs = await getAIRecommendations();
        if (!cancelled) setAiRecs(recs);
      } catch {
        // Silently fail
      } finally {
        if (!cancelled) setAiLoading(false);
      }
    }
    loadAI();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddToTBR = async (title: string, author: string) => {
    setAddingTBR(title);
    try {
      await addBookToShelf({
        bookData: { title, author },
        shelf: "tbr",
      });
    } catch {
      // Silently fail
    } finally {
      setAddingTBR(null);
    }
  };

  // ── Derived values ─────────────────────────────────────────────────
  const effectivePPD = analysis?.readingSpeed.isCalibrated
    ? analysis.readingSpeed.calibratedPPD!
    : analysis?.readingSpeed.selfReportedPPD ?? 30;

  const topEnjoyment = analysis?.predictedEnjoyment
    .filter((p) => p.predictedScore !== null)
    .sort((a, b) => (b.predictedScore ?? 0) - (a.predictedScore ?? 0))
    .slice(0, 3) ?? [];

  const hasData = analysis !== null && analysis.totalBooks > 0;

  // ── Loading state ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div>
          <div className="h-9 w-72 bg-[var(--bg-primary)]-dark rounded-lg" />
          <div className="h-4 w-48 bg-[var(--bg-primary)]-dark rounded mt-2" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl p-5 border border-[var(--border-color)] shadow-sm">
              <div className="h-8 w-8 bg-[var(--bg-primary)]-dark rounded mb-3" />
              <div className="h-7 w-16 bg-[var(--bg-primary)]-dark rounded" />
              <div className="h-3 w-24 bg-[var(--bg-primary)]-dark rounded mt-2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
          Welcome back, {displayName}
        </h1>
        <p className="mt-1 text-[var(--text-secondary)]">
          Here&apos;s what&apos;s happening in your reading world.
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white rounded-xl p-5 border border-[var(--border-color)] shadow-sm">
          <div className="text-2xl mb-2">📚</div>
          <div className="text-2xl font-bold text-[var(--text-primary)]">
            {analysis?.booksRead ?? 0}
          </div>
          <div className="text-sm text-[var(--text-secondary)] mt-1">Books Read</div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[var(--border-color)] shadow-sm">
          <div className="text-2xl mb-2">📋</div>
          <div className="text-2xl font-bold text-[var(--text-primary)]">
            {analysis?.totalBooks ?? 0}
          </div>
          <div className="text-sm text-[var(--text-secondary)] mt-1">TBR Count</div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[var(--border-color)] shadow-sm">
          <div className="text-2xl mb-2">📄</div>
          <div className="text-2xl font-bold text-[var(--text-primary)]">
            {analysis ? analysis.totalPages.toLocaleString() : "—"}
          </div>
          <div className="text-sm text-[var(--text-secondary)] mt-1">
            Pages in TBR
            {analysis && analysis.booksWithPages < analysis.totalBooks && (
              <span className="text-[var(--text-secondary)]/50 ml-1">
                ({analysis.booksWithPages}/{analysis.totalBooks} known)
              </span>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[var(--border-color)] shadow-sm">
          <div className="text-2xl mb-2">⏱️</div>
          <div className="text-2xl font-bold text-[var(--text-primary)]">
            {analysis?.estimatedDays ? `${analysis.estimatedDays}d` : "—"}
          </div>
          <div className="text-sm text-[var(--text-secondary)] mt-1">
            Est. Reading Time
            {analysis?.estimatedWeeks && (
              <span className="text-[var(--text-secondary)]/50 ml-1">
                (~{analysis.estimatedWeeks}w @ {effectivePPD} ppd)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Currently Reading + Up Next */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Currently Reading */}
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] mb-4">
            Currently Reading
          </h2>
          {analysis?.currentlyReading && analysis.currentlyReading.length > 0 ? (
            <div className="space-y-3">
              {analysis.currentlyReading.map((book) => (
                <div
                  key={book.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-primary)]/50"
                >
                  <div className="w-10 h-14 rounded bg-[var(--bg-primary)]-dark flex-shrink-0 overflow-hidden shadow-sm">
                    {book.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-secondary)]/30">
                        📖
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">{book.title}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{book.author}</p>
                    {book.pageCount && (
                      <p className="text-xs text-[var(--accent-dark)] mt-0.5">{book.pageCount} pages</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-[var(--text-secondary)]/60">
              <div className="text-4xl mb-3">📖</div>
              <p>No books in progress. Start reading!</p>
            </div>
          )}
        </div>

        {/* Up Next — with tabs */}
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          {/* Tabs */}
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setActiveTab("predictions")}
              className={`text-sm font-medium px-3 py-1.5 rounded-full transition-colors ${
                activeTab === "predictions"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]-dark"
              }`}
            >
              📋 Predictions
            </button>
            <button
              onClick={() => setActiveTab("ai-picks")}
              className={`text-sm font-medium px-3 py-1.5 rounded-full transition-colors ${
                activeTab === "ai-picks"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]-dark"
              }`}
            >
              🤖 AI Picks
            </button>
          </div>

          {/* Predictions tab */}
          {activeTab === "predictions" && (
            <>
              {topEnjoyment.length > 0 ? (
                <div className="space-y-3">
                  {topEnjoyment.map((pe) => {
                    const stars = pe.predictedScore
                      ? "⭐".repeat(Math.round(pe.predictedScore))
                      : "";
                    return (
                      <div
                        key={pe.bookId}
                        className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-primary)]/50"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {pe.bookTitle}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {pe.predictedScore ? (
                              <>
                                <span className="text-amber-500">{stars}</span>
                                <span className="ml-1">
                                  Predicted: {pe.predictedScore}/5
                                </span>
                                {pe.confidence === "high" && (
                                  <span className="ml-1 text-green-600 text-xs">• high confidence</span>
                                )}
                                {pe.confidence === "medium" && (
                                  <span className="ml-1 text-amber-600 text-xs">• medium confidence</span>
                                )}
                              </>
                            ) : (
                              <span className="text-[var(--text-secondary)]/50">Not enough data to predict</span>
                            )}
                          </p>
                        </div>
                        <a
                          href={getAmazonSearchUrl(pe.bookTitle, "")}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 px-2.5 py-1.5 rounded-full text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 transition-colors"
                        >
                          🛒 Buy
                        </a>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 text-[var(--text-secondary)]/60">
                  <div className="text-4xl mb-3">📋</div>
                  <p>
                    {hasData
                      ? "Rate more books to get personalized predictions."
                      : "Your personalized reading queue will appear here."}
                  </p>
                </div>
              )}
            </>
          )}

          {/* AI Picks tab */}
          {activeTab === "ai-picks" && (
            <>
              {aiLoading ? (
                <div className="text-center py-12 text-[var(--text-secondary)]/60">
                  <div className="animate-pulse text-4xl mb-3">🤖</div>
                  <p>Generating AI recommendations...</p>
                </div>
              ) : aiRecs.length > 0 ? (
                <div className="space-y-3">
                  {aiRecs.map((rec, i) => (
                    <div
                      key={`${rec.title}-${i}`}
                      className="flex items-start gap-3 p-3 rounded-lg bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {rec.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {rec.author}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]/70 mt-1 leading-relaxed">
                          {rec.reason}
                        </p>
                        {rec.tropes.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {rec.tropes.map((t) => (
                              <span
                                key={t}
                                className="inline-block text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <button
                          onClick={() => handleAddToTBR(rec.title, rec.author)}
                          disabled={addingTBR === rec.title}
                          className="px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          {addingTBR === rec.title ? "Adding..." : "Add to TBR"}
                        </button>
                        <a
                          href={getAmazonSearchUrl(rec.title, rec.author)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-full text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 transition-colors whitespace-nowrap"
                        >
                          🛒 Buy
                        </a>
                      </div>
                    </div>
                  ))}

                  {/* Premium upsell for free users */}
                  {!premium && aiRecs.length === 1 && (
                    <div className="mt-4 p-4 rounded-lg bg-[var(--cta)]/5 border border-[var(--cta)]/20 text-center">
                      <p className="text-sm font-medium text-[var(--cta-hover)] mb-2">
                        🔒 Unlock 5 AI-powered recommendations
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] mb-3">
                        Premium members get personalized AI picks based on their unique reading DNA.
                      </p>
                      <Link
                        to="/settings"
                        search={{ upgrade: "true" }}
                        className="inline-block rounded-full bg-[var(--accent)] text-white px-5 py-2 text-sm font-semibold hover:bg-[var(--accent-dark)] transition-colors"
                      >
                        Upgrade to Premium ✨
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-[var(--text-secondary)]/60">
                  <div className="text-4xl mb-3">🤖</div>
                  <p>
                    {hasData
                      ? "AI recommendations will appear here once you've rated more books."
                      : "Rate at least 3 books to unlock AI-powered recommendations."}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Theme Breakdown */}
      {analysis?.themeGroups && analysis.themeGroups.length > 0 && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] mb-4">
            Your TBR Themes
          </h2>
          <div className="space-y-3">
            {analysis.themeGroups.map((group) => {
              const maxCount = analysis.themeGroups[0].count;
              const widthPct = maxCount > 0 ? (group.count / maxCount) * 100 : 0;
              return (
                <div key={group.name} className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-primary)] w-32 flex-shrink-0 truncate">
                    {group.name}
                  </span>
                  <div className="flex-1 bg-[var(--bg-primary)]-dark rounded-full h-5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium text-[var(--text-secondary)] w-8 text-right">
                    {group.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
        <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] mb-4">
          Recent Activity
        </h2>
        {hasData ? (
          <div className="text-center py-12 text-[var(--text-secondary)]/60">
            <div className="text-4xl mb-3">✨</div>
            <p>More activity details coming soon — keep logging books!</p>
          </div>
        ) : (
          <div className="text-center py-12 text-[var(--text-secondary)]/60">
            <div className="text-4xl mb-3">✨</div>
            <p>
              Your reading activity will show up here once you start logging books.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
