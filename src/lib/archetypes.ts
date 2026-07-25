import { createServerFn } from "@tanstack/react-start";
import { eq, and } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";

// ── Types ──────────────────────────────────────────────────────────────

export interface ArchetypeSignals {
  genreDiversity: number;
  avgPageCount: number;
  seriesCompletionRate: number;
  ratingVariance: number;
  darkThemesRatio: number;
  settingDiversity: number;
  avgRating: number;
  totalRead: number;
}

export interface ArchetypeScore {
  name: string;
  emoji: string;
  description: string;
  color: string;
  score: number;
}

export interface TopTrope {
  name: string;
  count: number;
  avgRating: number;
}

export interface PerfectMatch {
  bookId: string;
  title: string;
  author: string;
  coverUrl: string | null;
  predictedScore: number;
  confidence: "high" | "medium" | "low";
  basedOn: number;
}

export interface ReadingStyleResult {
  signals: ArchetypeSignals | null;
  archetypeScores: ArchetypeScore[];
  topTropes: TopTrope[];
  perfectMatches: PerfectMatch[];
  needsMoreData: boolean;
  ratedCount: number;
  totalRead: number;
}

export interface ArchetypeInsights {
  personality: string;
  tropeAffinities: { name: string; strength: "strong" | "moderate" | "emerging" }[];
  tbrOrderSuggestion: string;
  archetype: { name: string; emoji: string; description: string; color: string } | null;
}

export interface AssignedArchetype {
  id: string;
  name: string;
  emoji: string;
  description: string;
  color: string;
}

// ── Constants ──────────────────────────────────────────────────────────

const DARK_GENRES = new Set([
  "horror", "thriller", "dark", "gothic", "noir", "mystery",
  "mystery/thriller",
]);

const SETTING_GENRES = new Set([
  "travel", "adventure", "historical", "world", "historical fiction",
  "science fiction", "fantasy", "non-fiction", "memoir",
]);

// ── Normalization helpers ──────────────────────────────────────────────

/** Clamp value to [0, 1] */
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Normalize avgPageCount: 500 pages → 1.0 */
function normPageCount(avg: number): number {
  return clamp01(avg / 500);
}

/** Normalize ratingVariance: 2.0 → 1.0 (max plausible variance on 1-5 scale) */
function normVariance(v: number): number {
  return clamp01(v / 2);
}

/** Normalize seriesCompletionRate: 3+ books/author → 1.0 */
function normSeriesRate(rate: number): number {
  return clamp01(rate / 3);
}

/** Normalize avgRating (1-5 scale → 0-1) */
function normRating(r: number): number {
  return clamp01((r - 1) / 4);
}

// ── Helpers ────────────────────────────────────────────────────────────

function stdDev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sqDiffs = values.map((v) => (v - mean) ** 2);
  return Math.sqrt(sqDiffs.reduce((a, b) => a + b, 0) / values.length);
}

function overlapCount<T>(a: T[], b: Set<T>): number {
  let count = 0;
  for (const item of a) {
    if (b.has(item)) count++;
  }
  return count;
}

// ── Quiz-based archetype computation (for onboarding) ──────────────────

export function computeQuizArchetypeName(
  selectedGenres: string[],
  readingSpeed: string,
  booksPerYear: number | null,
): string {
  const genres = selectedGenres.map((g) => g.toLowerCase().trim());
  const numGenres = Math.max(1, genres.length);

  const genreDiversity = clamp01(genres.length / 12);
  const darkThemesRatio = clamp01(
    genres.filter((g) => DARK_GENRES.has(g)).length / numGenres,
  );
  const settingDiversity = clamp01(
    genres.filter((g) => SETTING_GENRES.has(g)).length / numGenres,
  );

  // Quiz-approximated signals
  let avgPageCountNorm = 0.5;
  if (readingSpeed === "fast") avgPageCountNorm = 0.7;
  else if (readingSpeed === "slow") avgPageCountNorm = 0.3;

  let seriesCompletionRateNorm = 0.5;
  const bpy = booksPerYear ?? 25;
  if (bpy >= 50) seriesCompletionRateNorm = 0.8;
  else if (bpy >= 30) seriesCompletionRateNorm = 0.6;
  else if (bpy <= 15) seriesCompletionRateNorm = 0.4;

  // Unknown from quiz: use moderate defaults
  const ratingVarianceNorm = 0.5;
  const avgRatingNorm = 0.7;

  const scores = scoreAllArchetypes({
    genreDiversity,
    avgPageCountNorm,
    seriesCompletionRateNorm,
    ratingVarianceNorm,
    darkThemesRatio,
    settingDiversity,
    avgRatingNorm,
  });

  return scores[0].name;
}

// ── Scoring engine ─────────────────────────────────────────────────────

function scoreAllArchetypes(signals: {
  genreDiversity: number;
  avgPageCountNorm: number;
  seriesCompletionRateNorm: number;
  ratingVarianceNorm: number;
  darkThemesRatio: number;
  settingDiversity: number;
  avgRatingNorm: number;
}): { name: string; score: number }[] {
  const {
    genreDiversity,
    avgPageCountNorm,
    seriesCompletionRateNorm,
    ratingVarianceNorm,
    darkThemesRatio,
    settingDiversity,
    avgRatingNorm,
  } = signals;

  const scores: { name: string; score: number }[] = [
    {
      name: "The Compulsive World-Builder",
      score: avgPageCountNorm * 1.0 + (1 - genreDiversity) * 0.5,
    },
    {
      name: "The Mood Reader",
      score: ratingVarianceNorm * 1.0 + genreDiversity * 0.5,
    },
    {
      name: "The Completionist",
      score:
        seriesCompletionRateNorm * 1.0 +
        avgRatingNorm * 0.5 -
        ratingVarianceNorm * 0.3,
    },
    {
      name: "The Genre Devotee",
      score: (1 - genreDiversity) * 1.0 + seriesCompletionRateNorm * 0.5,
    },
    {
      name: "The Night Owl Reader",
      score: darkThemesRatio * 1.0 + avgPageCountNorm * 0.5,
    },
    {
      name: "The Armchair Adventurer",
      score: settingDiversity * 1.0 + genreDiversity * 0.5,
    },
  ];

  scores.sort((a, b) => b.score - a.score);
  return scores;
}

// ── Server Function: analyzeReadingStyle ───────────────────────────────

export const analyzeReadingStyle = createServerFn().handler(
  async (): Promise<ReadingStyleResult> => {
    const user = await requireAuth();

    // ── Fetch all user books with ratings (shelf='read') ──────────────
    const readRows = await db
      .select({
        userBookId: schema.userBooks.id,
        bookId: schema.books.id,
        title: schema.books.title,
        author: schema.books.author,
        coverUrl: schema.books.coverUrl,
        pageCount: schema.books.pageCount,
        genres: schema.books.genres,
        tropes: schema.books.tropes,
        userRating: schema.userBooks.userRating,
      })
      .from(schema.userBooks)
      .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.shelf, "read"),
        ),
      );

    // Also fetch TBR books for perfect match predictions
    const tbrRows = await db
      .select({
        bookId: schema.books.id,
        title: schema.books.title,
        author: schema.books.author,
        coverUrl: schema.books.coverUrl,
        genres: schema.books.genres,
        tropes: schema.books.tropes,
      })
      .from(schema.userBooks)
      .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.shelf, "tbr"),
        ),
      );

    const rated = readRows.filter(
      (r) => r.userRating != null && r.userRating > 0,
    );
    const ratedCount = rated.length;
    const totalRead = readRows.length;

    if (ratedCount < 3) {
      return {
        signals: null,
        archetypeScores: [],
        topTropes: [],
        perfectMatches: [],
        needsMoreData: true,
        ratedCount,
        totalRead,
      };
    }

    // ── Compute signals ──────────────────────────────────────────────

    // Genre diversity
    const allGenres = new Set<string>();
    for (const r of rated) {
      for (const g of r.genres ?? []) {
        if (g) allGenres.add(g.toLowerCase().trim());
      }
    }
    const genreDiversity = clamp01(allGenres.size / Math.max(1, ratedCount));

    // Average page count
    const pages = rated.map((r) => r.pageCount ?? 0).filter((p) => p > 0);
    const avgPageCount =
      pages.length > 0
        ? pages.reduce((a, b) => a + b, 0) / pages.length
        : 0;

    // Series completion rate: count (books with same author) / distinct authors
    const authorCounts = new Map<string, number>();
    for (const r of rated) {
      const author = r.author.toLowerCase().trim();
      authorCounts.set(author, (authorCounts.get(author) ?? 0) + 1);
    }
    let sameAuthorBooks = 0;
    for (const count of authorCounts.values()) {
      if (count > 1) sameAuthorBooks += count;
    }
    const seriesCompletionRate = clamp01(
      authorCounts.size > 0 ? sameAuthorBooks / ratedCount : 0,
    );

    // Rating variance
    const ratings = rated.map((r) => r.userRating!);
    const ratingVariance = stdDev(ratings);

    // Dark themes ratio
    let darkCount = 0;
    for (const r of rated) {
      const genres = (r.genres ?? []).map((g) => g.toLowerCase().trim());
      const tropes = (r.tropes ?? []).map((t) => t.toLowerCase().trim());
      const hasDarkGenre = genres.some((g) => DARK_GENRES.has(g));
      const hasDarkTrope = tropes.some((t) => DARK_GENRES.has(t));
      if (hasDarkGenre || hasDarkTrope) darkCount++;
    }
    const darkThemesRatio = clamp01(darkCount / Math.max(1, ratedCount));

    // Setting diversity
    let settingCount = 0;
    for (const r of rated) {
      const genres = (r.genres ?? []).map((g) => g.toLowerCase().trim());
      if (genres.some((g) => SETTING_GENRES.has(g))) settingCount++;
    }
    const settingDiversity = clamp01(settingCount / Math.max(1, ratedCount));

    // Average rating
    const avgRating =
      ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

    const signals: ArchetypeSignals = {
      genreDiversity,
      avgPageCount,
      seriesCompletionRate,
      ratingVariance,
      darkThemesRatio,
      settingDiversity,
      avgRating,
      totalRead,
    };

    // ── Score archetypes ─────────────────────────────────────────────
    const rawScores = scoreAllArchetypes({
      genreDiversity,
      avgPageCountNorm: normPageCount(avgPageCount),
      seriesCompletionRateNorm: normSeriesRate(seriesCompletionRate),
      ratingVarianceNorm: normVariance(ratingVariance),
      darkThemesRatio,
      settingDiversity,
      avgRatingNorm: normRating(avgRating),
    });

    // ── Top tropes from highly-rated books ───────────────────────────
    const tropeMap = new Map<
      string,
      { count: number; totalRating: number }
    >();
    for (const r of rated) {
      for (const t of r.tropes ?? []) {
        if (!t) continue;
        const key = t.trim();
        const entry = tropeMap.get(key) ?? { count: 0, totalRating: 0 };
        entry.count++;
        entry.totalRating += r.userRating!;
        tropeMap.set(key, entry);
      }
    }

    const topTropes: TopTrope[] = Array.from(tropeMap.entries())
      .map(([name, { count, totalRating }]) => ({
        name,
        count,
        avgRating: Math.round((totalRating / count) * 10) / 10,
      }))
      .sort((a, b) => b.count - a.count || b.avgRating - a.avgRating)
      .slice(0, 5);

    // ── Perfect matches (TBR prediction) ────────────────────────────
    const ratedGenresSet = new Set(allGenres);
    const perfectMatches: PerfectMatch[] = tbrRows
      .map((tbr) => {
        const tbrGenres = (tbr.genres ?? [])
          .map((g) => g.toLowerCase().trim())
          .filter(Boolean);
        const tbrAuthor = tbr.author.toLowerCase().trim();

        const overlaps = rated
          .map((r) => {
            const rGenres = (r.genres ?? [])
              .map((g) => g.toLowerCase().trim())
              .filter(Boolean);
            const genreOverlap = overlapCount(tbrGenres, new Set(rGenres));
            const sameAuthor = r.author.toLowerCase().trim() === tbrAuthor;
            return {
              rating: r.userRating!,
              genreOverlap,
              sameAuthor,
              weight: genreOverlap + (sameAuthor ? 2 : 0),
            };
          })
          .filter((o) => o.weight > 0);

        if (overlaps.length === 0) {
          return null;
        }

        const totalWeight = overlaps.reduce((s, o) => s + o.weight, 0);
        const weightedScore =
          overlaps.reduce((s, o) => s + o.rating * o.weight, 0) / totalWeight;

        const sameAuthorReads = overlaps.filter((o) => o.sameAuthor);
        const authorBoost =
          sameAuthorReads.length > 0
            ? Math.min(
                sameAuthorReads.reduce((s, o) => s + o.rating, 0) /
                  sameAuthorReads.length /
                  5,
                1,
              ) * 0.3
            : 0;

        const finalScore = Math.min(5, Math.max(1, weightedScore + authorBoost));

        let confidence: "high" | "medium" | "low";
        if (overlaps.length >= 5 && totalWeight >= 8) confidence = "high";
        else if (overlaps.length >= 2) confidence = "medium";
        else confidence = "low";

        return {
          bookId: tbr.bookId,
          title: tbr.title,
          author: tbr.author,
          coverUrl: tbr.coverUrl,
          predictedScore: Math.round(finalScore * 10) / 10,
          confidence,
          basedOn: overlaps.length,
        };
      })
      .filter((m): m is PerfectMatch => m !== null)
      .sort((a, b) => b.predictedScore - a.predictedScore)
      .slice(0, 3);

    // ── Enrich scores with archetype DB data ────────────────────────
    const archetypeRows = await db.select().from(schema.archetypes);
    const archetypeMap = new Map(archetypeRows.map((a) => [a.name, a]));

    const archetypeScores: ArchetypeScore[] = rawScores.map((rs) => {
      const dbArchetype = archetypeMap.get(rs.name);
      return {
        name: rs.name,
        emoji: dbArchetype?.emoji ?? "",
        description: dbArchetype?.description ?? "",
        color: dbArchetype?.color ?? "sage",
        score: Math.round(rs.score * 100) / 100,
      };
    });

    return {
      signals,
      archetypeScores,
      topTropes,
      perfectMatches,
      needsMoreData: false,
      ratedCount,
      totalRead,
    };
  },
);

// ── Server Function: assignArchetype ──────────────────────────────────

export const assignArchetype = createServerFn().handler(
  async (): Promise<{
    archetype: AssignedArchetype | null;
    error?: string;
  }> => {
    const user = await requireAuth();

    const analysis = await analyzeReadingStyle();

    if (analysis.needsMoreData) {
      return {
        archetype: null,
        error: `Rate at least 3 books to unlock your archetype (${analysis.ratedCount} rated so far)`,
      };
    }

    if (analysis.archetypeScores.length === 0) {
      return {
        archetype: null,
        error: "Rate at least 3 books to unlock your archetype",
      };
    }

    const topScore = analysis.archetypeScores[0];

    // Look up archetype ID
    const archetypeRows = await db
      .select()
      .from(schema.archetypes)
      .where(eq(schema.archetypes.name, topScore.name))
      .limit(1);

    if (archetypeRows.length === 0) {
      return {
        archetype: null,
        error: "Archetype not found in database",
      };
    }

    // Update user
    await db
      .update(schema.users)
      .set({
        archetypeId: archetypeRows[0].id,
        archetypeLockedAt: new Date(),
      })
      .where(eq(schema.users.id, user.id));

    return {
      archetype: {
        id: archetypeRows[0].id,
        name: archetypeRows[0].name,
        emoji: archetypeRows[0].emoji,
        description: archetypeRows[0].description,
        color: archetypeRows[0].color,
      },
    };
  },
);

// ── Server Function: getArchetypeInsights ─────────────────────────────

export const getArchetypeInsights = createServerFn().handler(
  async (): Promise<ArchetypeInsights> => {
    const user = await requireAuth();
    const analysis = await analyzeReadingStyle();

    // Get current archetype from user record
    let archetype: ArchetypeInsights["archetype"] = null;

    if (user.archetypeId) {
      const rows = await db
        .select()
        .from(schema.archetypes)
        .where(eq(schema.archetypes.id, user.archetypeId))
        .limit(1);

      if (rows.length > 0) {
        archetype = {
          name: rows[0].name,
          emoji: rows[0].emoji,
          description: rows[0].description,
          color: rows[0].color,
        };
      }
    }

    // If no archetype assigned yet but we have enough data, use the top score
    if (!archetype && !analysis.needsMoreData && analysis.archetypeScores.length > 0) {
      const top = analysis.archetypeScores[0];
      archetype = {
        name: top.name,
        emoji: top.emoji,
        description: top.description,
        color: top.color,
      };
    }

    // ── Trope affinities ──────────────────────────────────────────────
    const tropeAffinities: ArchetypeInsights["tropeAffinities"] =
      analysis.topTropes.slice(0, 5).map((t) => ({
        name: t.name,
        strength:
          t.count >= 3 ? "strong" : t.count >= 2 ? "moderate" : "emerging",
      }));

    // ── Personality & TBR order ───────────────────────────────────────
    const archetypeName = archetype?.name ?? "";
    let personality = "";
    let tbrOrderSuggestion = "";

    if (archetypeName.includes("World-Builder")) {
      personality =
        "You're drawn to immersive worlds and sweeping narratives. You don't just read books — you move into them. Your ideal read has rich world-building, complex systems, and enough pages to lose yourself for weeks.";
      tbrOrderSuggestion =
        "Start with the longest book in a new series — you'll want the deep dive. If a book is part of a completed series, read them back to back to maintain immersion. Save standalone palette-cleansers for between marathon series reads.";
    } else if (archetypeName.includes("Mood Reader")) {
      personality =
        "Your reading life is beautifully unpredictable. You follow your curiosity wherever it leads, and your TBR reflects the full spectrum of your interests. Variety isn't just nice for you — it's essential.";
      tbrOrderSuggestion =
        "Keep a 'mood shelf' of 5-10 TBR books across different genres so you always have the right book for the right moment. Don't force yourself to stick to a rigid order — your best reading happens when you follow the vibe.";
    } else if (archetypeName.includes("Completionist")) {
      personality =
        "You're the reader who finishes what they start — every book, every series, every author's backlist. Your reading life has a satisfying order to it, and crossing off that last book feels like winning.";
      tbrOrderSuggestion =
        "Read series in publication order — you'll catch every reference and Easter egg. Group books by author and work through backlists systematically. Track your series progress to get that satisfying ✓ on every completed collection.";
    } else if (archetypeName.includes("Genre Devotee")) {
      personality =
        "You know exactly what you love, and you're not afraid to go deep. Your favorite genres aren't just categories — they're homes. You're the expert your friends turn to for recommendations in your wheelhouse.";
      tbrOrderSuggestion =
        "Prioritize new releases in your favorite genres first — they'll almost certainly delight you. Sprinkle in adjacent genres at a 80/20 ratio (80% comfort zone, 20% exploration) to gently expand your horizons without losing your center.";
    } else if (archetypeName.includes("Night Owl")) {
      personality =
        "The quiet hours are when your reading comes alive. You gravitate toward atmospheric, psychologically rich books that match the stillness of late-night reading sessions. Darkness isn't scary to you — it's compelling.";
      tbrOrderSuggestion =
        "Save your most atmospheric, slow-burn books for evening reading sessions. Alternate between genuinely dark reads and lighter-but-still-moody palate cleansers to keep your late-night stack from becoming overwhelming.";
    } else if (archetypeName.includes("Armchair Adventurer")) {
      personality =
        "Every book is a plane ticket for you. You read to explore different cultures, landscapes, and ways of life. Your bookshelf is a passport, and your TBR spans continents. You're endlessly curious about the world.";
      tbrOrderSuggestion =
        "Organize your TBR by setting or region — 'read around the world' style. Alternate between familiar settings and completely new territories to keep the sense of discovery fresh. Pair fiction set in a place with non-fiction about it for a richer journey.";
    } else {
      personality =
        "Your reading style is still emerging — keep reading and rating books to unlock your full reading personality profile. Every book you rate helps us understand what makes your reader heart beat.";
      tbrOrderSuggestion =
        "Rate at least 3 books to get personalized TBR ordering recommendations based on your unique reading style.";
    }

    return {
      personality,
      tropeAffinities,
      tbrOrderSuggestion,
      archetype,
    };
  },
);
