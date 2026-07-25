import { createServerFn } from "@tanstack/react-start";
import { eq, and } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";
import { isPremium } from "./premium";
import { getCurrentUser } from "./auth-fns";

// ── Types ──────────────────────────────────────────────────────────────

export interface AIRecommendation {
  title: string;
  author: string;
  reason: string;
  tropes: string[];
}

// ── Gemini API helper ──────────────────────────────────────────────────

async function callGemini(prompt: string, maxTokens = 800): Promise<string | null> {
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

interface UserProfile {
  topBooks: { title: string; author: string; rating: number; genres: string[] }[];
  archetypeName: string | null;
  favoriteGenres: string[];
  preferredTropes: string[];
  totalRead: number;
  avgRating: number;
}

async function buildUserProfile(): Promise<UserProfile> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not authenticated");

  // Fetch top-rated books (read shelf with rating)
  const readRows = await db
    .select({
      title: schema.books.title,
      author: schema.books.author,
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

  const rated = readRows
    .filter((r) => r.userRating != null && r.userRating > 0)
    .sort((a, b) => (b.userRating ?? 0) - (a.userRating ?? 0));

  const topBooks = rated.slice(0, 5).map((r) => ({
    title: r.title,
    author: r.author,
    rating: r.userRating!,
    genres: r.genres ?? [],
  }));

  // Aggregate favorite genres
  const genreCounts = new Map<string, number>();
  for (const r of rated) {
    for (const g of r.genres ?? []) {
      if (g) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
  }
  const favoriteGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([g]) => g);

  // Aggregate preferred tropes
  const tropeCounts = new Map<string, number>();
  for (const r of rated) {
    for (const t of r.tropes ?? []) {
      if (t) tropeCounts.set(t, (tropeCounts.get(t) ?? 0) + 1);
    }
  }
  const preferredTropes = [...tropeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => t);

  // Get archetype name
  let archetypeName: string | null = null;
  if (user.archetypeId) {
    const archetypeRows = await db
      .select({ name: schema.archetypes.name })
      .from(schema.archetypes)
      .where(eq(schema.archetypes.id, user.archetypeId))
      .limit(1);
    archetypeName = archetypeRows[0]?.name ?? null;
  }

  const avgRating =
    rated.length > 0
      ? rated.reduce((s, r) => s + r.userRating!, 0) / rated.length
      : 0;

  return {
    topBooks,
    archetypeName,
    favoriteGenres,
    preferredTropes,
    totalRead: rated.length,
    avgRating: Math.round(avgRating * 10) / 10,
  };
}

// ── Server Functions ───────────────────────────────────────────────────

/**
 * Get AI-powered book recommendations based on user's reading history.
 * Premium users get 5, free users get 1.
 */
export const getAIRecommendations = createServerFn().handler(
  async (): Promise<AIRecommendation[]> => {
    const user = await requireAuth();
    const premium = await isPremium();
    const maxBooks = premium ? 5 : 1;

    const profile = await buildUserProfile();

    if (profile.totalRead < 3) {
      return [];
    }

    const topBooksStr = profile.topBooks
      .map(
        (b) =>
          `"${b.title}" by ${b.author} (rated ${b.rating}/5, genres: ${b.genres.join(", ") || "unknown"})`,
      )
      .join("\n");

    const prompt = `You are a book recommendation engine. Based on this reader's profile, recommend ${maxBooks} books they would love but probably haven't read yet. For each book, provide: title, author, a 1-sentence reason why they'd love it, and 2 matching tropes.

Reader Profile:
- Archetype: ${profile.archetypeName ?? "Unknown (still emerging)"}
- Favorite Genres: ${profile.favoriteGenres.join(", ") || "Various"}
- Preferred Tropes: ${profile.preferredTropes.join(", ") || "Various"}
- Average Rating Given: ${profile.avgRating}/5
- Total Books Read: ${profile.totalRead}
- Top Rated Books:
${topBooksStr || "None yet"}

Return ONLY a valid JSON array with objects like:
[{"title": "Book Title", "author": "Author Name", "reason": "One compelling sentence.", "tropes": ["trope1", "trope2"]}]`;

    const raw = await callGemini(prompt, 800);
    if (!raw) return [];

    try {
      const trimmed = raw.trim();
      const cleaned = trimmed
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (r): r is AIRecommendation =>
              typeof r.title === "string" &&
              typeof r.author === "string" &&
              typeof r.reason === "string",
          )
          .slice(0, maxBooks);
      }
      return [];
    } catch {
      return [];
    }
  },
);

/**
 * Generate a 1-sentence reason why someone who loved one book would enjoy another.
 */
export const generateRecommendationReason = createServerFn()
  .validator(
    (data: { readBook: string; recommendedBook: string }) => {
      if (!data.readBook || !data.recommendedBook) {
        throw new Error("Both readBook and recommendedBook are required.");
      }
      return data;
    },
  )
  .handler(async ({ data }): Promise<string> => {
    await requireAuth();

    const prompt = `Explain in 1 sentence why someone who loved "${data.readBook}" would also enjoy "${data.recommendedBook}". Focus on shared themes, tropes, or reading experience. Keep it under 150 characters.`;

    const raw = await callGemini(prompt, 150);
    return raw?.trim() ?? `If you loved "${data.readBook}", you'll likely enjoy "${data.recommendedBook}".`;
  });
