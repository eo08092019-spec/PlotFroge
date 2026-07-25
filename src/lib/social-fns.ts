import { createServerFn } from "@tanstack/react-start";
import { and, eq, sql, desc } from "drizzle-orm";
import { db, schema } from "~/db";
import { requireAuth } from "./auth-guard";
import { isPremium } from "./premium";

// ── Types ──────────────────────────────────────────────────────────────

export interface UserCardInfo {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  archetypeName: string | null;
  archetypeEmoji: string | null;
  archetypeColor: string | null;
  booksRead: number;
  tbrCount: number;
}

export interface TBRShareMeta {
  id: string;
  userId: string;
  sharedWithId: string | null;
  title: string | null;
  createdAt: string;
  sharedByUsername: string;
  sharedByDisplayName: string | null;
  sharedByArchetypeEmoji: string | null;
  sharedByArchetypeColor: string | null;
  bookCount: number;
}

export interface TBRShareDetail {
  id: string;
  userId: string;
  sharedWithId: string | null;
  title: string | null;
  createdAt: string;
  user: {
    username: string;
    displayName: string | null;
    archetypeName: string | null;
    archetypeEmoji: string | null;
    archetypeColor: string | null;
    avatarUrl: string | null;
  };
  books: {
    bookId: string;
    title: string;
    author: string;
    coverUrl: string | null;
    pageCount: number | null;
  }[];
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Build UserCardInfo from a user DB row + optional join data */
async function buildUserCard(userRow: typeof schema.users.$inferSelect): Promise<UserCardInfo> {
  const [archetypeRow, counts] = await Promise.all([
    userRow.archetypeId
      ? db
          .select({
            name: schema.archetypes.name,
            emoji: schema.archetypes.emoji,
            color: schema.archetypes.color,
          })
          .from(schema.archetypes)
          .where(eq(schema.archetypes.id, userRow.archetypeId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select({ shelf: schema.userBooks.shelf })
      .from(schema.userBooks)
      .where(eq(schema.userBooks.userId, userRow.id)),
  ]);

  const booksRead = counts.filter((c) => c.shelf === "read").length;
  const tbrCount = counts.filter((c) => c.shelf === "tbr").length;

  return {
    id: userRow.id,
    username: userRow.username,
    displayName: userRow.displayName,
    avatarUrl: userRow.avatarUrl,
    archetypeName: archetypeRow.length > 0 ? archetypeRow[0].name : null,
    archetypeEmoji: archetypeRow.length > 0 ? archetypeRow[0].emoji : null,
    archetypeColor: archetypeRow.length > 0 ? archetypeRow[0].color : null,
    booksRead,
    tbrCount,
  };
}

// ── followUser ─────────────────────────────────────────────────────────

export const followUser = createServerFn()
  .validator((data: { targetUserId: string }) => {
    if (!data.targetUserId) throw new Error("targetUserId is required.");
    return data;
  })
  .handler(async ({ data }) => {
    const user = await requireAuth();

    if (user.id === data.targetUserId) {
      throw new Error("You can't follow yourself.");
    }

    // Check target exists
    const target = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.id, data.targetUserId))
      .limit(1);

    if (target.length === 0) {
      throw new Error("User not found.");
    }

    // Check not already following
    const existing = await db
      .select()
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, user.id),
          eq(schema.follows.followingId, data.targetUserId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      throw new Error("Already following this user.");
    }

    // Premium check: free users limited to 10 follows
    const premium = await isPremium();
    if (!premium) {
      const followCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(schema.follows)
        .where(eq(schema.follows.followerId, user.id));

      const count = Number(followCount[0]?.count ?? 0);
      if (count >= 10) {
        throw new Error(
          "Free accounts can follow up to 10 readers. Upgrade to Premium for unlimited follows.",
        );
      }
    }

    await db.insert(schema.follows).values({
      followerId: user.id,
      followingId: data.targetUserId,
    });

    return { success: true };
  });

// ── unfollowUser ───────────────────────────────────────────────────────

export const unfollowUser = createServerFn()
  .validator((data: { targetUserId: string }) => {
    if (!data.targetUserId) throw new Error("targetUserId is required.");
    return data;
  })
  .handler(async ({ data }) => {
    const user = await requireAuth();

    await db
      .delete(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, user.id),
          eq(schema.follows.followingId, data.targetUserId),
        ),
      );

    return { success: true };
  });

// ── isFollowing ────────────────────────────────────────────────────────

export const isFollowing = createServerFn()
  .validator((data: { targetUserId: string }) => {
    if (!data.targetUserId) throw new Error("targetUserId is required.");
    return data;
  })
  .handler(async ({ data }) => {
    const user = await requireAuth();

    const existing = await db
      .select()
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, user.id),
          eq(schema.follows.followingId, data.targetUserId),
        ),
      )
      .limit(1);

    return { following: existing.length > 0 };
  });

// ── getFollowers ───────────────────────────────────────────────────────

export const getFollowers = createServerFn()
  .validator((data: { userId?: string }) => data)
  .handler(async ({ data }) => {
    const user = await requireAuth();
    const targetUserId = data.userId || user.id;

    const rows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
        archetypeId: schema.users.archetypeId,
      })
      .from(schema.follows)
      .innerJoin(schema.users, eq(schema.follows.followerId, schema.users.id))
      .where(eq(schema.follows.followingId, targetUserId))
      .orderBy(desc(schema.follows.createdAt));

    const cards = await Promise.all(
      rows.map((r) =>
        buildUserCard(r as typeof schema.users.$inferSelect),
      ),
    );

    return cards;
  });

// ── getFollowing ───────────────────────────────────────────────────────

export const getFollowing = createServerFn()
  .validator((data: { userId?: string }) => data)
  .handler(async ({ data }) => {
    const user = await requireAuth();
    const targetUserId = data.userId || user.id;

    const rows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
        archetypeId: schema.users.archetypeId,
      })
      .from(schema.follows)
      .innerJoin(schema.users, eq(schema.follows.followingId, schema.users.id))
      .where(eq(schema.follows.followerId, targetUserId))
      .orderBy(desc(schema.follows.createdAt));

    const cards = await Promise.all(
      rows.map((r) =>
        buildUserCard(r as typeof schema.users.$inferSelect),
      ),
    );

    return cards;
  });

// ── shareTBR ───────────────────────────────────────────────────────────

export const shareTBR = createServerFn()
  .validator(
    (data: { sharedWithId?: string; title?: string }) => data,
  )
  .handler(async ({ data }) => {
    const user = await requireAuth();

    // If sharedWithId is provided, check they exist and are followed by the user
    if (data.sharedWithId) {
      const target = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.id, data.sharedWithId))
        .limit(1);

      if (target.length === 0) {
        throw new Error("User not found.");
      }
    }

    // Get all TBR books for the user
    const tbrRows = await db
      .select({ bookId: schema.userBooks.bookId })
      .from(schema.userBooks)
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.shelf, "tbr"),
        ),
      );

    if (tbrRows.length === 0) {
      throw new Error("Your TBR is empty. Add some books first!");
    }

    // Create the share
    const inserted = await db
      .insert(schema.tbrShares)
      .values({
        userId: user.id,
        sharedWithId: data.sharedWithId ?? null,
        title: data.title ?? null,
      })
      .returning({ id: schema.tbrShares.id });

    const shareId = inserted[0].id;

    // Link books to the share
    const shareBookValues = tbrRows.map((row) => ({
      shareId,
      bookId: row.bookId,
    }));

    await db.insert(schema.tbrShareBooks).values(shareBookValues);

    return { shareId, bookCount: tbrRows.length };
  });

// ── getSharedTBR ───────────────────────────────────────────────────────

export const getSharedTBR = createServerFn()
  .validator((data: { shareId: string }) => {
    if (!data.shareId) throw new Error("shareId is required.");
    return data;
  })
  .handler(async ({ data }): Promise<TBRShareDetail | null> => {
    // No auth required — public page
    const shareRows = await db
      .select()
      .from(schema.tbrShares)
      .where(eq(schema.tbrShares.id, data.shareId))
      .limit(1);

    if (shareRows.length === 0) return null;

    const share = shareRows[0];

    // Get user info
    const userRows = await db
      .select({
        username: schema.users.username,
        displayName: schema.users.displayName,
        archetypeId: schema.users.archetypeId,
        avatarUrl: schema.users.avatarUrl,
      })
      .from(schema.users)
      .where(eq(schema.users.id, share.userId))
      .limit(1);

    if (userRows.length === 0) return null;

    const userRow = userRows[0];

    // Get archetype
    let archetypeName: string | null = null;
    let archetypeEmoji: string | null = null;
    let archetypeColor: string | null = null;
    if (userRow.archetypeId) {
      const archetypeRows = await db
        .select({
          name: schema.archetypes.name,
          emoji: schema.archetypes.emoji,
          color: schema.archetypes.color,
        })
        .from(schema.archetypes)
        .where(eq(schema.archetypes.id, userRow.archetypeId))
        .limit(1);
      if (archetypeRows.length > 0) {
        archetypeName = archetypeRows[0].name;
        archetypeEmoji = archetypeRows[0].emoji;
        archetypeColor = archetypeRows[0].color;
      }
    }

    // Get books
    const bookRows = await db
      .select({
        bookId: schema.books.id,
        title: schema.books.title,
        author: schema.books.author,
        coverUrl: schema.books.coverUrl,
        pageCount: schema.books.pageCount,
      })
      .from(schema.tbrShareBooks)
      .innerJoin(schema.books, eq(schema.tbrShareBooks.bookId, schema.books.id))
      .where(eq(schema.tbrShareBooks.shareId, data.shareId));

    return {
      id: share.id,
      userId: share.userId,
      sharedWithId: share.sharedWithId,
      title: share.title,
      createdAt: String(share.createdAt),
      user: {
        username: userRow.username,
        displayName: userRow.displayName,
        archetypeName,
        archetypeEmoji,
        archetypeColor,
        avatarUrl: userRow.avatarUrl,
      },
      books: bookRows.map((b) => ({
        bookId: b.bookId,
        title: b.title,
        author: b.author,
        coverUrl: b.coverUrl,
        pageCount: b.pageCount,
      })),
    };
  });

// ── getUserShares ──────────────────────────────────────────────────────

export const getUserShares = createServerFn()
  .validator((data: { userId?: string }) => data)
  .handler(async ({ data }) => {
    const user = await requireAuth();
    const targetUserId = data.userId || user.id;

    const shareRows = await db
      .select({
        id: schema.tbrShares.id,
        userId: schema.tbrShares.userId,
        sharedWithId: schema.tbrShares.sharedWithId,
        title: schema.tbrShares.title,
        createdAt: schema.tbrShares.createdAt,
      })
      .from(schema.tbrShares)
      .where(eq(schema.tbrShares.userId, targetUserId))
      .orderBy(desc(schema.tbrShares.createdAt));

    // For each share, count books
    const shares: TBRShareMeta[] = await Promise.all(
      shareRows.map(async (share) => {
        const bookCount = await db
          .select({ count: sql<number>`count(*)` })
          .from(schema.tbrShareBooks)
          .where(eq(schema.tbrShareBooks.shareId, share.id));

        return {
          id: share.id,
          userId: share.userId,
          sharedWithId: share.sharedWithId,
          title: share.title,
          createdAt: String(share.createdAt),
          sharedByUsername: user.username,
          sharedByDisplayName: user.displayName,
          sharedByArchetypeEmoji: null,
          sharedByArchetypeColor: null,
          bookCount: Number(bookCount[0]?.count ?? 0),
        };
      }),
    );

    return shares;
  });

// ── getReceivedShares ──────────────────────────────────────────────────

export const getReceivedShares = createServerFn().handler(async () => {
  const user = await requireAuth();

  // Get shares from users the current user follows, shared with the current user
  const rows = await db
    .select({
      shareId: schema.tbrShares.id,
      shareUserId: schema.tbrShares.userId,
      title: schema.tbrShares.title,
      createdAt: schema.tbrShares.createdAt,
      username: schema.users.username,
      displayName: schema.users.displayName,
      archetypeId: schema.users.archetypeId,
    })
    .from(schema.tbrShares)
    .innerJoin(schema.users, eq(schema.tbrShares.userId, schema.users.id))
    .where(
      and(
        eq(schema.tbrShares.sharedWithId, user.id),
      ),
    )
    .orderBy(desc(schema.tbrShares.createdAt));

  const shares: TBRShareMeta[] = await Promise.all(
    rows.map(async (row) => {
      const bookCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(schema.tbrShareBooks)
        .where(eq(schema.tbrShareBooks.shareId, row.shareId));

      let sharedByArchetypeEmoji: string | null = null;
      let sharedByArchetypeColor: string | null = null;

      if (row.archetypeId) {
        const archRows = await db
          .select({
            emoji: schema.archetypes.emoji,
            color: schema.archetypes.color,
          })
          .from(schema.archetypes)
          .where(eq(schema.archetypes.id, row.archetypeId))
          .limit(1);
        if (archRows.length > 0) {
          sharedByArchetypeEmoji = archRows[0].emoji;
          sharedByArchetypeColor = archRows[0].color;
        }
      }

      return {
        id: row.shareId,
        userId: row.shareUserId,
        sharedWithId: user.id,
        title: row.title,
        createdAt: String(row.createdAt),
        sharedByUsername: row.username,
        sharedByDisplayName: row.displayName,
        sharedByArchetypeEmoji,
        sharedByArchetypeColor,
        bookCount: Number(bookCount[0]?.count ?? 0),
      };
    }),
  );

  return shares;
});

// ── getSimilarReaders ──────────────────────────────────────────────────

export const getSimilarReaders = createServerFn().handler(async () => {
  const user = await requireAuth();

  if (!user.archetypeId) {
    return [];
  }

  // Find users with the same archetype, excluding self and already-followed
  const followedIds = await db
    .select({ followingId: schema.follows.followingId })
    .from(schema.follows)
    .where(eq(schema.follows.followerId, user.id));

  const followedSet = new Set(followedIds.map((f) => f.followingId));
  followedSet.add(user.id); // exclude self

  const similarUsers = await db
    .select({
      id: schema.users.id,
      username: schema.users.username,
      displayName: schema.users.displayName,
      avatarUrl: schema.users.avatarUrl,
    })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.archetypeId, user.archetypeId),
        // Exclude self and followed
      ),
    )
    .limit(50);

  // Filter out self and followed
  const candidates = similarUsers.filter((u) => !followedSet.has(u.id));

  if (candidates.length === 0) {
    return [];
  }

  // Get user's TBR genres for overlap calculation
  const userTBR = await db
    .select({ genres: schema.books.genres })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
    .where(
      and(
        eq(schema.userBooks.userId, user.id),
        eq(schema.userBooks.shelf, "tbr"),
      ),
    );

  const userGenres = new Set<string>();
  for (const row of userTBR) {
    for (const g of row.genres ?? []) {
      if (g) userGenres.add(g.toLowerCase().trim());
    }
  }

  // For each candidate, compute genre overlap
  const scored = await Promise.all(
    candidates.map(async (candidate) => {
      const candidateTBR = await db
        .select({ genres: schema.books.genres })
        .from(schema.userBooks)
        .innerJoin(schema.books, eq(schema.userBooks.bookId, schema.books.id))
        .where(
          and(
            eq(schema.userBooks.userId, candidate.id),
            eq(schema.userBooks.shelf, "tbr"),
          ),
        );

      let overlapCount = 0;
      const candidateGenres = new Set<string>();
      for (const row of candidateTBR) {
        for (const g of row.genres ?? []) {
          if (g) {
            const normalized = g.toLowerCase().trim();
            candidateGenres.add(normalized);
            if (userGenres.has(normalized)) {
              overlapCount++;
            }
          }
        }
      }

      const card = await buildUserCard(
        candidate as typeof schema.users.$inferSelect,
      );

      return { ...card, overlapCount };
    }),
  );

  // Sort by overlap descending, take top 10
  scored.sort((a, b) => b.overlapCount - a.overlapCount);
  return scored.slice(0, 10);
});
