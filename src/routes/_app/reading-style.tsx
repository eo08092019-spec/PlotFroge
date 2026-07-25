import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  analyzeReadingStyle,
  assignArchetype,
  getArchetypeInsights,
} from "~/lib/archetypes";
import { getPremiumStatus } from "~/lib/premium";
import { generatePersonalInsight } from "~/lib/ai-insights";
import { generateReadingPrediction } from "~/lib/ai-insights";

export const Route = createFileRoute("/_app/reading-style")({
  beforeLoad: async () => {
    const [analysis, insights, premiumStatus] = await Promise.all([
      analyzeReadingStyle(),
      getArchetypeInsights(),
      getPremiumStatus(),
    ]);
    return { analysis, insights, premiumStatus };
  },
  component: ReadingStyle,
});

// ── Color mapping ──────────────────────────────────────────────────────

function colorClasses(color: string) {
  switch (color) {
    case "sage":
      return {
        bg: "bg-[var(--accent)]/10",
        border: "border-[var(--accent)]/30",
        text: "text-[var(--accent-dark)]",
        badge: "bg-[var(--accent)] text-white",
        ring: "ring-[var(--accent)]/20",
      };
    case "rose":
      return {
        bg: "bg-[var(--cta)]/10",
        border: "border-[var(--cta)]/30",
        text: "text-[var(--cta-hover)]",
        badge: "bg-[var(--cta)] text-white",
        ring: "ring-[var(--cta)]/20",
      };
    case "brown":
    default:
      return {
        bg: "bg-[var(--footer-bg)]/10",
        border: "border-[var(--footer-bg)]/30",
        text: "text-[var(--text-primary)]",
        badge: "bg-[var(--footer-bg)] text-white",
        ring: "ring-[var(--footer-bg)]/20",
      };
  }
}

function confidenceStars(confidence: "high" | "medium" | "low") {
  switch (confidence) {
    case "high":
      return { stars: "★★★★★", label: "Very likely to love", color: "text-[var(--accent-dark)]" };
    case "medium":
      return { stars: "★★★☆☆", label: "Likely to enjoy", color: "text-[var(--text-secondary)]" };
    case "low":
      return { stars: "★☆☆☆☆", label: "Worth a try", color: "text-[var(--text-secondary)]/60" };
  }
}

// ── Component ──────────────────────────────────────────────────────────

function ReadingStyle() {
  const { analysis, insights, premiumStatus } = Route.useRouteContext() as {
    analysis: Awaited<ReturnType<typeof analyzeReadingStyle>>;
    insights: Awaited<ReturnType<typeof getArchetypeInsights>>;
    premiumStatus: Awaited<ReturnType<typeof getPremiumStatus>>;
  };

  const [retaking, setRetaking] = useState(false);
  const [assignError, setAssignError] = useState("");
  const [localArchetype, setLocalArchetype] = useState(insights.archetype);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [aiPrediction, setAiPrediction] = useState<string | null>(null);
  const [refreshingAI, setRefreshingAI] = useState(false);
  const [aiLoaded, setAiLoaded] = useState(false);

  // Load AI insights on mount for premium users
  useEffect(() => {
    if (!premiumStatus.isPremium || aiLoaded) return;
    let cancelled = false;
    async function loadAI() {
      try {
        const [insight, prediction] = await Promise.all([
          generatePersonalInsight(),
          generateReadingPrediction(),
        ]);
        if (!cancelled) {
          if (insight.isPremium && insight.insight) setAiInsight(insight.insight);
          if (prediction.isPremium && prediction.prediction) setAiPrediction(prediction.prediction);
        }
      } catch {
        // Silently fall back to static descriptions
      } finally {
        if (!cancelled) setAiLoaded(true);
      }
    }
    loadAI();
    return () => { cancelled = true; };
  }, [premiumStatus.isPremium, aiLoaded]);

  const handleRefreshAI = async () => {
    setRefreshingAI(true);
    try {
      const [insight, prediction] = await Promise.all([
        generatePersonalInsight(),
        generateReadingPrediction(),
      ]);
      if (insight.isPremium && insight.insight) setAiInsight(insight.insight);
      if (prediction.isPremium && prediction.prediction) setAiPrediction(prediction.prediction);
    } catch {
      // Keep existing values
    } finally {
      setRefreshingAI(false);
    }
  };

  const handleRetake = async () => {
    setRetaking(true);
    setAssignError("");
    try {
      const result = await assignArchetype();
      if (result.error) {
        setAssignError(result.error);
      } else if (result.archetype) {
        setLocalArchetype(result.archetype);
        // Reload to get fresh insights
        window.location.reload();
      }
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : "Failed to retake analysis.",
      );
    } finally {
      setRetaking(false);
    }
  };

  const archetype = localArchetype;
  const cc = archetype ? colorClasses(archetype.color) : colorClasses("brown");

  // ── Not enough data state ──────────────────────────────────────────
  if (analysis.needsMoreData) {
    const remaining = Math.max(0, 3 - analysis.ratedCount);
    const progressPct = Math.min(100, (analysis.ratedCount / 3) * 100);

    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
            Reading Style
          </h1>
          <p className="mt-1 text-[var(--text-secondary)]">
            Your reading DNA — tropes, patterns, and archetype.
          </p>
        </div>

        <div className="bg-white rounded-xl p-8 border border-[var(--border-color)] shadow-sm text-center">
          <div className="text-5xl mb-4">🔬</div>
          <h2 className="font-serif text-xl font-bold text-[var(--text-primary)] mb-2">
            Your Reading DNA is still sequencing...
          </h2>
          <p className="text-[var(--text-secondary)] mb-6">
            Rate {remaining} more {remaining === 1 ? "book" : "books"} to unlock
            your reading archetype and get personalized insights.
          </p>

          {/* Progress bar */}
          <div className="max-w-xs mx-auto">
            <div className="flex justify-between text-sm text-[var(--text-secondary)] mb-2">
              <span>{analysis.ratedCount} rated</span>
              <span>3 needed</span>
            </div>
            <div className="h-3 bg-[var(--bg-primary)]-dark rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] rounded-full transition-all duration-700 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <p className="mt-6 text-sm text-[var(--text-secondary)]/60">
            You have {analysis.totalRead} books on your Read shelf
            {analysis.totalRead > 0
              ? ` — add star ratings to ${remaining} more!`
              : " — start rating books to unlock your archetype!"}
          </p>
        </div>
      </div>
    );
  }

  // ── Full archetype profile ──────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
            Reading Style
          </h1>
          <p className="mt-1 text-[var(--text-secondary)]">
            Your reading DNA — tropes, patterns, and archetype.
          </p>
        </div>
        <button
          onClick={handleRetake}
          disabled={retaking}
          className="rounded-full border border-[var(--border-color)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-dark)] transition-colors disabled:opacity-50"
        >
          {retaking ? "Analyzing..." : "🔄 Retake Analysis"}
        </button>
      </div>

      {assignError && (
        <div className="bg-[var(--cta)]/10 border border-[var(--cta)]/30 rounded-xl px-4 py-3 text-sm text-[var(--cta-hover)]">
          {assignError}
        </div>
      )}

      {/* ── Archetype Card ─────────────────────────────────────────── */}
      {archetype && (
        <div
          className={`${cc.bg} ${cc.border} rounded-2xl border p-6 sm:p-8 shadow-sm`}
        >
          <div className="flex items-start gap-4 sm:gap-6">
            <div className="text-5xl sm:text-6xl shrink-0">{archetype.emoji}</div>
            <div>
              <span
                className={`inline-block ${cc.badge} text-xs font-semibold px-2.5 py-1 rounded-full mb-2`}
              >
                YOUR ARCHETYPE
              </span>
              <h2 className={`font-serif text-2xl sm:text-3xl font-bold ${cc.text}`}>
                {archetype.name}
              </h2>
              <p className="mt-2 text-[var(--text-secondary)] leading-relaxed max-w-xl">
                {insights.personality}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Your Reading DNA ─────────────────────────────────────── */}
        {analysis.signals && (
          <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
            <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4">
              🧬 Your Reading DNA
            </h3>
            <div className="space-y-4">
              <SignalBar
                label="Genre Diversity"
                value={analysis.signals.genreDiversity}
                detail={
                  analysis.signals.genreDiversity > 0.6
                    ? "You read widely across many genres"
                    : analysis.signals.genreDiversity > 0.3
                      ? "You have a balanced range of genres"
                      : "You know what you love and stick with it"
                }
              />
              <SignalBar
                label="Avg Page Count"
                value={Math.min(1, (analysis.signals.avgPageCount ?? 0) / 500)}
                detail={
                  (analysis.signals.avgPageCount ?? 0) > 400
                    ? `You love hefty reads (avg ${Math.round(analysis.signals.avgPageCount ?? 0)} pages)`
                    : (analysis.signals.avgPageCount ?? 0) > 200
                      ? `Medium-length books are your comfort zone (avg ${Math.round(analysis.signals.avgPageCount ?? 0)} pages)`
                      : `You prefer shorter, punchier reads (avg ${Math.round(analysis.signals.avgPageCount ?? 0)} pages)`
                }
              />
              <SignalBar
                label="Rating Variance"
                value={Math.min(1, (analysis.signals.ratingVariance ?? 0) / 2)}
                detail={
                  (analysis.signals.ratingVariance ?? 0) > 1.0
                    ? "Your ratings vary a lot — you're discerning!"
                    : (analysis.signals.ratingVariance ?? 0) > 0.5
                      ? "You have moderate variety in your ratings"
                      : "You're consistently enthusiastic about your reads"
                }
              />
              <SignalBar
                label="Series Loyalty"
                value={Math.min(1, (analysis.signals.seriesCompletionRate ?? 0) / 3)}
                detail={
                  (analysis.signals.seriesCompletionRate ?? 0) > 0.5
                    ? "You're a series finisher — you stick with authors"
                    : "You read broadly across different authors"
                }
              />
            </div>
          </div>
        )}

        {/* ── Your Tropes ──────────────────────────────────────────── */}
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4">
            🏷️ Your Tropes
          </h3>
          {analysis.topTropes.length > 0 ? (
            <div className="space-y-3">
              {analysis.topTropes.map((trope) => (
                <div
                  key={trope.name}
                  className="flex items-center justify-between"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {trope.name}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]/60">
                      {trope.count} {trope.count === 1 ? "book" : "books"} · avg{" "}
                      {trope.avgRating}★
                    </p>
                  </div>
                  <div className="flex gap-1 ml-3">
                    {Array.from({ length: Math.min(5, trope.count) }).map(
                      (_, i) => (
                        <div
                          key={i}
                          className="w-2 h-2 rounded-full bg-[var(--accent)]"
                        />
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[var(--text-secondary)]/60 text-sm text-center py-8">
              Rate more books to reveal your trope affinities.
            </p>
          )}
        </div>

        {/* ── Perfect Match ─────────────────────────────────────────── */}
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4">
            ✨ Perfect Match
          </h3>
          {analysis.perfectMatches.length > 0 ? (
            <div className="space-y-4">
              {analysis.perfectMatches.map((match) => {
                const conf = confidenceStars(match.confidence);
                return (
                  <div
                    key={match.bookId}
                    className="flex gap-3 p-3 rounded-lg hover:bg-[var(--bg-primary)] transition-colors"
                  >
                    {match.coverUrl ? (
                      <img
                        src={match.coverUrl}
                        alt={match.title}
                        className="w-12 h-18 object-cover rounded shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-18 bg-[var(--bg-primary)]-dark rounded shadow-sm shrink-0 flex items-center justify-center text-lg">
                        📖
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {match.title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]/60 truncate">
                        {match.author}
                      </p>
                      <p className={`text-xs mt-1 ${conf.color}`}>
                        {conf.stars} {match.predictedScore}/5 — {conf.label}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[var(--text-secondary)]/60 text-sm text-center py-8">
              Add books to your TBR and rate more reads to get perfect-match
              predictions.
            </p>
          )}
        </div>

        {/* ── Archetype Insights ────────────────────────────────────── */}
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
              💡 Archetype Insights
            </h3>
            {premiumStatus.isPremium && (
              <button
                onClick={handleRefreshAI}
                disabled={refreshingAI}
                className="text-xs text-[var(--accent)] hover:text-[var(--accent-dark)] transition-colors disabled:opacity-50"
              >
                {refreshingAI ? "🔄 Refreshing..." : "🔄 Refresh"}
              </button>
            )}
          </div>

          {/* AI Personality Insight (premium) or static (free) */}
          {premiumStatus.isPremium && aiInsight ? (
            <div className="mb-5 p-4 rounded-lg bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100">
              <p className="text-xs font-semibold text-purple-600/70 uppercase tracking-wider mb-1">
                🤖 AI Personality Insight
              </p>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {aiInsight}
              </p>
            </div>
          ) : null}

          {/* TBR order suggestion */}
          <div className="mb-5">
            <p className="text-xs font-semibold text-[var(--text-secondary)]/60 uppercase tracking-wider mb-2">
              How to order your TBR
            </p>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {insights.tbrOrderSuggestion}
            </p>
          </div>

          {/* Trope affinities */}
          {insights.tropeAffinities.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[var(--text-secondary)]/60 uppercase tracking-wider mb-2">
                Trope Affinities
              </p>
              <div className="flex flex-wrap gap-2">
                {insights.tropeAffinities.map((ta) => {
                  const strengthColor =
                    ta.strength === "strong"
                      ? "bg-[var(--accent)]/15 text-[var(--accent-dark)] border-[var(--accent)]/30"
                      : ta.strength === "moderate"
                        ? "bg-[var(--bg-primary)]-dark text-[var(--text-primary)] border-[var(--border-color)]"
                        : "bg-[var(--bg-primary)] text-[var(--text-secondary)]/70 border-[var(--border-color)]";
                  return (
                    <span
                      key={ta.name}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${strengthColor}`}
                    >
                      {ta.strength === "strong"
                        ? "🔥"
                        : ta.strength === "moderate"
                          ? "📌"
                          : "🌱"}
                      {ta.name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Reading Prediction (premium) ─────────────────────────── */}
          {premiumStatus.isPremium && (
            <div className="mt-5 pt-4 border-t border-[var(--border-color)]">
              <p className="text-xs font-semibold text-[var(--text-secondary)]/60 uppercase tracking-wider mb-2">
                📊 Reading Prediction
              </p>
              {aiPrediction ? (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed italic">
                    &ldquo;{aiPrediction}&rdquo;
                  </p>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]/60">
                  Generating your reading prediction...
                </p>
              )}
            </div>
          )}

          {/* ── Premium-gated insights for free users ─────────────────── */}
          {!premiumStatus.isPremium && (
            <div className="mt-5 pt-4 border-t border-[var(--border-color)]">
              <p className="text-xs font-semibold text-[var(--text-secondary)]/60 uppercase tracking-wider mb-3">
                🔒 Unlock AI Insights
              </p>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-primary)]/50 border border-[var(--border-color)]">
                  <span className="text-lg">🧠</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[var(--text-secondary)]">
                      AI Personality Insight
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]/60">
                      Get a witty, AI-generated reading personality description
                    </p>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]/40">🔒</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-primary)]/50 border border-[var(--border-color)]">
                  <span className="text-lg">📊</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[var(--text-secondary)]">
                      Reading Predictions
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]/60">
                      See what genre or mood you&apos;ll gravitate toward next
                    </p>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]/40">🔒</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-primary)]/50 border border-[var(--border-color)]">
                  <span className="text-lg">💬</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[var(--text-secondary)]">
                      Archetype Chat
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]/60">
                      Connect with readers who share your reading style
                    </p>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]/40">🔒</span>
                </div>
              </div>
              <Link
                to="/settings"
                search={{ upgrade: "true" }}
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:text-[var(--accent-dark)] transition-colors"
              >
                <span>✨</span> Upgrade to Premium for AI insights
              </Link>
            </div>
          )}

          {/* ── Static personality for free users (if not already shown) ── */}
          {!premiumStatus.isPremium && (
            <div className="mt-5 pt-4 border-t border-[var(--border-color)]">
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {insights.personality}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Archetype scores breakdown ──────────────────────────────── */}
      {analysis.archetypeScores.length > 0 && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4">
            📊 All Archetype Scores
          </h3>
          <div className="space-y-3">
            {analysis.archetypeScores.map((as) => {
              const ac = colorClasses(as.color);
              const isUser = archetype?.name === as.name;
              return (
                <div
                  key={as.name}
                  className={`flex items-center gap-3 p-3 rounded-lg ${
                    isUser ? `${ac.bg} ${ac.border} border` : ""
                  }`}
                >
                  <span className="text-2xl shrink-0">{as.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {as.name}
                      </p>
                      {isUser && (
                        <span
                          className={`${ac.badge} text-[10px] font-semibold px-1.5 py-0.5 rounded-full`}
                        >
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="h-2 bg-[var(--bg-primary)]-dark rounded-full mt-1 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          as.color === "sage"
                            ? "bg-[var(--accent)]"
                            : as.color === "rose"
                              ? "bg-[var(--cta)]"
                              : "bg-[var(--footer-bg)]"
                        }`}
                        style={{ width: `${Math.min(100, as.score * 80)}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-sm font-mono text-[var(--text-secondary)] shrink-0 w-10 text-right">
                    {as.score}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Signal bar sub-component ──────────────────────────────────────────

function SignalBar({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  const pct = Math.round(clamp(value) * 100);
  const level =
    pct >= 70 ? "High" : pct >= 35 ? "Moderate" : "Low";

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-[var(--text-primary)]">{label}</span>
        <span className="text-xs text-[var(--text-secondary)]/60">{level}</span>
      </div>
      <div className="h-2 bg-[var(--bg-primary)]-dark rounded-full overflow-hidden">
        <div
          className="h-full bg-[var(--accent)] rounded-full transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-[var(--text-secondary)]/60 mt-1">{detail}</p>
    </div>
  );
}

function clamp(v: number): number {
  return Math.max(0, Math.min(1, v));
}
