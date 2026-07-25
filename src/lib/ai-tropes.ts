import { createServerFn } from "@tanstack/react-start";
import { eq, and, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";

// ── Gemini API helper ────────────────────────────────────────────────────

async function callGemini(prompt: string, maxTokens = 200): Promise<string | null> {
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

// ── Server Functions ─────────────────────────────────────────────────────

/**
 * Detect literary tropes from a book's description using Gemini.
 * Returns an array of trope names, or [] on failure.
 */
export const detectTropes = createServerFn()
  .validator(
    (data: { bookTitle: string; bookAuthor: string; description: string }) => {
      if (!data.bookTitle || !data.bookAuthor || !data.description) {
        throw new Error("bookTitle, bookAuthor, and description are required.");
      }
      return data;
    },
  )
  .handler(async ({ data }): Promise<string[]> => {
    await requireAuth();

    const prompt = `You are a literary analyst. Given a book's title, author, and description, identify 3-5 key literary tropes present in this book. Return ONLY a JSON array of trope names. Examples: 'enemies-to-lovers', 'found family', 'chosen one', 'slow-burn romance', 'morally grey protagonist', 'unreliable narrator', 'reluctant hero', 'forbidden magic', 'political intrigue', 'quest narrative'

Title: ${data.bookTitle}
Author: ${data.bookAuthor}
Description: ${data.description}`;

    const raw = await callGemini(prompt, 200);
    if (!raw) return [];

    try {
      // Try to extract JSON array from the response
      const trimmed = raw.trim();
      // Remove markdown code fences if present
      const cleaned = trimmed
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        return parsed.filter((t): t is string => typeof t === "string" && t.length > 0);
      }
      return [];
    } catch {
      // Fallback: try to extract strings line by line
      const lines = raw
        .split(/[\n,]+/)
        .map((l) => l.replace(/^[\d\s.\-•"'\[]+|["'\]]+$/g, "").trim())
        .filter((l) => l.length > 2 && l.length < 80);
      return lines.slice(0, 5);
    }
  });

/**
 * Enrich a single book with AI-detected tropes.
 * If the book has a description and no tropes yet, calls detectTropes() and saves.
 */
export const enrichBookTropes = createServerFn()
  .validator((data: { bookId: string }) => {
    if (!data.bookId) throw new Error("bookId is required.");
    return data;
  })
  .handler(async ({ data }): Promise<{ tropes: string[]; newlyDetected: boolean }> => {
    await requireAuth();

    const rows = await db
      .select()
      .from(schema.books)
      .where(eq(schema.books.id, data.bookId))
      .limit(1);

    if (rows.length === 0) {
      throw new Error("Book not found");
    }

    const book = rows[0];

    // Return existing tropes if already set
    if (book.tropes && book.tropes.length > 0) {
      return { tropes: book.tropes, newlyDetected: false };
    }

    // Need a description to detect tropes
    if (!book.description) {
      return { tropes: [], newlyDetected: false };
    }

    const tropes = await detectTropes({
      bookTitle: book.title,
      bookAuthor: book.author,
      description: book.description,
    });

    if (tropes.length > 0) {
      await db
        .update(schema.books)
        .set({ tropes })
        .where(eq(schema.books.id, data.bookId));
    }

    return { tropes, newlyDetected: tropes.length > 0 };
  });

/**
 * Batch-enrich all books in the user's library that have descriptions but no tropes.
 * Processes with 500ms delay between books to respect Gemini rate limits.
 */
export const batchEnrichTropes = createServerFn().handler(
  async (): Promise<{ enriched: number; total: number; message: string }> => {
    const user = await requireAuth();

    // Get all book IDs in the user's library
    const userBookRows = await db
      .select({ bookId: schema.userBooks.bookId })
      .from(schema.userBooks)
      .where(eq(schema.userBooks.userId, user.id));

    const userBookIds = [...new Set(userBookRows.map((r) => r.bookId))];

    if (userBookIds.length === 0) {
      return { enriched: 0, total: 0, message: "No books in library to enrich." };
    }

    // Find books that have descriptions but no tropes, and are in the user's library
    const booksNeedingTropes = await db
      .select()
      .from(schema.books)
      .where(
        and(
          isNull(schema.books.tropes),
          ne(schema.books.description, null as unknown as string),
        ),
      );

    // Filter to only books the user has
    const userBookIdSet = new Set(userBookIds);
    const toEnrich = booksNeedingTropes.filter((b) => userBookIdSet.has(b.id));

    const total = toEnrich.length;
    let enriched = 0;

    for (const book of toEnrich) {
      try {
        const tropes = await detectTropes({
          bookTitle: book.title,
          bookAuthor: book.author,
          description: book.description!,
        });

        if (tropes.length > 0) {
          await db
            .update(schema.books)
            .set({ tropes })
            .where(eq(schema.books.id, book.id));
          enriched++;
        }

        // 500ms delay between books to respect Gemini rate limits
        await new Promise((r) => setTimeout(r, 500));
      } catch {
        // Continue to next book on error
      }
    }

    return {
      enriched,
      total,
      message:
        total === 0
          ? "All your books with descriptions already have tropes!"
          : `Enriched ${enriched} of ${total} books with AI-detected tropes.`,
    };
  },
);

/**
 * Auto-detect tropes for a newly added book. Called after adding a book via search.
 */
export const autoDetectTropesForBook = createServerFn()
  .validator(
    (data: {
      title: string;
      author: string;
      description?: string | null;
    }) => {
      if (!data.title || !data.author) {
        throw new Error("title and author are required.");
      }
      return data;
    },
  )
  .handler(async ({ data }): Promise<string[]> => {
    await requireAuth();

    if (!data.description) return [];

    const tropes = await detectTropes({
      bookTitle: data.title,
      bookAuthor: data.author,
      description: data.description,
    });

    if (tropes.length > 0) {
      // Find the book and update it
      await db
        .update(schema.books)
        .set({ tropes })
        .where(
          and(
            eq(schema.books.title, data.title),
            eq(schema.books.author, data.author),
          ),
        );
    }

    return tropes;
  });
