import { createServerFn } from "@tanstack/react-start";
import { db, schema } from "~/db";
import { getCurrentUser } from "./auth-fns";
import { eq } from "drizzle-orm";

// ── Types ──────────────────────────────────────────────────────────────

export interface PendingUpgrade {
  id: string;
  email: string;
  product: "monthly" | "yearly";
  status: "pending" | "activated" | "failed";
  userId: string | null;
  createdAt: string;
}

// ── Server Functions ───────────────────────────────────────────────────

/**
 * User-facing: stores a pending upgrade request before redirecting to Stripe.
 * Called from the Settings page when a user clicks an upgrade button.
 */
export const requestUpgrade = createServerFn()
  .handler(async ({ data }: { data: { email: string; product: "monthly" | "yearly" } }) => {
    const user = await getCurrentUser();

    const [result] = await db
      .insert(schema.upgrades)
      .values({
        email: data.email,
        product: data.product,
        status: "pending",
        userId: user?.id ?? null,
      })
      .returning();

    return { id: result.id, status: result.status };
  });

/**
 * Admin: lists all pending upgrades.
 * In a full implementation, this would be gated behind admin authentication.
 */
export const getPendingUpgrades = createServerFn()
  .handler(async (): Promise<PendingUpgrade[]> => {
    const rows = await db
      .select()
      .from(schema.upgrades)
      .where(eq(schema.upgrades.status, "pending"))
      .orderBy(schema.upgrades.createdAt);

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      product: row.product as "monthly" | "yearly",
      status: row.status as "pending" | "activated" | "failed",
      userId: row.userId,
      createdAt: row.createdAt.toISOString(),
    }));
  });
