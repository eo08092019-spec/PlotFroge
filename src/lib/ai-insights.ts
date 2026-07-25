import { createServerFn } from "@tanstack/react-start";
import { eq, and, desc } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";
import { isPremium } from "./premium";
import { getCurrentUser } from "./auth-fns";

// ── Gemini API helper ──────────────────────────────────────────────────

async function callGemini(prompt: string, maxTokens = 300): Promise<string | null> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: maxTokens,
        },
      }),
    });

    if (!resp.ok) return null;

    const json = await resp.json();
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ?? null;
  } catch {
    return null;
  }
}

// ── Helpers ────────────────────────────────────────────────────────────

interface ReadingProfile {
  archetypeName: string | null;
  topGenres: string[];
  topTropes: string[];
  avgRating: number;
  totalRead: number;
  ratingVariance: number;
  readingSpeed: string;
  recentBooks: { title: string; author: string; rating: number | null; genres: string[] }[];
}

async function buildReadingProfile(): Promise<ReadingProfile> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not authenticated");

  // Fetch all rated read books
  const readRows = await db
    .select({
      title: schema.books.title,
      author: schema.books.author,
      genres: schema.books.genres,
      tropes: schema.books.tropes,
      userRating: schema.userBooks.userRating,
      finishedAt: schema.userBooks.finishedAt,
      createdAt: schema.userBooks.createdAt,
    })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
    .where(
      and(
        eq(schema.userBooks.userId, user.id),
        eq(schema.userBooks.shelf, "read"),
      ),
    )
    .orderBy(desc(schema.userBooks.finishedAt), desc(schema.userBooks.createdAt));

  const rated = readRows.filter((r) => r.userRating != null && r.userRating > 0);

  // Top genres
  const genreCounts = new Map<string, number>();
  for (const r of rated) {
    for (const g of r.genres ?? []) {
      if (g) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
  }
  const topGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([g]) => g);

  // Top tropes
  const tropeCounts = new Map<string, number>();
  for (const r of rated) {
    for (const t of r.tropes ?? []) {
      if (t) tropeCounts.set(t, (tropeCounts.get(t) ?? 0) + 1);
    }
  }
  const topTropes = [...tropeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t]) => t);

  // Average rating
  const ratings = rated.map((r) => r.userRating!);
  const avgRating =
    ratings.length > 0
      ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
      : 0;

  // Rating variance
  const mean = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const variance =
    ratings.length > 0
      ? Math.round(
          (ratings.reduce((s, r) => s + (r - mean) ** 2, 0) / ratings.length) * 100,
        ) / 100
      : 0;

  // Archetype name
  let archetypeName: string | null = null;
  if (user.archetypeId) {
    const archetypeRows = await db
      .select({ name: schema.archetypes.name })
      .from(schema.archetypes)
      .where(eq(schema.archetypes.id, user.archetypeId))
      .limit(1);
    archetypeName = archetypeRows[0]?.name ?? null;
  }

  // Recent books (last 5)
  const recentBooks = readRows.slice(0, 5).map((r) => ({
    title: r.title,
    author: r.author,
    rating: r.userRating,
    genres: r.genres ?? [],
  }));

  return {
    archetypeName,
    topGenres,
    topTropes,
    avgRating,
    totalRead: rated.length,
    ratingVariance: variance,
    readingSpeed: user.readingSpeed ?? "average",
    recentBooks,
  };
}

// ── Server Functions ───────────────────────────────────────────────────

/**
 * Generate a witty, AI-powered personality insight based on the user's reading profile.
 * Premium only.
 */
export const generatePersonalInsight = createServerFn().handler(
  async (): Promise<{ insight: string; isPremium: boolean }> => {
    const user = await requireAuth();
    const premium = await isPremium();

    if (!premium) {
      return { insight: "", isPremium: false };
    }

    const profile = await buildReadingProfile();

    if (profile.totalRead < 3) {
      return {
        insight: "Rate at least 3 books to unlock your AI-generated reading personality insight!",
        isPremium: true,
      };
    }

    const recentStr = profile.recentBooks
      .map((b) => `"${b.title}" by ${b.author} (${b.rating ?? "?"}/5, genres: ${b.genres.join(", ") || "various"})`)
      .join("; ");

    const prompt = `You are a witty literary critic who knows this reader intimately. Based on their reading profile, write 2-3 sentences describing their reading personality in a warm, slightly humorous tone that makes them feel seen. Mention their archetype specifically. Keep it under 150 characters per sentence. This is for a premium feature.

Reading Profile:
- Archetype: ${profile.archetypeName ?? "Unknown"}
- Top Genres: ${profile.topGenres.join(", ") || "Various"}
- Top Tropes: ${profile.topTropes.join(", ") || "Various"}
- Average Rating Given: ${profile.avgRating}/5
- Rating Variance (how much their ratings differ): ${profile.ratingVariance}
- Total Books Read and Rated: ${profile.totalRead}
- Reading Speed: ${profile.readingSpeed}
- Recent Reads: ${recentStr || "None yet"}`;

    const raw = await callGemini(prompt, 300);
    const insight =
      raw?.trim() ||
      `You're a ${profile.archetypeName ?? "voracious reader"} with a taste for ${profile.topGenres.slice(0, 2).join(" and ") || "great stories"}. Your reading life reflects your curiosity and your unique perspective on the world.`;

    return { insight, isPremium: true };
  },
);

/**
 * Generate a fun reading prediction based on recent reading patterns.
 * Premium only.
 */
export const generateReadingPrediction = createServerFn().handler(
  async (): Promise<{ prediction: string; isPremium: boolean }> => {
    const user = await requireAuth();
    const premium = await isPremium();

    if (!premium) {
      return { prediction: "", isPremium: false };
    }

    const profile = await buildReadingProfile();

    if (profile.totalRead < 3) {
      return {
        prediction: "Read and rate 3 more books to get a personalized reading prediction!",
        isPremium: true,
      };
    }

    const recentStr = profile.recentBooks
      .slice(0, 3)
      .map((b) => `"${b.title}" by ${b.author} (${b.rating ?? "?"}/5, genres: ${b.genres.join(", ") || "various"})`)
      .join("; ");

    const prompt = `Based on this reader's recent activity, predict what kind of book they'll gravitate toward next. Be specific about genre, mood, and length. One sentence, under 150 characters.

Recent Reads: ${recentStr}
Top Genres: ${profile.topGenres.join(", ") || "Various"}
Archetype: ${profile.archetypeName ?? "Unknown"}`;

    const raw = await callGemini(prompt, 200);
    const prediction =
      raw?.trim() ||
      "Your next great read is waiting — probably something with rich characters and an immersive world.";

    return { prediction, isPremium: true };
  },
);
