import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const archetypes = pgTable("archetypes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull(),
  description: text("description").notNull(),
  color: text("color").notNull(), // hex — sage, rose, brown
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
