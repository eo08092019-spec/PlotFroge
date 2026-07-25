import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { eq, gt, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, schema } from "~/db";
import { generateSessionToken, SESSION_COOKIE, SESSION_MAX_AGE } from "./auth";

// ── Types ──────────────────────────────────────────────────────────────

export interface SafeUser {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  readingSpeed: "slow" | "average" | "fast" | null;
  booksPerYear: number | null;
  archetypeId: string | null;
  isPremium: boolean;
  premiumUntil: string | null;
  isAdmin: boolean;
  createdAt: string;
}

// ── Helpers ────────────────────────────────────────────────────────────

function toSafeUser(row: typeof schema.users.$inferSelect): SafeUser {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    readingSpeed: row.readingSpeed,
    booksPerYear: row.booksPerYear,
    archetypeId: row.archetypeId,
    isPremium: row.isPremium,
    premiumUntil: row.premiumUntil ? String(row.premiumUntil) : null,
    isAdmin: row.isAdmin ?? false,
    createdAt: String(row.createdAt),
  };
}

async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000);

  await db.insert(schema.sessions).values({
    userId,
    token,
    expiresAt,
  });

  setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  return token;
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ── Server Functions ───────────────────────────────────────────────────

export const signUp = createServerFn()
  .validator(
    (data: {
      email: string;
      password: string;
      username: string;
      readingSpeed?: string;
      booksPerYear?: number;
      archetypeName?: string;
    }) => {
      const email = data.email?.trim().toLowerCase() ?? "";
      const password = data.password ?? "";
      const username = data.username?.trim() ?? "";

      if (!email || !validateEmail(email)) {
        throw new Error("Please provide a valid email address.");
      }
      if (password.length < 8) {
        throw new Error("Password must be at least 8 characters.");
      }
      if (!username || username.length < 2) {
        throw new Error("Username must be at least 2 characters.");
      }
      if (username.length > 30) {
        throw new Error("Username must be 30 characters or fewer.");
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
        throw new Error(
          "Username can only contain letters, numbers, hyphens, and underscores.",
        );
      }

      return {
        email,
        password,
        username,
        readingSpeed: data.readingSpeed ?? undefined,
        booksPerYear: data.booksPerYear ?? undefined,
        archetypeName: data.archetypeName ?? undefined,
      };
    },
  )
  .handler(async ({ data }) => {
    // Check for existing user by email
    const existingEmail = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, data.email))
      .limit(1);

    if (existingEmail.length > 0) {
      throw new Error("An account with this email already exists.");
    }

    // Check for existing user by username
    const existingUsername = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.username, data.username))
      .limit(1);

    if (existingUsername.length > 0) {
      throw new Error("This username is already taken.");
    }

    // Hash password
    const passwordHash = await bcrypt.hash(data.password, 10);

    // Normalize reading speed: "moderate" → "average"
    let readingSpeed: "slow" | "average" | "fast" | undefined;
    if (data.readingSpeed) {
      if (data.readingSpeed === "moderate") {
        readingSpeed = "average";
      } else if (
        data.readingSpeed === "slow" ||
        data.readingSpeed === "fast"
      ) {
        readingSpeed = data.readingSpeed;
      }
    }

    // Look up archetype by name if provided
    let archetypeId: string | undefined;
    if (data.archetypeName) {
      const archetypeRows = await db
        .select({ id: schema.archetypes.id })
        .from(schema.archetypes)
        .where(eq(schema.archetypes.name, data.archetypeName))
        .limit(1);

      if (archetypeRows.length > 0) {
        archetypeId = archetypeRows[0].id;
      }
    }

    // Insert user
    const inserted = await db
      .insert(schema.users)
      .values({
        email: data.email,
        passwordHash,
        username: data.username,
        displayName: data.username,
        readingSpeed: readingSpeed ?? "average",
        booksPerYear: data.booksPerYear ?? null,
        archetypeId: archetypeId ?? null,
        archetypeLockedAt: archetypeId ? new Date() : null,
      })
      .returning();

    const user = inserted[0];
    if (!user) throw new Error("Failed to create account.");

    // Create session
    await createSession(user.id);

    return toSafeUser(user);
  });

export const signIn = createServerFn()
  .validator(
    (data: { email: string; password: string }) => {
      const email = data.email?.trim().toLowerCase() ?? "";
      const password = data.password ?? "";

      if (!email || !validateEmail(email)) {
        throw new Error("Please provide a valid email address.");
      }
      if (!password) {
        throw new Error("Please enter your password.");
      }

      return { email, password };
    },
  )
  .handler(async ({ data }) => {
    // Find user by email
    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, data.email))
      .limit(1);

    if (rows.length === 0) {
      throw new Error("Invalid email or password.");
    }

    const user = rows[0];

    // Verify password
    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      throw new Error("Invalid email or password.");
    }

    // Create session
    await createSession(user.id);

    return toSafeUser(user);
  });

export const signOut = createServerFn().handler(async () => {
  const token = getCookie(SESSION_COOKIE);

  if (token) {
    // Delete session from DB
    await db
      .delete(schema.sessions)
      .where(eq(schema.sessions.token, token));
  }

  // Clear cookie
  deleteCookie(SESSION_COOKIE, {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });

  return { success: true };
});

export const getCurrentUser = createServerFn().handler(async (): Promise<SafeUser | null> => {
  const token = getCookie(SESSION_COOKIE);

  if (!token) return null;

  // Find valid (non-expired) session
  const now = new Date();
  const sessionRows = await db
    .select({
      userId: schema.sessions.userId,
      expiresAt: schema.sessions.expiresAt,
    })
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.token, token),
        gt(schema.sessions.expiresAt, now),
      ),
    )
    .limit(1);

  if (sessionRows.length === 0) {
    // Token found in cookie but not in DB (or expired) — clear the bad cookie
    deleteCookie(SESSION_COOKIE, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
    return null;
  }

  // Fetch user
  const userRows = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, sessionRows[0].userId))
    .limit(1);

  if (userRows.length === 0) return null;

  return toSafeUser(userRows[0]);
});
