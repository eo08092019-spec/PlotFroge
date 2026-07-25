import { db, schema } from "./index";

const archetypes = [
  {
    name: "The Compulsive World-Builder",
    emoji: "🌍",
    description:
      "You don't just read books — you inhabit them. You're drawn to richly constructed worlds, detailed magic systems, and maps you can trace with your finger. Series with appendices and glossaries make your heart sing.",
    color: "sage",
  },
  {
    name: "The Mood Reader",
    emoji: "🌊",
    description:
      "Your TBR is less of a list and more of a vibe. You read what calls to you in the moment — bouncing between genres, formats, and styles as your mood shifts. Rigid plans? Not your style.",
    color: "rose",
  },
  {
    name: "The Completionist",
    emoji: "✅",
    description:
      "You finish what you start — every series, every author's backlist, every book club pick. Your reading log is pristine and your yearly goal is non-negotiable. You find deep satisfaction in the checkmark.",
    color: "brown",
  },
  {
    name: "The Genre Devotee",
    emoji: "🔍",
    description:
      "You've found your lane and you're staying in it. Whether it's cozy mysteries, epic fantasy, or Regency romance, you know exactly what you love and you're not afraid to dive deep into every corner of your favorite genre.",
    color: "sage",
  },
  {
    name: "The Night Owl Reader",
    emoji: "🦉",
    description:
      "When the house goes quiet and the world sleeps, you crack open your book. Your best reading happens between midnight and 3am, and you've perfected the art of reading by dim lamp light without waking anyone.",
    color: "rose",
  },
  {
    name: "The Armchair Adventurer",
    emoji: "🧳",
    description:
      "You travel through pages. Memoirs of Arctic explorers, narratives of solo hikes across continents, accounts of sailing solo around the world — if it takes you somewhere you've never been, you're in.",
    color: "brown",
  },
];

async function seed() {
  console.log("🌱 Seeding archetypes...");

  for (const a of archetypes) {
    await db.insert(schema.archetypes).values({
      name: a.name,
      emoji: a.emoji,
      description: a.description,
      color: a.color,
    });
    console.log(`  ✅ Inserted: ${a.emoji} ${a.name}`);
  }

  const count = await db.$count(schema.archetypes);
  console.log(`\n🎉 Done! ${count} archetypes in database.`);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
