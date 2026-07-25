import { createServerFn } from "@tanstack/react-start";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";
import { getPagesPerDay } from "./books-fns";

// ── Types ──────────────────────────────────────────────────────────────

export interface ThemeGroup {
  name: string;
  count: number;
  bookIds: string[];
}

export interface TropeGroup {
  name: string;
  count: number;
  bookIds: string[];
}

export interface PredictedEnjoyment {
  bookId: string;
  bookTitle: string;
  predictedScore: number | null; // 1-5, null if not enough data
  confidence: "high" | "medium" | "low";
  basedOn: number; // how many rated books informed this
  authorBoost: number; // 0-1 bonus from same-author reads
}

export interface CalibratedSpeed {
  selfReportedSpeed: "slow" | "average" | "fast" | null;
  selfReportedPPD: number;
  calibratedPPD: number | null;
  finishedBooksWithTiming: number;
  isCalibrated: boolean;
}

export interface TBRAnalysisResult {
  totalBooks: number;
  totalPages: number;
  booksWithPages: number;
  estimatedDays: number | null;
  estimatedWeeks: number | null;
  estimatedMonths: number | null;
  readingSpeed: CalibratedSpeed;
  themeGroups: ThemeGroup[];
  tropeGroups: TropeGroup[];
  predictedEnjoyment: PredictedEnjoyment[];
  currentlyReading: {
    id: string;
    bookId: string;
    title: string;
    author: string;
    coverUrl: string | null;
    pageCount: number | null;
  }[];
  booksRead: number;
}

export interface TBRSummaryResult {
  totalBooks: number;
  estimatedDays: number | null;
  topTheme: string | null;
  archetypeName: string | null;
  archetypeEmoji: string | null;
}

// ── Helpers ────────────────────────────────────────────────────────────

function safeAverage(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Count overlapping items between two arrays */
function overlapCount(a: (string | null)[], b: (string | null)[]): number {
  const setA = new Set(a.filter(Boolean) as string[]);
  let count = 0;
  for (const item of b) {
    if (item && setA.has(item)) count++;
  }
  return count;
}

// ── Server Function: analyzeTBR ────────────────────────────────────────

export const analyzeTBR = createServerFn().handler(async (): Promise<TBRAnalysisResult> => {
  const user = await requireAuth();

  // ── 1. Fetch all user books with full book details ─────────────────
  const allUserBooks = await db
    .select({
      userBookId: schema.userBooks.id,
      bookId: schema.books.id,
      title: schema.books.title,
      author: schema.books.author,
      coverUrl: schema.books.coverUrl,
      pageCount: schema.books.pageCount,
      genres: schema.books.genres,
      tropes: schema.books.tropes,
      shelf: schema.userBooks.shelf,
      userRating: schema.userBooks.userRating,
      readingTimeDays: schema.userBooks.readingTimeDays,
      finishedAt: schema.userBooks.finishedAt,
      createdAt: schema.userBooks.createdAt,
    })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
    .where(eq(schema.userBooks.userId, user.id));

  // Categorize
  const tbrBooks = allUserBooks.filter((b) => b.shelf === "tbr");
  const readBooks = allUserBooks.filter((b) => b.shelf === "read");
  const readingBooks = allUserBooks.filter((b) => b.shelf === "reading");

  // ── 2. Calibrated reading speed ────────────────────────────────────
  const selfReportedSpeed = user.readingSpeed;
  const selfReportedPPD = getPagesPerDay(selfReportedSpeed);

  const finishedWithTiming = readBooks.filter(
    (b) => (b.readingTimeDays ?? 0) > 0 && (b.pageCount ?? 0) > 0,
  );

  const actualPPDs = finishedWithTiming.map(
    (b) => b.pageCount! / b.readingTimeDays!,
  );

  let calibratedPPD: number | null = null;
  let isCalibrated = false;

  if (finishedWithTiming.length >= 3) {
    calibratedPPD = Math.round(safeAverage(actualPPDs)!);
    isCalibrated = true;
  }

  const effectivePPD = isCalibrated ? calibratedPPD! : selfReportedPPD;

  const readingSpeed: CalibratedSpeed = {
    selfReportedSpeed,
    selfReportedPPD,
    calibratedPPD,
    finishedBooksWithTiming: finishedWithTiming.length,
    isCalibrated,
  };

  // ── 3. Basic stats ─────────────────────────────────────────────────
  const totalBooks = tbrBooks.length;
  const totalPages = tbrBooks.reduce((sum, b) => sum + (b.pageCount ?? 0), 0);
  const booksWithPages = tbrBooks.filter((b) => (b.pageCount ?? 0) > 0).length;

  let estimatedDays: number | null = null;
  let estimatedWeeks: number | null = null;
  let estimatedMonths: number | null = null;

  if (totalPages > 0 && effectivePPD > 0) {
    estimatedDays = Math.ceil(totalPages / effectivePPD);
    estimatedWeeks = Math.ceil(estimatedDays / 7);
    estimatedMonths = Math.ceil(estimatedDays / 30);
  }

  // ── 4. Theme groups ─────────────────────────────────────────────────
  const genreFrequency = new Map<string, Set<string>>();

  for (const book of tbrBooks) {
    const genres = book.genres ?? [];
    if (genres.length === 0) {
      // "Uncategorized"
      const uncat = genreFrequency.get("Uncategorized") ?? new Set();
      uncat.add(book.bookId);
      genreFrequency.set("Uncategorized", uncat);
    } else {
      for (const genre of genres) {
        const bookSet = genreFrequency.get(genre) ?? new Set();
        bookSet.add(book.bookId);
        genreFrequency.set(genre, bookSet);
      }
    }
  }

  const themeGroups: ThemeGroup[] = Array.from(genreFrequency.entries())
    .filter(([, bookSet]) => bookSet.size >= 2 || genreFrequency.get("Uncategorized") === bookSet)
    .map(([name, bookSet]) => ({
      name,
      count: bookSet.size,
      bookIds: Array.from(bookSet),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // ── 5. Trope groups ─────────────────────────────────────────────────
  const tropeFrequency = new Map<string, Set<string>>();

  for (const book of tbrBooks) {
    const tropes = book.tropes ?? [];
    for (const trope of tropes) {
      const bookSet = tropeFrequency.get(trope) ?? new Set();
      bookSet.add(book.bookId);
      tropeFrequency.set(trope, bookSet);
    }
  }

  const tropeGroups: TropeGroup[] = Array.from(tropeFrequency.entries())
    .filter(([, bookSet]) => bookSet.size >= 2)
    .map(([name, bookSet]) => ({
      name,
      count: bookSet.size,
      bookIds: Array.from(bookSet),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // ── 6. Predicted enjoyment ─────────────────────────────────────────
  const ratedReadBooks = readBooks.filter((b) => b.userRating != null && b.userRating > 0);

  const predictedEnjoyment: PredictedEnjoyment[] = tbrBooks.map((tbrBook) => {
    const tbrGenres = (tbrBook.genres ?? []).filter(Boolean) as string[];
    const tbrAuthor = tbrBook.author;

    // Find overlapping read books
    const overlaps = ratedReadBooks
      .map((readBook) => {
        const readGenres = (readBook.genres ?? []).filter(Boolean) as string[];
        const genreOverlap = overlapCount(tbrGenres, readGenres);
        const sameAuthor = readBook.author === tbrAuthor;

        return {
          rating: readBook.userRating!,
          genreOverlap,
          sameAuthor,
          weight: genreOverlap + (sameAuthor ? 2 : 0), // author adds weight
        };
      })
      .filter((o) => o.weight > 0);

    if (overlaps.length === 0) {
      return {
        bookId: tbrBook.bookId,
        bookTitle: tbrBook.title,
        predictedScore: null,
        confidence: "low",
        basedOn: 0,
        authorBoost: 0,
      };
    }

    // Weighted average
    const totalWeight = overlaps.reduce((s, o) => s + o.weight, 0);
    const weightedScore = overlaps.reduce((s, o) => s + o.rating * o.weight, 0) / totalWeight;

    // Author affinity boost
    const sameAuthorReads = overlaps.filter((o) => o.sameAuthor);
    const authorBoost = sameAuthorReads.length > 0
      ? Math.min(sameAuthorReads.reduce((s, o) => s + o.rating, 0) / sameAuthorReads.length / 5, 1) * 0.3
      : 0;

    const finalScore = Math.min(5, Math.max(1, weightedScore + authorBoost));

    // Confidence based on number of overlapping reads and weight
    let confidence: "high" | "medium" | "low";
    if (overlaps.length >= 5 && totalWeight >= 8) {
      confidence = "high";
    } else if (overlaps.length >= 2) {
      confidence = "medium";
    } else {
      confidence = "low";
    }

    return {
      bookId: tbrBook.bookId,
      bookTitle: tbrBook.title,
      predictedScore: Math.round(finalScore * 10) / 10,
      confidence,
      basedOn: overlaps.length,
      authorBoost: Math.round(authorBoost * 100) / 100,
    };
  });

  // ── 7. Currently reading ───────────────────────────────────────────
  const currentlyReading = readingBooks.map((b) => ({
    id: b.userBookId,
    bookId: b.bookId,
    title: b.title,
    author: b.author,
    coverUrl: b.coverUrl,
    pageCount: b.pageCount,
  }));

  return {
    totalBooks,
    totalPages,
    booksWithPages,
    estimatedDays,
    estimatedWeeks,
    estimatedMonths,
    readingSpeed,
    themeGroups,
    tropeGroups,
    predictedEnjoyment,
    currentlyReading,
    booksRead: readBooks.length,
  };
});

// ── Server Function: getTBRSummary ────────────────────────────────────

export const getTBRSummary = createServerFn().handler(async (): Promise<TBRSummaryResult> => {
  const analysis = await analyzeTBR();

  // Get user's archetype
  const user = await requireAuth();
  let archetypeName: string | null = null;
  let archetypeEmoji: string | null = null;

  if (user.archetypeId) {
    const rows = await db
      .select({
        name: schema.archetypes.name,
        emoji: schema.archetypes.emoji,
      })
      .from(schema.archetypes)
      .where(eq(schema.archetypes.id, user.archetypeId))
      .limit(1);

    if (rows.length > 0) {
      archetypeName = rows[0].name;
      archetypeEmoji = rows[0].emoji;
    }
  }

  return {
    totalBooks: analysis.totalBooks,
    estimatedDays: analysis.estimatedDays,
    topTheme: analysis.themeGroups.length > 0 ? analysis.themeGroups[0].name : null,
    archetypeName,
    archetypeEmoji,
  };
});
