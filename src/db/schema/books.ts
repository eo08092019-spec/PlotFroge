import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  timestamp,
} from "drizzle-orm/pg-core";

export const books = pgTable("books", {
  id: uuid("id").primaryKey().defaultRandom(),
  goodreadsId: text("goodreads_id"),
  googleBooksId: text("google_books_id"),
  title: text("title").notNull(),
  author: text("author").notNull(),
  coverUrl: text("cover_url"),
  pageCount: integer("page_count"),
  publishedYear: integer("published_year"),
  description: text("description"),
  genres: text("genres").array(),
  tropes: text("tropes").array(),
  averageRating: real("average_rating"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
