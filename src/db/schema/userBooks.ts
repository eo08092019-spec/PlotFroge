import {
  pgTable,
  uuid,
  text,
  real,
  timestamp,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { books } from "./books";

export const shelfEnum = pgEnum("shelf", [
  "tbr",
  "reading",
  "read",
  "dnf",
  "wishlist",
]);

export const userBooks = pgTable("user_books", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  bookId: uuid("book_id")
    .notNull()
    .references(() => books.id),
  shelf: shelfEnum("shelf").notNull().default("tbr"),
  userRating: real("user_rating"),
  userReview: text("user_review"),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  readingTimeDays: integer("reading_time_days"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
