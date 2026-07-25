import { createServerFn } from "@tanstack/react-start";
import { eq, and, desc } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";

// ── Types ──────────────────────────────────────────────────────────────

export type Shelf = "tbr" | "reading" | "read" | "dnf" | "wishlist";

const VALID_SHELVES: Shelf[] = ["tbr", "reading", "read", "dnf", "wishlist"];

export interface BookData {
  title: string;
  author: string;
  coverUrl?: string | null;
  pageCount?: number | null;
  publishedYear?: number | null;
  description?: string | null;
}

export interface UserBookWithDetails {
  id: string;
  bookId: string;
  title: string;
  author: string;
  coverUrl: string | null;
  pageCount: number | null;
  publishedYear: number | null;
  description: string | null;
  shelf: Shelf;
  userRating: number | null;
  userReview: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

// ── CSV Parser ─────────────────────────────────────────────────────────

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote inside quotes
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// ── Helpers ────────────────────────────────────────────────────────────

async function findOrCreateBook(data: BookData): Promise<string> {
  const existing = await db
    .select({ id: schema.books.id })
    .from(schema.books)
    .where(
      and(
        eq(schema.books.title, data.title),
        eq(schema.books.author, data.author),
      ),
    )
    .limit(1);

  if (existing.length > 0) return existing[0].id;

  const inserted = await db
    .insert(schema.books)
    .values({
      title: data.title,
      author: data.author,
      coverUrl: data.coverUrl ?? null,
      pageCount: data.pageCount ?? null,
      publishedYear: data.publishedYear ?? null,
      description: data.description ?? null,
    })
    .returning({ id: schema.books.id });

  return inserted[0].id;
}

// ── Server Functions ───────────────────────────────────────────────────

/** Add a book to a shelf (or update the shelf if it already exists). */
export const addBookToShelf = createServerFn()
  .validator((data: { bookData: BookData; shelf: Shelf }) => {
    if (!data.bookData?.title || !data.bookData?.author) {
      throw new Error("Title and author are required.");
    }
    if (!VALID_SHELVES.includes(data.shelf)) {
      throw new Error(
        `Invalid shelf "${data.shelf}". Must be one of: ${VALID_SHELVES.join(", ")}`,
      );
    }
    return data;
  })
  .handler(async ({ data }) => {
    const user = await requireAuth();
    const bookId = await findOrCreateBook(data.bookData);

    // Check if user already has this book on a shelf
    const existing = await db
      .select({ id: schema.userBooks.id })
      .from(schema.userBooks)
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.bookId, bookId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(schema.userBooks)
        .set({ shelf: data.shelf })
        .where(eq(schema.userBooks.id, existing[0].id));
    } else {
      await db.insert(schema.userBooks).values({
        userId: user.id,
        bookId,
        shelf: data.shelf,
      });
    }

    return { success: true, bookId };
  });

/** Move a book to a different shelf. */
export const moveBook = createServerFn()
  .validator((data: { bookId: string; newShelf: Shelf }) => {
    if (!VALID_SHELVES.includes(data.newShelf)) {
      throw new Error(`Invalid shelf "${data.newShelf}".`);
    }
    if (!data.bookId) throw new Error("bookId is required.");
    return data;
  })
  .handler(async ({ data }) => {
    const user = await requireAuth();

    const result = await db
      .update(schema.userBooks)
      .set({ shelf: data.newShelf })
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.bookId, data.bookId),
        ),
      );

    return { success: true };
  });

/** Remove a book from the user's shelves. */
export const removeBook = createServerFn()
  .validator((data: { bookId: string }) => {
    if (!data.bookId) throw new Error("bookId is required.");
    return data;
  })
  .handler(async ({ data }) => {
    const user = await requireAuth();

    await db
      .delete(schema.userBooks)
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.bookId, data.bookId),
        ),
      );

    return { success: true };
  });

/** Get all user books, optionally filtered by shelf. */
export const getUserBooks = createServerFn()
  .validator((data: { shelf?: Shelf }) => data)
  .handler(async ({ data }): Promise<UserBookWithDetails[]> => {
    const user = await requireAuth();

    const conditions = [eq(schema.userBooks.userId, user.id)];
    if (data.shelf) {
      conditions.push(eq(schema.userBooks.shelf, data.shelf));
    }

    const rows = await db
      .select({
        id: schema.userBooks.id,
        bookId: schema.books.id,
        title: schema.books.title,
        author: schema.books.author,
        coverUrl: schema.books.coverUrl,
        pageCount: schema.books.pageCount,
        publishedYear: schema.books.publishedYear,
        description: schema.books.description,
        shelf: schema.userBooks.shelf,
        userRating: schema.userBooks.userRating,
        userReview: schema.userBooks.userReview,
        startedAt: schema.userBooks.startedAt,
        finishedAt: schema.userBooks.finishedAt,
        createdAt: schema.userBooks.createdAt,
      })
      .from(schema.userBooks)
      .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
      .where(and(...conditions))
      .orderBy(desc(schema.userBooks.createdAt));

    return rows.map((r) => ({
      ...r,
      shelf: r.shelf as Shelf,
      createdAt: String(r.createdAt),
      startedAt: r.startedAt ? String(r.startedAt) : null,
      finishedAt: r.finishedAt ? String(r.finishedAt) : null,
    }));
  });

/** Import a Goodreads CSV export. */
export const importGoodreadsCSV = createServerFn()
  .validator((data: { csvText: string }) => {
    if (!data.csvText?.trim()) {
      throw new Error("CSV text is required.");
    }
    return data;
  })
  .handler(
    async ({ data }): Promise<{ imported: number; skipped: number; errors: string[] }> => {
      const user = await requireAuth();

      const lines = data.csvText.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        return { imported: 0, skipped: 0, errors: ["CSV has no data rows."] };
      }

      // Parse header
      const headers = parseCSVLine(lines[0]);
      const colIdx = (name: string) =>
        headers.findIndex((h) => h.toLowerCase().trim() === name);

      const titleIdx = colIdx("title");
      const authorIdx = colIdx("author");
      const myRatingIdx = colIdx("my rating");
      const dateReadIdx = colIdx("date read");
      const bookshelvesIdx = colIdx("bookshelves");
      const myReviewIdx = colIdx("my review");
      const yearPubIdx = colIdx("year published");

      if (titleIdx === -1 || authorIdx === -1) {
        return {
          imported: 0,
          skipped: 0,
          errors: ["CSV is missing Title or Author columns."],
        };
      }

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        try {
          const row = parseCSVLine(lines[i]);
          const title = row[titleIdx]?.trim();
          const author = row[authorIdx]?.trim();

          if (!title || !author) {
            skipped++;
            continue;
          }

          // Map Goodreads shelf -> our shelf
          const bookshelves = (row[bookshelvesIdx] ?? "").toLowerCase();
          let shelf: Shelf = "tbr";
          if (bookshelves.includes("currently-reading")) shelf = "reading";
          else if (bookshelves.includes("read")) shelf = "read";
          else if (bookshelves.includes("to-read")) shelf = "tbr";

          // Parse rating
          const myRating = parseFloat(row[myRatingIdx]);
          const userRating = isNaN(myRating) || myRating <= 0 ? null : myRating;

          // Parse date read -> finishedAt
          let finishedAt: Date | null = null;
          const dateReadRaw = row[dateReadIdx]?.trim();
          if (dateReadRaw) {
            const d = new Date(dateReadRaw);
            if (!isNaN(d.getTime())) finishedAt = d;
          }

          // Parse year
          const pubYear = yearPubIdx >= 0 ? parseInt(row[yearPubIdx]) || null : null;

          const bookId = await findOrCreateBook({
            title,
            author,
            pageCount: null,
            publishedYear: pubYear,
            coverUrl: null,
            description: null,
          });

          const review = row[myReviewIdx]?.trim() || null;

          // Upsert user_book
          const existing = await db
            .select({ id: schema.userBooks.id })
            .from(schema.userBooks)
            .where(
              and(
                eq(schema.userBooks.userId, user.id),
                eq(schema.userBooks.bookId, bookId),
              ),
            )
            .limit(1);

          if (existing.length > 0) {
            const updateData: Record<string, unknown> = { shelf };
            if (userRating !== null) updateData.userRating = userRating;
            if (review) updateData.userReview = review;
            if (finishedAt) updateData.finishedAt = finishedAt;

            await db
              .update(schema.userBooks)
              .set(updateData)
              .where(eq(schema.userBooks.id, existing[0].id));
          } else {
            await db.insert(schema.userBooks).values({
              userId: user.id,
              bookId,
              shelf,
              userRating,
              userReview: review,
              finishedAt,
            });
          }

          imported++;
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : String(e);
          errors.push(`Row ${i + 1}: ${msg}`);
          skipped++;
        }
      }

      return { imported, skipped, errors };
    },
  );

/** Get reading speed pages per day for a given speed setting. */
export function getPagesPerDay(speed: "slow" | "average" | "fast" | null | undefined): number {
  switch (speed) {
    case "slow":
      return 20;
    case "fast":
      return 50;
    default:
      return 30;
  }
}
