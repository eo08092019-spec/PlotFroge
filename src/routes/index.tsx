import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { subscribe } from "~/lib/subscriber-fns";

export const Route = createFileRoute("/")({
  component: Home,
});

const ARCHETYPES = [
  {
    title: "The Compulsive World-Builder",
    emoji: "🌍",
    slug: "compulsive-world-builder",
    description:
      "You live for immersive series, complex worlds, and books that demand 500+ pages of your attention. Middle-earth is your second home.",
    color: "border-[var(--accent)]",
    bg: "bg-[var(--accent)]/5",
  },
  {
    title: "The Mood Reader",
    emoji: "🌊",
    slug: "mood-reader",
    description:
      "You follow your emotional whims wherever they lead. One week it's dark academia, the next it's a rom-com. Predictability is not in your vocabulary.",
    color: "border-[var(--cta)]",
    bg: "bg-[var(--cta)]/5",
  },
  {
    title: "The Completionist",
    emoji: "✅",
    slug: "completionist",
    description:
      "You must finish every series you start. DNF is not in your vocabulary. Your TBR is organized, prioritized, and color-coded.",
    color: "border-[var(--footer-bg)]-light",
    bg: "bg-[var(--footer-bg)]/5",
  },
  {
    title: "The Genre Devotee",
    emoji: "🔍",
    slug: "genre-devotee",
    description:
      "You've found your niche and you're staying there. Deeply loyal to 2–3 genres, you know exactly what you love and you're not apologizing for it.",
    color: "border-[var(--accent)]",
    bg: "bg-[var(--accent)]/5",
  },
  {
    title: "The Night Owl Reader",
    emoji: "🦉",
    slug: "night-owl-reader",
    description:
      "The world is asleep, and that's when you come alive. You favor atmospheric, dark, and contemplative books that match the quiet of midnight.",
    color: "border-[var(--cta)]",
    bg: "bg-[var(--cta)]/5",
  },
  {
    title: "The Armchair Adventurer",
    emoji: "🧳",
    slug: "armchair-adventurer",
    description:
      "You read to travel without leaving your favorite chair. Diverse settings, far-flung cultures, and journeys of discovery fuel your wanderlust.",
    color: "border-[var(--footer-bg)]-light",
    bg: "bg-[var(--footer-bg)]/5",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Import your books",
    description:
      "Connect your Goodreads account or upload a CSV export. StoryCircle pulls in your entire reading history — every book, rating, and shelf.",
    icon: "📥",
  },
  {
    number: "02",
    title: "Discover your reading style",
    description:
      "Our analysis looks beyond star ratings. We find your tropes, patterns, and hidden preferences to reveal your unique reading archetype.",
    icon: "✨",
  },
  {
    number: "03",
    title: "Find your circle",
    description:
      "Connect with readers who share your exact reading DNA. Share TBRs, swap recommendations, and discover books you'd never find on your own.",
    icon: "👥",
  },
];

function Home() {
  const [email, setEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState<"idle" | "loading" | "success" | "duplicate" | "error">("idle");
  const [emailMessage, setEmailMessage] = useState("");

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setEmailStatus("loading");
    try {
      const result = await subscribe({ email: email.trim(), source: "landing_page" });
      if (result.success) {
        setEmailStatus("success");
        setEmailMessage(result.message);
      } else {
        setEmailStatus("duplicate");
        setEmailMessage(result.message);
      }
    } catch (err: any) {
      setEmailStatus("error");
      setEmailMessage(err.message || "Something went wrong. Please try again.");
    }
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "StoryCircle",
        description:
          "Discover your reading archetype, get personalized TBR analysis, and connect with kindred book souls. Turn your scattered reading life into a smart reading roadmap.",
        applicationCategory: "Lifestyle",
        operatingSystem: "Web",
        url: "https://storycircle.app",
      },
      {
        "@type": "Organization",
        name: "StoryCircle",
        url: "https://storycircle.app",
        description:
          "StoryCircle turns your scattered reading life into a smart, personalized reading roadmap.",
      },
    ],
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)]">
      {/* Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-20 left-10 text-6xl opacity-10">📚</div>
          <div className="absolute top-40 right-20 text-5xl opacity-10">📖</div>
          <div className="absolute bottom-20 left-1/3 text-4xl opacity-10">✨</div>
          <div className="absolute top-10 right-1/4 text-7xl opacity-5">📕</div>
        </div>

        <div className="max-w-5xl mx-auto px-6 pt-24 pb-20 sm:pt-32 sm:pb-28 text-center relative z-10">
          <div className="inline-flex items-center gap-2 bg-white/60 backdrop-blur-sm rounded-full px-4 py-1.5 text-sm text-[var(--text-secondary)] border border-[var(--border-color)] mb-8">
            <span className="text-[var(--accent)]">✦</span>
            Your reading life, reimagined
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-[var(--text-primary)] leading-tight tracking-tight">
            Turn your TBR into a{" "}
            <span className="text-[var(--accent)] italic">reading roadmap</span>
          </h1>

          <p className="mt-6 max-w-xl mx-auto text-lg text-[var(--text-secondary)] leading-relaxed">
            StoryCircle turns your scattered reading life — library loans, TBR pile,
            and wishlists — into a smart, personalized plan. Discover your reading
            archetype, connect with kindred book souls, and finally know what to read
            next.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/onboarding"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3.5 text-white font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-lg shadow-[var(--accent)]/25"
            >
              Get Started
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--footer-bg)]-light/20 px-8 py-3.5 text-[var(--text-secondary)] font-medium hover:bg-white/50 transition-colors"
            >
              How it works
            </a>
          </div>

          <p className="mt-6 text-sm text-[var(--text-secondary)]/60">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-[var(--accent-dark)] underline hover:text-[var(--accent)] transition-colors"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 sm:py-28 bg-white/40">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-[var(--accent)] text-sm font-medium tracking-wider uppercase">
              How it works
            </span>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              From scattered shelves to a clear plan
            </h2>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <div
                key={step.number}
                className="relative bg-white rounded-2xl p-8 shadow-sm border border-[var(--border-color)] hover:shadow-md transition-shadow"
              >
                <div className="text-4xl mb-4">{step.icon}</div>
                <div className="text-xs font-semibold text-[var(--accent)] tracking-wider mb-2">
                  {step.number}
                </div>
                <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)] mb-3">
                  {step.title}
                </h3>
                <p className="text-[var(--text-secondary)] leading-relaxed text-sm">
                  {step.description}
                </p>
                {i < STEPS.length - 1 && (
                  <div className="hidden sm:block absolute -right-4 top-1/2 -translate-y-1/2 text-[var(--accent-light)] text-2xl">
                    →
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Archetypes teaser */}
      <section className="py-20 sm:py-28">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-[var(--cta)] text-sm font-medium tracking-wider uppercase">
              Reading Archetypes
            </span>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              Are you a Compulsive World-Builder or a Mood Reader?
            </h2>
            <p className="mt-4 text-[var(--text-secondary)] max-w-lg mx-auto">
              Every reader has a unique DNA. Take our quiz to discover your reading
              archetype and unlock personalized insights, recommendations, and your
              perfect book circle.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ARCHETYPES.map((archetype) => (
              <Link
                key={archetype.title}
                to="/archetypes/$slug"
                params={{ slug: archetype.slug }}
                className={`rounded-2xl p-6 border-l-4 ${archetype.color} ${archetype.bg} hover:shadow-sm transition-shadow block`}
              >
                <div className="text-2xl mb-2">{archetype.emoji}</div>
                <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
                  {archetype.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {archetype.description}
                </p>
              </Link>
            ))}
          </div>

          <div className="text-center mt-12">
            <Link
              to="/onboarding"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--cta)] px-8 py-3.5 text-white font-medium hover:bg-[var(--cta)]/80 transition-colors shadow-lg shadow-[var(--cta)]/20"
            >
              Discover your archetype
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </Link>
          </div>
        </div>
      </section>

        {/* Email signup */}
      <section className="py-20 sm:py-28 bg-white/40">
        <div className="max-w-xl mx-auto px-6 text-center">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mb-3">
            Get your reading roadmap
          </h2>
          <p className="text-[var(--text-secondary)] mb-8 leading-relaxed">
            Sign up for early access to personalized TBR analysis and reading archetype insights.
          </p>
          {emailStatus === "success" || emailStatus === "duplicate" ? (
            <div className="bg-[var(--accent)]/5 rounded-2xl p-6 border border-[var(--accent)]/20">
              <p className="text-[var(--accent-dark)] font-medium">{emailMessage}</p>
            </div>
          ) : (
            <form onSubmit={handleEmailSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                className="flex-1 rounded-full border border-[var(--border-color)] bg-white px-5 py-3 text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
              <button
                type="submit"
                disabled={emailStatus === "loading"}
                className="rounded-full bg-[var(--accent)] px-6 py-3 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {emailStatus === "loading" ? "Sending..." : "Notify Me"}
              </button>
            </form>
          )}
          {emailStatus === "error" && (
            <p className="text-red-500 text-xs mt-3">{emailMessage}</p>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[var(--footer-bg)] text-[var(--footer-text)]/80">
        <div className="max-w-5xl mx-auto px-6 py-16">
          <div className="grid gap-10 sm:grid-cols-3">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-2xl">📖</span>
                <span className="font-serif text-xl font-semibold text-[var(--footer-text)]">
                  StoryCircle
                </span>
              </div>
              <p className="text-sm text-[var(--footer-text)]/60 leading-relaxed">
                Your reading life, reimagined. Turn your TBR into a personalized
                reading roadmap.
              </p>
            </div>

            <div>
              <h4 className="font-serif text-[var(--footer-text)] font-semibold mb-4">Explore</h4>
              <ul className="space-y-2 text-sm text-[var(--footer-text)]/60">
                <li>
                  <Link
                    to="/onboarding"
                    className="hover:text-[var(--footer-text)] transition-colors"
                  >
                    Get Started
                  </Link>
                </li>
                <li>
                  <Link to="/quiz" className="hover:text-[var(--footer-text)] transition-colors">
                    Reading Quiz
                  </Link>
                </li>
                <li>
                  <Link to="/tbr-calculator" className="hover:text-[var(--footer-text)] transition-colors">
                    TBR Calculator
                  </Link>
                </li>
                <li>
                  <Link to="/archetypes/$slug" params={{ slug: "compulsive-world-builder" }} className="hover:text-[var(--footer-text)] transition-colors">
                    Archetypes
                  </Link>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[var(--footer-text)] transition-colors">
                    How it works
                  </a>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[var(--footer-text)] transition-colors">
                    Sign In
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-serif text-[var(--footer-text)] font-semibold mb-4">Connect</h4>
              <ul className="space-y-2 text-sm text-[var(--footer-text)]/60">
                <li>
                  <a href="#" className="hover:text-[var(--footer-text)] transition-colors">
                    About StoryCircle
                  </a>
                </li>
                <li>
                  <a href="https://instagram.com/story_circle_cto" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--footer-text)] transition-colors">
                    Instagram
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-[var(--footer-text)] transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-[var(--footer-text)] transition-colors">
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[var(--footer-text)]/10 text-center text-sm text-[var(--footer-text)]/40">
            &copy; {new Date().getFullYear()} StoryCircle. Built for readers, by readers.
            <br />
            <span className="text-xs">As an Amazon Associate, StoryCircle earns from qualifying purchases.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
