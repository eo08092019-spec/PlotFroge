import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { users } from "./users";

export const upgrades = pgTable("upgrades", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  product: text("product", { enum: ["monthly", "yearly"] }).notNull(),
  status: text("status", { enum: ["pending", "activated", "failed"] })
    .notNull()
    .default("pending"),
  userId: uuid("user_id").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
