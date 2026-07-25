import { createServerFn } from "@tanstack/react-start";
import { redirect } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { db, schema } from "~/db";
import { getCurrentUser } from "./auth-fns";

// ── Types ──────────────────────────────────────────────────────────────

export interface PremiumStatus {
  isPremium: boolean;
  premiumUntil: string | null;
  features: string[];
}

const FREE_FEATURES = [
  "TBR Analysis",
  "Archetype Assignment",
  "Goodreads Import",
  "Library Search (5/day)",
  "Follow Readers (10 max)",
  "1 Theme",
  "Classic Shelf Styling",
  "Basic Archetype Insights",
];

const PREMIUM_FEATURES = [
  "TBR Analysis",
  "Archetype Assignment",
  "Goodreads Import",
  "Unlimited Library Search",
  "Unlimited Follows",
  "4 Theme Presets",
  "3 Shelf Styling Options",
  "Deep Archetype Insights + Chats",
  "✨ Premium Badge",
];

// ── Server Functions ───────────────────────────────────────────────────

/** Check if the current user has an active premium subscription. */
export const isPremium = createServerFn().handler(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  if (!user.isPremium) return false;

  // If premium has no expiry, they're premium forever
  if (!user.premiumUntil) return true;

  // Check expiry
  const until = new Date(user.premiumUntil);
  return until > new Date();
});

/** Require premium access. Redirects to /settings?upgrade=true if not premium. */
export async function requirePremium() {
  const premium = await isPremium();
  if (!premium) {
    throw redirect({ to: "/settings", search: { upgrade: "true" } });
  }
}

/** Get the full premium status for display. */
export const getPremiumStatus = createServerFn().handler(async (): Promise<PremiumStatus> => {
  const user = await getCurrentUser();
  const premium = await isPremium();

  return {
    isPremium: premium,
    premiumUntil: user?.premiumUntil ?? null,
    features: premium ? PREMIUM_FEATURES : FREE_FEATURES,
  };
});

// ── Search counter ─────────────────────────────────────────────────────

const FREE_SEARCH_LIMIT = 5;

/** Check how many searches the user has made today and whether they're at the limit. */
export const getSearchCount = createServerFn().handler(async (): Promise<{
  count: number;
  limit: number;
  canSearch: boolean;
}> => {
  const user = await getCurrentUser();
  if (!user) return { count: 0, limit: FREE_SEARCH_LIMIT, canSearch: false };

  const premium = await isPremium();
  if (premium) return { count: 0, limit: Infinity, canSearch: true };

  // Count searches for today
  const today = new Date().toISOString().split("T")[0];
  const rows = await db
    .select({ count: schema.searchUsage.count })
    .from(schema.searchUsage)
    .where(eq(schema.searchUsage.userId, user.id))
    .limit(1);

  // Find today's row
  const todayRow = rows.find(() => true); // There should be at most one row due to PK
  const count = todayRow?.count ?? 0;

  return { count, limit: FREE_SEARCH_LIMIT, canSearch: count < FREE_SEARCH_LIMIT };
});

/** Increment the search counter for the current user. Called from searchBooks. */
export const incrementSearchCount = createServerFn().handler(async (): Promise<void> => {
  const user = await getCurrentUser();
  if (!user) return;

  const premium = await isPremium();
  if (premium) return; // No need to track premium users

  const today = new Date().toISOString().split("T")[0];

  await db
    .insert(schema.searchUsage)
    .values({ userId: user.id, date: today, count: 1 })
    .onConflictDoUpdate({
      target: [schema.searchUsage.userId, schema.searchUsage.date],
      set: { count: schema.searchUsage.count + 1 },
    });
});

// ── Follow limit ───────────────────────────────────────────────────────

const FREE_FOLLOW_LIMIT = 10;

/** Check follow count and limit for the current user. */
export const getFollowStatus = createServerFn().handler(async (): Promise<{
  count: number;
  limit: number;
  canFollow: boolean;
}> => {
  const user = await getCurrentUser();
  if (!user) return { count: 0, limit: FREE_FOLLOW_LIMIT, canFollow: false };

  const premium = await isPremium();
  if (premium) return { count: 0, limit: Infinity, canFollow: true };

  const rows = await db
    .select({ followingId: schema.follows.followingId })
    .from(schema.follows)
    .where(eq(schema.follows.followerId, user.id));

  const count = rows.length;
  return { count, limit: FREE_FOLLOW_LIMIT, canFollow: count < FREE_FOLLOW_LIMIT };
});
