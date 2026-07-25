import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/archetypes/$slug")({
  component: ArchetypePage,
});

interface ArchetypeData {
  name: string;
  emoji: string;
  description: string;
  signs: string[];
  books: string[];
  famous: string[];
  seoTitle: string;
  seoDescription: string;
}

const ARCHETYPE_DATA: Record<string, ArchetypeData> = {
  "compulsive-world-builder": {
    name: "The Compulsive World-Builder",
    emoji: "🌍",
    description:
      "You don't just read books — you inhabit them. You're drawn to richly constructed worlds, detailed magic systems, and maps you can trace with your finger. Series with appendices and glossaries make your heart sing.",
    signs: [
      "500+ page books feel like home",
      "You own at least 3 fantasy maps",
      "You've created a family tree for a fictional dynasty",
      "A glossary at the back makes you genuinely excited",
      "You measure series by word count, not book count",
    ],
    books: [
      "The Way of Kings by Brandon Sanderson",
      "Dune by Frank Herbert",
      "The Name of the Wind by Patrick Rothfuss",
      "Jade City by Fonda Lee",
      "Priory of the Orange Tree by Samantha Shannon",
    ],
    famous: ["Brandon Sanderson", "J.R.R. Tolkien", "George R.R. Martin"],
    seoTitle: "The Compulsive World-Builder — Reading Archetype | StoryCircle",
    seoDescription:
      "You don't just read books — you inhabit them. Discover if you're a Compulsive World-Builder, the reader drawn to richly constructed worlds and epic sagas.",
  },
  "mood-reader": {
    name: "The Mood Reader",
    emoji: "🌊",
    description:
      "Your TBR is less of a list and more of a vibe. You read what calls to you in the moment — bouncing between genres, formats, and styles as your mood shifts. Rigid plans? Not your style.",
    signs: [
      "Your currently-reading shelf has 7 books on it",
      "You DNF without guilt",
      "Your favorite book changes depending on the day",
      "Library holds arrive in unpredictable waves",
      "You've cried over a book in public",
    ],
    books: [
      "Piranesi by Susanna Clarke",
      "The Secret History by Donna Tartt",
      "Normal People by Sally Rooney",
      "Tomorrow and Tomorrow and Tomorrow by Gabrielle Zevin",
      "Bunny by Mona Awad",
    ],
    famous: ["Emma Watson", "Florence Welch"],
    seoTitle: "The Mood Reader — Reading Archetype | StoryCircle",
    seoDescription:
      "Do you follow your reading whims wherever they lead? Discover if you're a Mood Reader — the reader whose TBR is beautifully chaotic and guided by emotion.",
  },
  completionist: {
    name: "The Completionist",
    emoji: "✅",
    description:
      "You finish what you start — every series, every author's backlist, every book club pick. Your reading log is pristine and your yearly goal is non-negotiable. You find deep satisfaction in the checkmark.",
    signs: [
      "Your Goodreads goal has a 47-week streak",
      "You alphabetize your bookshelves",
      "DNF is not in your vocabulary",
      "You read series in publication order — always",
      "You maintain a detailed reading spreadsheet",
    ],
    books: [
      "Assassin's Apprentice by Robin Hobb (start of Realm of the Elderlings)",
      "Guards! Guards! by Terry Pratchett (start of Discworld)",
      "Leviathan Wakes by James S.A. Corey (start of The Expanse)",
      "The Eye of the World by Robert Jordan (start of Wheel of Time)",
      "Gardens of the Moon by Steven Erikson (start of Malazan)",
    ],
    famous: ["Barack Obama", "Bill Gates"],
    seoTitle: "The Completionist — Reading Archetype | StoryCircle",
    seoDescription:
      "Do you finish every book and series you start? Discover if you're a Completionist — the reader with an unbreakable reading discipline and a pristine reading log.",
  },
  "genre-devotee": {
    name: "The Genre Devotee",
    emoji: "🔍",
    description:
      "You've found your lane and you're staying in it. Whether it's cozy mysteries, epic fantasy, or Regency romance, you know exactly what you love and you're not afraid to dive deep into every corner of your favorite genre.",
    signs: [
      "You can recommend 20 books in your genre off the top of your head",
      "You know your genre's tropes by heart",
      "You've read obscure debut novels that only 50 people have rated",
      "Bookstore staff know your section",
      "You get defensive when people dismiss your genre",
    ],
    books: [
      "Mistborn by Brandon Sanderson (fantasy)",
      "Beach Read by Emily Henry (romance)",
      "The Thursday Murder Club by Richard Osman (mystery)",
      "Gideon the Ninth by Tamsyn Muir (genre-bending)",
      "Legends & Lattes by Travis Baldree (cozy fantasy)",
    ],
    famous: ["Stephen King", "Neil Gaiman", "Gillian Flynn"],
    seoTitle: "The Genre Devotee — Reading Archetype | StoryCircle",
    seoDescription:
      "Do you go deep in just 2–3 genres? Discover if you're a Genre Devotee — the reader who knows exactly what they love and owns their niche completely.",
  },
  "night-owl-reader": {
    name: "The Night Owl Reader",
    emoji: "🦉",
    description:
      "When the house goes quiet and the world sleeps, you crack open your book. Your best reading happens between midnight and 3am, and you've perfected the art of reading by dim lamp light without waking anyone.",
    signs: [
      "Your Kindle says 3:47 AM",
      "You've perfected reading with a book light",
      "Atmospheric and dark books are your comfort reads",
      "Morning people confuse you",
      "You've finished a 400-page book in a single night",
    ],
    books: [
      "Dracula by Bram Stoker",
      "Mexican Gothic by Silvia Moreno-Garcia",
      "House of Leaves by Mark Z. Danielewski",
      "Rebecca by Daphne du Maurier",
      "Night Film by Marisha Pessl",
    ],
    famous: ["Edgar Allan Poe", "Anne Rice", "Shirley Jackson"],
    seoTitle: "The Night Owl Reader — Reading Archetype | StoryCircle",
    seoDescription:
      "Do you come alive when the world sleeps? Discover if you're a Night Owl Reader — the reader who thrives on atmospheric, dark books in the quiet of midnight.",
  },
  "armchair-adventurer": {
    name: "The Armchair Adventurer",
    emoji: "🧳",
    description:
      "You read to travel without leaving your favorite chair. Diverse settings, far-flung cultures, and journeys of discovery fuel your wanderlust.",
    signs: [
      "Your TBR spans all 7 continents",
      "You Google the real places mentioned in books",
      "Travel memoirs are your guilty pleasure",
      "You judge books partly by their setting",
      "Your passport is empty but your bookshelf is full",
    ],
    books: [
      "The Alchemist by Paulo Coelho",
      "Shantaram by Gregory David Roberts",
      "Wild by Cheryl Strayed",
      "A Walk in the Woods by Bill Bryson",
      "Eat, Pray, Love by Elizabeth Gilbert",
    ],
    famous: ["Elizabeth Gilbert", "Bill Bryson", "Paul Theroux"],
    seoTitle: "The Armchair Adventurer — Reading Archetype | StoryCircle",
    seoDescription:
      "Do you read to travel without leaving your chair? Discover if you're an Armchair Adventurer — the reader whose bookshelf is a passport to the world.",
  },
};

function ArchetypePage() {
  const { slug } = Route.useParams();
  const archetype = ARCHETYPE_DATA[slug];

  if (!archetype) {
    return (
      <div className="min-h-dvh bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-serif text-6xl text-[var(--accent)]">404</h1>
          <p className="mt-4 text-[var(--text-secondary)]">
            This archetype isn&apos;t in our library yet.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-full bg-[var(--accent)] px-6 py-2 text-white hover:bg-[var(--accent-dark)] transition-colors"
          >
            Return home
          </Link>
        </div>
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: archetype.name,
    description: archetype.seoDescription,
    author: { "@type": "Organization", name: "StoryCircle" },
    publisher: { "@type": "Organization", name: "StoryCircle" },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://storycircle.app/archetypes/${slug}`,
    },
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-[var(--border-color)]">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-xl sm:text-2xl">📖</span>
          <span className="font-serif text-base sm:text-lg font-semibold text-[var(--text-primary)]">
            StoryCircle
          </span>
        </Link>
        <Link
          to="/quiz"
          className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors"
        >
          Take the Quiz
        </Link>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-12 sm:px-6 sm:py-16">
        {/* Hero */}
        <div className="text-center mb-12">
          <div className="inline-block text-7xl sm:text-8xl mb-6">{archetype.emoji}</div>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] leading-tight">
            {archetype.emoji} {archetype.name}
          </h1>
          <p className="mt-6 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
            {archetype.description}
          </p>
        </div>

        {/* Signs Section */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[var(--border-color)] shadow-sm mb-8">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-6">
            Signs you&apos;re this archetype
          </h2>
          <ul className="space-y-4">
            {archetype.signs.map((sign, i) => (
              <li key={i} className="flex items-start gap-3 text-[var(--text-secondary)] leading-relaxed">
                <span className="text-[var(--accent)] mt-0.5 shrink-0 text-lg">✦</span>
                <span>{sign}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Perfect Reads */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[var(--border-color)] shadow-sm mb-8">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-6">
            Perfect reads for {archetype.name}s
          </h2>
          <div className="space-y-4">
            {archetype.books.map((book, i) => (
              <div
                key={i}
                className="flex items-center gap-4 p-3 rounded-xl bg-[var(--accent)]/5 hover:bg-[var(--accent)]/10 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-[var(--accent)]/20 flex items-center justify-center text-[var(--accent-dark)] font-bold text-sm shrink-0">
                  {i + 1}
                </div>
                <p className="font-semibold text-[var(--text-primary)]">{book}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Famous Readers */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[var(--border-color)] shadow-sm mb-10">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-6">
            Famous {archetype.name}s
          </h2>
          <div className="flex flex-wrap gap-4">
            {archetype.famous.map((person, i) => (
              <div
                key={i}
                className="bg-[var(--bg-primary)] rounded-full px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] border border-[var(--border-color)]"
              >
                {person}
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <div className="text-center space-y-6">
          <div className="bg-gradient-to-br from-[var(--accent)]/10 to-[var(--cta)]/10 rounded-2xl p-8 border border-[var(--accent)]/20">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">
              Is this you?
            </h2>
            <p className="text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
              Take our free 1-minute quiz to discover your reading archetype and unlock personalized book recommendations.
            </p>
            <Link
              to="/quiz"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3.5 text-white font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-lg shadow-[var(--accent)]/25"
            >
              Take the quiz
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </Link>
          </div>

          {/* Explore other archetypes */}
          <div>
            <p className="text-sm text-[var(--text-secondary)]/60 mb-3">Explore other archetypes</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {Object.entries(ARCHETYPE_DATA)
                .filter(([key]) => key !== slug)
                .map(([key, a]) => (
                  <Link
                    key={key}
                    to="/archetypes/$slug"
                    params={{ slug: key }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[var(--border-color)] px-3.5 py-2 text-sm text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-dark)] transition-colors"
                  >
                    <span>{a.emoji}</span>
                    <span>{a.name}</span>
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-[var(--footer-bg)] text-[var(--footer-text)]/80 mt-16">
        <div className="max-w-5xl mx-auto px-6 py-12">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <span className="text-2xl">📖</span>
              <span className="font-serif text-lg font-semibold text-[var(--footer-text)]">
                StoryCircle
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--footer-text)]/60">
              <Link to="/quiz" className="hover:text-[var(--footer-text)] transition-colors">
                Quiz
              </Link>
              <Link to="/tbr-calculator" className="hover:text-[var(--footer-text)] transition-colors">
                TBR Calculator
              </Link>
              <Link to="/archetypes/$slug" params={{ slug: "compulsive-world-builder" }} className="hover:text-[var(--footer-text)] transition-colors">
                Archetypes
              </Link>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-[var(--footer-text)]/10 text-center text-sm text-[var(--footer-text)]/40">
            &copy; {new Date().getFullYear()} StoryCircle. Built for readers, by readers.
          </div>
        </div>
      </footer>
    </div>
  );
}
