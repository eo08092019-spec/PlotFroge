import { pgTable, uuid, date, integer, primaryKey } from "drizzle-orm/pg-core";
import { users } from "./users";

export const searchUsage = pgTable(
  "search_usage",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    date: date("date").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.userId, table.date] })],
);
