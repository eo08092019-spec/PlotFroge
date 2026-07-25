import { createServerFn } from "@tanstack/react-start";
import { eq, and, isNull } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";

// ── Types ──────────────────────────────────────────────────────────────

export interface BookSearchResult {
  olid: string;
  googleBooksId: string | null;
  title: string;
  author: string;
  coverUrl: string | null;
  pageCount: number | null;
  publishedYear: number | null;
  description: string | null;
  genres: string[];
  averageRating: number | null;
  ratingsCount: number | null;
  source: "openlibrary" | "google" | "merged";
}

interface OLSearchDoc {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
  description?: string | { value: string };
  subject?: string[];
}

interface GBVolumeInfo {
  title?: string;
  authors?: string[];
  imageLinks?: { thumbnail?: string };
  pageCount?: number;
  publishedDate?: string;
  description?: string;
  categories?: string[];
  averageRating?: number;
  ratingsCount?: number;
  infoLink?: string;
}

interface GBItem {
  id: string;
  volumeInfo: GBVolumeInfo;
}

// ── Helpers ────────────────────────────────────────────────────────────

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function extractYear(dateStr: string): number | null {
  const match = dateStr.match(/^(\d{4})/);
  return match ? parseInt(match[1], 10) : null;
}

// ── Google Books API fetch ─────────────────────────────────────────────

async function fetchGoogleBooks(query: string): Promise<BookSearchResult[]> {
  try {
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=10`;
    const resp = await fetch(url, { headers: { Accept: "application/json" } });
    if (!resp.ok) return [];

    const json = await resp.json();
    const items: GBItem[] = json.items ?? [];

    return items.map((item) => ({
      olid: "",
      googleBooksId: item.id,
      title: item.volumeInfo.title ?? "Unknown Title",
      author: item.volumeInfo.authors?.join(", ") ?? "Unknown Author",
      coverUrl: item.volumeInfo.imageLinks?.thumbnail?.replace(/^http:/, "https:") ?? null,
      pageCount: item.volumeInfo.pageCount ?? null,
      publishedYear: item.volumeInfo.publishedDate
        ? extractYear(item.volumeInfo.publishedDate)
        : null,
      description: item.volumeInfo.description ?? null,
      genres: item.volumeInfo.categories ?? [],
      averageRating: item.volumeInfo.averageRating ?? null,
      ratingsCount: item.volumeInfo.ratingsCount ?? null,
      source: "google",
    }));
  } catch {
    return [];
  }
}

// ── OpenLibrary API fetch ──────────────────────────────────────────────

async function fetchOpenLibrary(query: string): Promise<BookSearchResult[]> {
  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=10`;
    const resp = await fetch(url, { headers: { Accept: "application/json" } });
    if (!resp.ok) return [];

    const json = await resp.json();
    const docs: OLSearchDoc[] = json.docs ?? [];

    return docs.map((doc) => ({
      olid: (doc.key ?? "").replace("/works/", ""),
      googleBooksId: null,
      title: doc.title ?? "Unknown Title",
      author: doc.author_name?.[0] ?? "Unknown Author",
      coverUrl: doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
        : null,
      pageCount: doc.number_of_pages_median ?? null,
      publishedYear: doc.first_publish_year ?? null,
      description:
        typeof doc.description === "string"
          ? doc.description
          : doc.description?.value ?? null,
      genres: doc.subject?.slice(0, 10) ?? [],
      averageRating: null,
      ratingsCount: null,
      source: "openlibrary",
    }));
  } catch {
    return [];
  }
}

// ── Merge logic ────────────────────────────────────────────────────────

function mergeResults(
  olResults: BookSearchResult[],
  gbResults: BookSearchResult[],
): BookSearchResult[] {
  const merged: BookSearchResult[] = [];
  const usedGB = new Set<number>();

  // Start with OpenLibrary results
  for (const ol of olResults) {
    const olNormTitle = normalize(ol.title);
    const olNormAuthor = normalize(ol.author);

    // Find matching Google Books result
    const gbIdx = gbResults.findIndex((gb) => {
      if (usedGB.has(gbIdx)) return false;
      const gbNormTitle = normalize(gb.title);
      const gbNormAuthor = normalize(gb.author);
      return (
        (olNormTitle.includes(gbNormTitle) || gbNormTitle.includes(olNormTitle)) &&
        (olNormAuthor.includes(gbNormAuthor) || gbNormAuthor.includes(olNormAuthor))
      );
    });

    if (gbIdx >= 0) {
      const gb = gbResults[gbIdx];
      usedGB.add(gbIdx);

      merged.push({
        olid: ol.olid,
        googleBooksId: gb.googleBooksId,
        title: gb.title || ol.title,
        author: gb.author !== "Unknown Author" ? gb.author : ol.author,
        coverUrl: gb.coverUrl || ol.coverUrl,
        pageCount: gb.pageCount ?? ol.pageCount,
        publishedYear: gb.publishedYear ?? ol.publishedYear,
        description: gb.description || ol.description,
        genres: ol.genres.length > 0 ? ol.genres : gb.genres,
        averageRating: gb.averageRating,
        ratingsCount: gb.ratingsCount,
        source: "merged",
      });
    } else {
      merged.push(ol);
    }
  }

  // Add remaining Google Books results
  for (let i = 0; i < gbResults.length; i++) {
    if (!usedGB.has(i)) {
      merged.push(gbResults[i]);
    }
  }

  return merged;
}

// ── Server Functions ───────────────────────────────────────────────────

/** Search books via both OpenLibrary and Google Books, merge and deduplicate. */
export const searchBooks = createServerFn()
  .validator((data: { query: string }) => {
    const q = data.query?.trim() ?? "";
    if (q.length < 2) {
      throw new Error("Search query must be at least 2 characters.");
    }
    return { query: q };
  })
  .handler(async ({ data }): Promise<BookSearchResult[]> => {
    const [olResults, gbResults] = await Promise.all([
      fetchOpenLibrary(data.query),
      fetchGoogleBooks(data.query),
    ]);

    return mergeResults(olResults, gbResults);
  });

/** Fetch full details for a specific book by Google Books ID. */
export const getBookDetails = createServerFn()
  .validator((data: { googleBooksId: string }) => {
    if (!data.googleBooksId?.trim()) {
      throw new Error("googleBooksId is required.");
    }
    return { googleBooksId: data.googleBooksId };
  })
  .handler(async ({ data }): Promise<BookSearchResult | null> => {
    try {
      const url = `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(data.googleBooksId)}`;
      const resp = await fetch(url, { headers: { Accept: "application/json" } });
      if (!resp.ok) return null;

      const item: GBItem = await resp.json();

      return {
        olid: "",
        googleBooksId: item.id,
        title: item.volumeInfo.title ?? "Unknown Title",
        author: item.volumeInfo.authors?.join(", ") ?? "Unknown Author",
        coverUrl: item.volumeInfo.imageLinks?.thumbnail?.replace(/^http:/, "https:") ?? null,
        pageCount: item.volumeInfo.pageCount ?? null,
        publishedYear: item.volumeInfo.publishedDate
          ? extractYear(item.volumeInfo.publishedDate)
          : null,
        description: item.volumeInfo.description ?? null,
        genres: item.volumeInfo.categories ?? [],
        averageRating: item.volumeInfo.averageRating ?? null,
        ratingsCount: item.volumeInfo.ratingsCount ?? null,
        source: "google",
      };
    } catch {
      return null;
    }
  });

/** Update a book's database record with its Google Books ID based on title+author match. */
export const saveGoogleBooksId = createServerFn()
  .validator((data: { title: string; author: string; googleBooksId: string }) => {
    if (!data.title || !data.author || !data.googleBooksId) {
      throw new Error("title, author, and googleBooksId are required.");
    }
    return data;
  })
  .handler(async ({ data }) => {
    await requireAuth();
    await db
      .update(schema.books)
      .set({ googleBooksId: data.googleBooksId })
      .where(
        and(
          eq(schema.books.title, data.title),
          eq(schema.books.author, data.author),
        ),
      );
    return { success: true };
  });

/** Enrich a single book in the DB by fetching Google Books data and filling NULL fields. */
export const enrichBook = createServerFn()
  .validator((data: { bookId: string }) => {
    if (!data.bookId) throw new Error("bookId is required.");
    return data;
  })
  .handler(async ({ data }) => {
    await requireAuth();

    // Get the book
    const rows = await db
      .select()
      .from(schema.books)
      .where(eq(schema.books.id, data.bookId))
      .limit(1);

    if (rows.length === 0) return { success: false, error: "Book not found" };

    const book = rows[0];

    // Search Google Books by title+author
    const gbResults = await fetchGoogleBooks(`${book.title} ${book.author}`);

    if (gbResults.length === 0) {
      return { success: false, error: "No Google Books match found" };
    }

    const gb = gbResults[0];

    // Build update object — only update NULL fields
    const updateData: Record<string, unknown> = {};

    if (!book.googleBooksId && gb.googleBooksId) {
      updateData.googleBooksId = gb.googleBooksId;
    }
    if (!book.coverUrl && gb.coverUrl) {
      updateData.coverUrl = gb.coverUrl;
    }
    if (!book.description && gb.description) {
      updateData.description = gb.description;
    }
    if (!book.pageCount && gb.pageCount) {
      updateData.pageCount = gb.pageCount;
    }
    if ((!book.genres || book.genres.length === 0) && gb.genres.length > 0) {
      updateData.genres = gb.genres;
    }
    if (!book.publishedYear && gb.publishedYear) {
      updateData.publishedYear = gb.publishedYear;
    }

    if (Object.keys(updateData).length === 0) {
      return { success: true, enriched: false, message: "No fields to enrich" };
    }

    await db
      .update(schema.books)
      .set(updateData)
      .where(eq(schema.books.id, data.bookId));

    return { success: true, enriched: true, fields: Object.keys(updateData) };
  });

/** Enrich all books in the user's library that are missing covers or descriptions. */
export const enrichLibrary = createServerFn().handler(async () => {
  const user = await requireAuth();

  // Get all books the user owns
  const userBookRows = await db
    .select({ bookId: schema.userBooks.bookId })
    .from(schema.userBooks)
    .where(eq(schema.userBooks.userId, user.id));

  const bookIds = [...new Set(userBookRows.map((r) => r.bookId))];

  if (bookIds.length === 0) {
    return { enriched: 0, total: 0, message: "No books in library" };
  }

  // Find books missing covers or descriptions
  const booksNeedingEnrichment = await db
    .select()
    .from(schema.books)
    .where(
      and(
        // Only books the user has
        // We'll filter in JS since IN with uuid array can be tricky
        eq(schema.books.id, bookIds[0]), // placeholder, filtered below
      ),
    );

  // Better approach: fetch all and filter
  const allBooks = await db
    .select()
    .from(schema.books)
    .where(
      // Get books that are in our bookIds AND missing data
      isNull(schema.books.coverUrl),
    );

  // Also get books missing description
  const missingDesc = await db
    .select()
    .from(schema.books)
    .where(isNull(schema.books.description));

  // Combine and deduplicate
  const booksToEnrichMap = new Map<string, typeof allBooks[0]>();
  for (const b of allBooks) {
    if (bookIds.includes(b.id)) booksToEnrichMap.set(b.id, b);
  }
  for (const b of missingDesc) {
    if (bookIds.includes(b.id)) booksToEnrichMap.set(b.id, b);
  }

  const booksToEnrich = [...booksToEnrichMap.values()];
  const total = booksToEnrich.length;

  let enriched = 0;
  for (const book of booksToEnrich) {
    try {
      const gbResults = await fetchGoogleBooks(`${book.title} ${book.author}`);
      if (gbResults.length === 0) continue;

      const gb = gbResults[0];
      const updateData: Record<string, unknown> = {};

      if (!book.googleBooksId && gb.googleBooksId) {
        updateData.googleBooksId = gb.googleBooksId;
      }
      if (!book.coverUrl && gb.coverUrl) {
        updateData.coverUrl = gb.coverUrl;
      }
      if (!book.description && gb.description) {
        updateData.description = gb.description;
      }
      if (!book.pageCount && gb.pageCount) {
        updateData.pageCount = gb.pageCount;
      }
      if ((!book.genres || book.genres.length === 0) && gb.genres.length > 0) {
        updateData.genres = gb.genres;
      }
      if (!book.publishedYear && gb.publishedYear) {
        updateData.publishedYear = gb.publishedYear;
      }

      if (Object.keys(updateData).length > 0) {
        await db
          .update(schema.books)
          .set(updateData)
          .where(eq(schema.books.id, book.id));
        enriched++;
      }

      // Small delay to avoid rate limiting
      await new Promise((r) => setTimeout(r, 200));
    } catch {
      // Continue to next book
    }
  }

  return { enriched, total, message: `Enriched ${enriched} of ${total} books` };
});
