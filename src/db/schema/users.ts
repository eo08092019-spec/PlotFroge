import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";
import { archetypes } from "./archetypes";

export const readingSpeedEnum = pgEnum("reading_speed", [
  "slow",
  "average",
  "fast",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  username: text("username").notNull().unique(),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  readingSpeed: readingSpeedEnum("reading_speed").default("average"),
  booksPerYear: integer("books_per_year"),
  archetypeId: uuid("archetype_id").references(() => archetypes.id),
  archetypeLockedAt: timestamp("archetype_locked_at"),
  isPremium: boolean("is_premium").notNull().default(false),
  premiumUntil: timestamp("premium_until"),
  isAdmin: boolean("is_admin").notNull().default(false),
  goodreadsConnected: boolean("goodreads_connected").notNull().default(false),
  goodreadsUserId: text("goodreads_user_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
