/**
 * seed-demo.ts — Creates the demo user with realistic reading data.
 * Idempotent: safe to run multiple times (checks existence before insert).
 *
 * Usage: bun run src/db/seed-demo.ts
 */

import bcrypt from "bcryptjs";
import { eq, and } from "drizzle-orm";
import { db, schema } from "./index";

// ── Helpers ──────────────────────────────────────────────────────────

async function findOrCreateBook(
  title: string,
  author: string,
  pageCount: number | null,
): Promise<string> {
  // Check existence (case-insensitive)
  const existing = await db
    .select({ id: schema.books.id })
    .from(schema.books)
    .where(
      and(
        eq(schema.books.title, title),
        eq(schema.books.author, author),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    return existing[0].id;
  }

  const inserted = await db
    .insert(schema.books)
    .values({
      title,
      author,
      pageCount,
    })
    .returning({ id: schema.books.id });

  return inserted[0].id;
}

async function ensureUserBook(
  userId: string,
  bookId: string,
  shelf: "tbr" | "reading" | "read",
  opts?: {
    userRating?: number;
    userReview?: string;
    startedAt?: Date;
    finishedAt?: Date;
    readingTimeDays?: number;
  },
): Promise<boolean> {
  // Check existence
  const existing = await db
    .select({ id: schema.userBooks.id })
    .from(schema.userBooks)
    .where(
      and(
        eq(schema.userBooks.userId, userId),
        eq(schema.userBooks.bookId, bookId),
        eq(schema.userBooks.shelf, shelf),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    return false; // already exists
  }

  await db.insert(schema.userBooks).values({
    userId,
    bookId,
    shelf,
    userRating: opts?.userRating ?? null,
    userReview: opts?.userReview ?? null,
    startedAt: opts?.startedAt ?? null,
    finishedAt: opts?.finishedAt ?? null,
    readingTimeDays: opts?.readingTimeDays ?? null,
  });
  return true;
}

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ── Book definitions ──────────────────────────────────────────────────

interface ReadBook {
  title: string;
  author: string;
  rating: number;
  review: string;
  pageCount: number;
  finishedDaysAgo: number; // how many days ago the book was finished
}

const READ_BOOKS: ReadBook[] = [
  {
    title: "The Name of the Wind",
    author: "Patrick Rothfuss",
    rating: 5,
    review:
      "This book ruined me for other fantasy. The prose is like poetry. If Doors of Stone ever comes out I'll cry.",
    pageCount: 722,
    finishedDaysAgo: 320,
  },
  {
    title: "Piranesi",
    author: "Susanna Clarke",
    rating: 5,
    review:
      "Utterly unique. I've never read anything like it. Haunting and beautiful.",
    pageCount: 272,
    finishedDaysAgo: 290,
  },
  {
    title: "Project Hail Mary",
    author: "Andy Weir",
    rating: 5,
    review:
      "Jazz hands! This is pure joy in book form. Finished it in two sittings.",
    pageCount: 496,
    finishedDaysAgo: 260,
  },
  {
    title: "The Secret History",
    author: "Donna Tartt",
    rating: 4,
    review:
      "Dark academia at its finest. Everyone is terrible and I couldn't look away.",
    pageCount: 576,
    finishedDaysAgo: 240,
  },
  {
    title: "Circe",
    author: "Madeline Miller",
    rating: 5,
    review:
      "Made me fall in love with Greek mythology all over again. The prose is gorgeous.",
    pageCount: 400,
    finishedDaysAgo: 215,
  },
  {
    title: "Mexican Gothic",
    author: "Silvia Moreno-Garcia",
    rating: 4,
    review:
      "Creepy, atmospheric, and utterly absorbing. Read it in one night.",
    pageCount: 320,
    finishedDaysAgo: 190,
  },
  {
    title: "Tomorrow and Tomorrow and Tomorrow",
    author: "Gabrielle Zevin",
    rating: 5,
    review:
      "A love letter to creativity and friendship. Cried three times.",
    pageCount: 416,
    finishedDaysAgo: 160,
  },
  {
    title: "Babel",
    author: "R.F. Kuang",
    rating: 4,
    review:
      "Brilliant and devastating. The magic system based on translation is genius.",
    pageCount: 560,
    finishedDaysAgo: 140,
  },
  {
    title: "Legends & Lattes",
    author: "Travis Baldree",
    rating: 4,
    review:
      "Cozy fantasy perfection. Like a warm hug in book form.",
    pageCount: 304,
    finishedDaysAgo: 120,
  },
  {
    title: "The Song of Achilles",
    author: "Madeline Miller",
    rating: 5,
    review:
      "Destroyed me emotionally. Greek mythology retellings are my weakness.",
    pageCount: 384,
    finishedDaysAgo: 100,
  },
  {
    title: "Jade City",
    author: "Fonda Lee",
    rating: 4,
    review:
      "The Godfather with magic and martial arts. Incredible worldbuilding.",
    pageCount: 512,
    finishedDaysAgo: 80,
  },
  {
    title: "House of Leaves",
    author: "Mark Z. Danielewski",
    rating: 4,
    review:
      "Unsettling and mind-bending. Still thinking about it months later.",
    pageCount: 736,
    finishedDaysAgo: 60,
  },
  {
    title: "Normal People",
    author: "Sally Rooney",
    rating: 3,
    review:
      "Beautifully written but the miscommunication trope drove me nuts.",
    pageCount: 288,
    finishedDaysAgo: 45,
  },
  {
    title: "Dracula",
    author: "Bram Stoker",
    rating: 4,
    review:
      "A classic for a reason. The atmosphere is unmatched.",
    pageCount: 488,
    finishedDaysAgo: 30,
  },
  {
    title: "The Night Circus",
    author: "Erin Morgenstern",
    rating: 5,
    review:
      "Magical and dreamlike. I want to live in this book.",
    pageCount: 400,
    finishedDaysAgo: 15,
  },
];

interface TbrBook {
  title: string;
  author: string;
  pageCount: number | null;
}

const TBR_BOOKS: TbrBook[] = [
  { title: "The Way of Kings", author: "Brandon Sanderson", pageCount: 1008 },
  { title: "A Little Life", author: "Hanya Yanagihara", pageCount: 832 },
  { title: "The Priory of the Orange Tree", author: "Samantha Shannon", pageCount: 848 },
  { title: "Gideon the Ninth", author: "Tamsyn Muir", pageCount: 448 },
  { title: "Ninth House", author: "Leigh Bardugo", pageCount: 480 },
  { title: "The Invisible Life of Addie LaRue", author: "V.E. Schwab", pageCount: 448 },
  { title: "Klara and the Sun", author: "Kazuo Ishiguro", pageCount: 320 },
  { title: "The Poppy War", author: "R.F. Kuang", pageCount: 544 },
  { title: "A Deadly Education", author: "Naomi Novik", pageCount: 336 },
  { title: "This Is How You Lose the Time War", author: "Amal El-Mohtar", pageCount: 208 },
  { title: "The Fifth Season", author: "N.K. Jemisin", pageCount: 512 },
  { title: "Spinning Silver", author: "Naomi Novik", pageCount: 466 },
  { title: "Sea of Tranquility", author: "Emily St. John Mandel", pageCount: 272 },
  { title: "Recursion", author: "Blake Crouch", pageCount: 336 },
  { title: "The Library at Mount Char", author: "Scott Hawkins", pageCount: 400 },
];

// ── Main ──────────────────────────────────────────────────────────────

async function seed() {
  console.log("🌱 Seeding demo user...\n");

  // ── Step 1: Ensure archetypes exist ──────────────────────────────
  console.log("📋 Ensuring archetypes exist...");
  const archetypeSeeds = [
    { name: "The Compulsive World-Builder", emoji: "🌍", description: "You don't just read books — you inhabit them.", color: "sage" },
    { name: "The Mood Reader", emoji: "🌊", description: "Your TBR is less of a list and more of a vibe.", color: "rose" },
    { name: "The Completionist", emoji: "✅", description: "You finish what you start — every series, every author's backlist.", color: "brown" },
    { name: "The Genre Devotee", emoji: "🔍", description: "You've found your lane and you're staying in it.", color: "sage" },
    { name: "The Night Owl Reader", emoji: "🦉", description: "When the house goes quiet and the world sleeps, you crack open your book.", color: "rose" },
    { name: "The Armchair Adventurer", emoji: "🧳", description: "You travel through pages.", color: "brown" },
  ];

  for (const a of archetypeSeeds) {
    const existing = await db
      .select({ id: schema.archetypes.id })
      .from(schema.archetypes)
      .where(eq(schema.archetypes.name, a.name))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(schema.archetypes).values(a);
      console.log(`  ✅ Created archetype: ${a.emoji} ${a.name}`);
    } else {
      console.log(`  ⏭️  Archetype exists: ${a.name}`);
    }
  }

  // ── Step 2: Create demo user ─────────────────────────────────────
  console.log("\n👤 Creating demo user...");
  const existingUser = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, "demo@storycircle.app"))
    .limit(1);

  let userId: string;

  if (existingUser.length > 0) {
    userId = existingUser[0].id;
    console.log(`  ⏭️  Demo user exists: ${userId}`);

    // Ensure premium & other fields are set correctly
    await db
      .update(schema.users)
      .set({
        isPremium: true,
        readingSpeed: "average",
        booksPerYear: 48,
        isAdmin: false,
      })
      .where(eq(schema.users.id, userId));
    console.log("  🔄 Updated premium status & profile fields");
  } else {
    const passwordHash = await bcrypt.hash("demo123", 10);
    const inserted = await db
      .insert(schema.users)
      .values({
        email: "demo@storycircle.app",
        passwordHash,
        username: "reads_with_coffee",
        displayName: "Jamie",
        readingSpeed: "average",
        booksPerYear: 48,
        isPremium: true,
        isAdmin: false,
      })
      .returning({ id: schema.users.id });

    userId = inserted[0].id;
    console.log(`  ✅ Created demo user: ${userId}`);
  }

  // ── Step 3: Insert read books ────────────────────────────────────
  console.log("\n📚 Inserting read books (15)...");
  for (const book of READ_BOOKS) {
    const bookId = await findOrCreateBook(book.title, book.author, book.pageCount);
    const readingTimeDays = Math.max(1, Math.round(book.pageCount / 30));
    const finishedAt = daysAgo(book.finishedDaysAgo);
    const startedAt = daysAgo(book.finishedDaysAgo + readingTimeDays);

    const inserted = await ensureUserBook(userId, bookId, "read", {
      userRating: book.rating,
      userReview: book.review,
      startedAt,
      finishedAt,
      readingTimeDays,
    });
    if (inserted) {
      console.log(`  ✅ ${book.title} (${book.rating}★, ${readingTimeDays}d)`);
    } else {
      console.log(`  ⏭️  ${book.title} (already on shelf)`);
    }
  }

  // ── Step 4: Insert currently reading ─────────────────────────────
  console.log("\n📖 Inserting currently reading...");
  const duneId = await findOrCreateBook("Dune", "Frank Herbert", 688);
  const duneInserted = await ensureUserBook(userId, duneId, "reading", {
    startedAt: daysAgo(14),
  });
  if (duneInserted) {
    console.log("  ✅ Dune (started 14 days ago)");
  } else {
    console.log("  ⏭️  Dune (already on shelf)");
  }

  // ── Step 5: Insert TBR books ─────────────────────────────────────
  console.log("\n📋 Inserting TBR books (15)...");
  for (const book of TBR_BOOKS) {
    const bookId = await findOrCreateBook(book.title, book.author, book.pageCount);
    const inserted = await ensureUserBook(userId, bookId, "tbr");
    if (inserted) {
      console.log(`  ✅ ${book.title}`);
    } else {
      console.log(`  ⏭️  ${book.title}`);
    }
  }

  // ── Step 6: Assign archetype ─────────────────────────────────────
  console.log("\n🎭 Assigning archetype...");
  const moodReaderRows = await db
    .select({ id: schema.archetypes.id, name: schema.archetypes.name })
    .from(schema.archetypes)
    .where(eq(schema.archetypes.name, "The Mood Reader"))
    .limit(1);

  if (moodReaderRows.length > 0) {
    await db
      .update(schema.users)
      .set({
        archetypeId: moodReaderRows[0].id,
        archetypeLockedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
    console.log(`  ✅ Assigned: ${moodReaderRows[0].name}`);
  } else {
    console.log("  ⚠️  Mood Reader archetype not found — skipping");
  }

  // ── Summary ──────────────────────────────────────────────────────
  const bookCount = await db.$count(schema.userBooks);
  const readCount = await db.$count(
    schema.userBooks,
    and(
      eq(schema.userBooks.userId, userId),
      eq(schema.userBooks.shelf, "read"),
    ),
  );

  console.log(`\n🎉 Done!`);
  console.log(`   User: demo@storycircle.app / demo123`);
  console.log(`   Total user_books: ${bookCount}`);
  console.log(`   Read books with ratings: ${readCount}`);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
