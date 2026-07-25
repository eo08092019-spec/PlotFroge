import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { db, schema } from "~/db";

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const subscribe = createServerFn()
  .validator((data: { email: string; source: string }) => {
    const email = data.email?.trim().toLowerCase() ?? "";
    const source = data.source ?? "landing_page";

    if (!email || !validateEmail(email)) {
      throw new Error("Please provide a valid email address.");
    }

    const validSources = ["landing_page", "quiz", "tbr_calculator"];
    if (!validSources.includes(source)) {
      throw new Error("Invalid source.");
    }

    return { email, source };
  })
  .handler(async ({ data }) => {
    // Check for existing subscriber
    const existing = await db
      .select({ id: schema.subscribers.id })
      .from(schema.subscribers)
      .where(eq(schema.subscribers.email, data.email))
      .limit(1);

    if (existing.length > 0) {
      return { success: false, message: "You're already subscribed!" };
    }

    await db.insert(schema.subscribers).values({
      email: data.email,
      source: data.source,
    });

    return { success: true, message: "You're on the list! We'll let you know when your reading roadmap is ready." };
  });
