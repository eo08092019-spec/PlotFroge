import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const subscribers = pgTable("subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  source: text("source").notNull(), // "landing_page", "quiz", "tbr_calculator"
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
