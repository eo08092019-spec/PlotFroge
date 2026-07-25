import {
  pgTable,
  uuid,
  text,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { books } from "./books";

export const tbrShares = pgTable("tbr_shares", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  sharedWithId: uuid("shared_with_id").references(() => users.id),
  title: text("title"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const tbrShareBooks = pgTable(
  "tbr_share_books",
  {
    shareId: uuid("share_id")
      .notNull()
      .references(() => tbrShares.id),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id),
  },
  (table) => [primaryKey({ columns: [table.shareId, table.bookId] })],
);
