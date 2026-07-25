import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo, useCallback } from "react";
import { computeQuizArchetypeName } from "~/lib/archetypes";
import { subscribe } from "~/lib/subscriber-fns";

export const Route = createFileRoute("/quiz")({
  component: Quiz,
});

// ── Constants ──────────────────────────────────────────────────────────

const GENRES = [
  "Fantasy",
  "Romance",
  "Thriller/Mystery",
  "Literary Fiction",
  "Sci-Fi",
  "Historical Fiction",
  "Contemporary",
  "Horror",
  "Non-Fiction",
  "Memoir",
];

const CHOOSE_OPTIONS = [
  "Whatever I'm in the mood for",
  "I follow a strict TBR order",
  "I read whatever my book club picks",
  "I binge-read one author/series at a time",
  "I alternate between genres",
];

const TIME_OPTIONS = [
  "Morning with coffee",
  "During my commute/lunch break",
  "Evening wind-down",
  "Late night — I'm a night owl",
  "Whenever I can squeeze it in",
];

const LENGTH_OPTIONS = [
  { label: "Quick reads (under 250 pages)", speed: "fast" as const, bpy: 52 },
  { label: "Standard (250–400 pages)", speed: "average" as const, bpy: 36 },
  { label: "I love a chunky book (400–600 pages)", speed: "slow" as const, bpy: 24 },
  { label: "Give me the doorstopper (600+ pages)", speed: "slow" as const, bpy: 12 },
];

const ARCHETYPE_RESULTS: Record<
  string,
  {
    emoji: string;
    description: string;
    signs: string[];
    dna: string;
  }
> = {
  "The Compulsive World-Builder": {
    emoji: "🌍",
    description:
      "You live for immersive worlds and epic sagas. Series are your love language, and you're not afraid of a 500-page commitment. Middle-earth is your second home.",
    signs: [
      "You've read more series finales than standalone novels",
      "Your TBR is organized by world-building complexity",
      "You have strong opinions about magic systems",
    ],
    dna: "You chase immersive worlds",
  },
  "The Mood Reader": {
    emoji: "🌊",
    description:
      "You follow your reading whims wherever they lead. Your TBR is delightfully chaotic, and that's exactly how you like it. One week it's dark academia, the next it's a rom-com.",
    signs: [
      "You have at least 5 books 'currently reading' at any time",
      "Your favorite book changes depending on the season",
      "You DNF without guilt if the vibe isn't right",
    ],
    dna: "You follow your emotional compass",
  },
  "The Completionist": {
    emoji: "✅",
    description:
      "You finish what you start — every series, every author backlog. Your reading life is beautifully organized, and crossing off that last book feels like winning.",
    signs: [
      "DNF is not in your vocabulary",
      "Your reading tracker is color-coded and prioritized",
      "You read author backlists in publication order",
    ],
    dna: "You finish what you start",
  },
  "The Genre Devotee": {
    emoji: "🔍",
    description:
      "You know what you love and you're not apologizing. Your favorite genres are your home, and you decorate them well. You're the expert friends turn to for recommendations.",
    signs: [
      "80% of your reads fall into 2–3 genres",
      "You can predict a plot twist by chapter 3",
      "Your friends call you for recommendations in your wheelhouse",
    ],
    dna: "You've found your niche and you own it",
  },
  "The Night Owl Reader": {
    emoji: "🦉",
    description:
      "The quiet hours are your reading hours. You gravitate toward atmospheric, introspective books that match the stillness of late-night reading sessions.",
    signs: [
      "Your best reading happens after midnight",
      "You love atmospheric, dark, and contemplative books",
      "You own at least one reading lamp with warm light",
    ],
    dna: "You come alive when the world sleeps",
  },
  "The Armchair Adventurer": {
    emoji: "🧳",
    description:
      "Every book is a plane ticket. You read to explore the world — different cultures, landscapes, and ways of life. Your bookshelf is a passport.",
    signs: [
      "Your TBR spans at least 5 continents",
      "You've discovered more countries through books than flights",
      "You pair fiction with non-fiction about the setting",
    ],
    dna: "You travel the world without leaving your chair",
  },
};

const TOTAL_STEPS = 5; // intro + 4 questions

// ── Share helpers ──────────────────────────────────────────────────────

const SHARE_URL = "https://storycircle.app/quiz";

function getShareText(archetypeName: string, emoji: string): string {
  return `I'm a ${archetypeName} ${emoji} on StoryCircle! What's your reading archetype? Take the quiz: ${SHARE_URL}`;
}

function getTwitterShareUrl(archetypeName: string, emoji: string): string {
  const text = encodeURIComponent(getShareText(archetypeName, emoji));
  return `https://twitter.com/intent/tweet?text=${text}`;
}

// ── Component ──────────────────────────────────────────────────────────

function Quiz() {
  const [step, setStep] = useState(0); // 0 = intro, 1-4 = questions, 5 = results
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [chooseAnswer, setChooseAnswer] = useState<string>("");
  const [timeAnswer, setTimeAnswer] = useState<string>("");
  const [lengthAnswer, setLengthAnswer] = useState<number>(-1);
  const [toast, setToast] = useState<string | null>(null);
  const [animDirection, setAnimDirection] = useState<"forward" | "back">("forward");

  // Email capture
  const [quizEmail, setQuizEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState<"idle" | "loading" | "success" | "duplicate" | "error">("idle");
  const [emailMessage, setEmailMessage] = useState("");

  const handleQuizEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizEmail.trim()) return;
    setEmailStatus("loading");
    try {
      const result = await subscribe({ email: quizEmail.trim(), source: "quiz" });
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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const goNext = useCallback(() => {
    setAnimDirection("forward");
    setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  }, []);

  const goBack = useCallback(() => {
    setAnimDirection("back");
    setStep((s) => Math.max(s - 1, 0));
  }, []);

  const canProceed = () => {
    switch (step) {
      case 0:
        return true;
      case 1:
        return selectedGenres.length > 0;
      case 2:
        return chooseAnswer !== "";
      case 3:
        return timeAnswer !== "";
      case 4:
        return lengthAnswer >= 0;
      default:
        return true;
    }
  };

  // Compute archetype from answers
  const archetypeResult = useMemo(() => {
    if (step < 5) return null;
    const speedOption = LENGTH_OPTIONS[lengthAnswer];
    const archetypeName = computeQuizArchetypeName(
      selectedGenres,
      speedOption?.speed ?? "average",
      speedOption?.bpy ?? 36,
    );
    return {
      name: archetypeName,
      ...(ARCHETYPE_RESULTS[archetypeName] ?? ARCHETYPE_RESULTS["The Mood Reader"]),
    };
  }, [step, selectedGenres, lengthAnswer]);

  const handleShare = async () => {
    if (!archetypeResult) return;
    const text = getShareText(archetypeResult.name, archetypeResult.emoji);

    if (navigator.share) {
      try {
        await navigator.share({
          title: "StoryCircle Reading Archetype Quiz",
          text,
          url: SHARE_URL,
        });
      } catch {
        // User cancelled
      }
    } else {
      try {
        await navigator.clipboard.writeText(text);
        showToast("Copied to clipboard! Share it with your friends.");
      } catch {
        showToast(text);
      }
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      showToast("Quiz link copied to clipboard!");
    } catch {
      showToast(SHARE_URL);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)] flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-[var(--border-color)]">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-xl sm:text-2xl">📖</span>
          <span className="font-serif text-base sm:text-lg font-semibold text-[var(--text-primary)]">
            StoryCircle
          </span>
        </Link>
        {step > 0 && step < TOTAL_STEPS && (
          <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
            {step} / {TOTAL_STEPS - 1}
          </div>
        )}
      </div>

      {/* Progress bar (questions only) */}
      {step > 0 && step < TOTAL_STEPS && (
        <div className="h-1 bg-[var(--bg-tertiary)]">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-500 ease-out"
            style={{ width: `${((step - 1) / (TOTAL_STEPS - 2)) * 100}%` }}
          />
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-lg">
          {/* Step 0: Intro */}
          {step === 0 && (
            <div className="text-center space-y-8 animate-fade-in">
              <div className="text-6xl sm:text-7xl">📚</div>
              <div>
                <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] leading-tight">
                  What kind of reader are you?
                </h1>
                <p className="mt-4 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
                  Take this 1-minute quiz to discover your reading archetype.
                  Every reader has a unique DNA — find out yours.
                </p>
              </div>
              <button
                onClick={goNext}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3.5 sm:px-10 sm:py-4 text-white text-base sm:text-lg font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-lg shadow-[var(--accent)]/25"
              >
                Discover your archetype
                <svg
                  className="w-5 h-5"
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
              </button>
              <p className="text-xs text-[var(--text-secondary)]/50">
                No account needed • Takes ~1 minute
              </p>
            </div>
          )}

          {/* Step 1: Genres */}
          {step === 1 && (
            <QuestionCard
              key={`q1-${animDirection}`}
              question="Pick your favorite genres"
              subtitle="Select all that apply"
              direction={animDirection}
            >
              <div className="flex flex-wrap gap-2">
                {GENRES.map((genre) => (
                  <button
                    key={genre}
                    onClick={() =>
                      setSelectedGenres((prev) =>
                        prev.includes(genre)
                          ? prev.filter((g) => g !== genre)
                          : [...prev, genre],
                      )
                    }
                    className={`px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full text-sm font-medium transition-all ${
                      selectedGenres.includes(genre)
                        ? "bg-[var(--accent)] text-white shadow-md shadow-[var(--accent)]/20 scale-105"
                        : "bg-white text-[var(--text-secondary)] border border-[var(--border-color)] hover:border-[var(--accent)]/50 hover:text-[var(--accent-dark)]"
                    }`}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            </QuestionCard>
          )}

          {/* Step 2: How do you choose */}
          {step === 2 && (
            <QuestionCard
              key={`q2-${animDirection}`}
              question="How do you choose your next read?"
              direction={animDirection}
            >
              <div className="space-y-2">
                {CHOOSE_OPTIONS.map((option) => (
                  <button
                    key={option}
                    onClick={() => setChooseAnswer(option)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      chooseAnswer === option
                        ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                        : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                    }`}
                  >
                    <span className="text-sm sm:text-base font-medium">
                      {option}
                    </span>
                  </button>
                ))}
              </div>
            </QuestionCard>
          )}

          {/* Step 3: When do you read */}
          {step === 3 && (
            <QuestionCard
              key={`q3-${animDirection}`}
              question="When do you do your best reading?"
              direction={animDirection}
            >
              <div className="space-y-2">
                {TIME_OPTIONS.map((option) => (
                  <button
                    key={option}
                    onClick={() => setTimeAnswer(option)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      timeAnswer === option
                        ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                        : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                    }`}
                  >
                    <span className="text-sm sm:text-base font-medium">
                      {option}
                    </span>
                  </button>
                ))}
              </div>
            </QuestionCard>
          )}

          {/* Step 4: Book length */}
          {step === 4 && (
            <QuestionCard
              key={`q4-${animDirection}`}
              question="What's your ideal book length?"
              direction={animDirection}
            >
              <div className="space-y-2">
                {LENGTH_OPTIONS.map((option, i) => (
                  <button
                    key={i}
                    onClick={() => setLengthAnswer(i)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      lengthAnswer === i
                        ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                        : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                    }`}
                  >
                    <span className="text-sm sm:text-base font-medium">
                      {option.label}
                    </span>
                  </button>
                ))}
              </div>
            </QuestionCard>
          )}

          {/* Step 5: Results */}
          {step === 5 && archetypeResult && (
            <div className="text-center space-y-6 animate-fade-in">
              {/* Archetype reveal */}
              <div className="space-y-3">
                <div className="inline-block text-7xl sm:text-8xl animate-bounce-in">
                  {archetypeResult.emoji}
                </div>
                <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--text-primary)]">
                  You&apos;re a{" "}
                  <span className="text-[var(--accent)] italic">
                    {archetypeResult.name}
                  </span>
                  !
                </h1>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
                  {archetypeResult.description}
                </p>
              </div>

              {/* Signs */}
              <div className="bg-white rounded-2xl p-6 border border-[var(--border-color)] shadow-sm text-left">
                <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-3 text-center">
                  Signs you&apos;re this archetype
                </h2>
                <ul className="space-y-2">
                  {archetypeResult.signs.map((sign, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-[var(--text-secondary)]">
                      <span className="text-[var(--accent)] mt-0.5 shrink-0">✦</span>
                      {sign}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Reading DNA */}
              <div className="bg-[var(--accent)]/5 rounded-2xl p-6 border border-[var(--accent)]/20">
                <p className="text-xs font-semibold text-[var(--accent-dark)]/60 uppercase tracking-wider mb-1">
                  Your Reading DNA
                </p>
                <p className="font-serif text-lg sm:text-xl font-bold text-[var(--accent-dark)]">
                  {archetypeResult.dna}
                </p>
              </div>

              {/* Share section */}
              <div className="space-y-3">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Share your archetype
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={handleShare}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-md shadow-[var(--accent)]/20"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                    Share your archetype
                  </button>
                  <a
                    href={getTwitterShareUrl(archetypeResult.name, archetypeResult.emoji)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-white text-sm font-medium hover:bg-gray-800 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                    Share on X
                  </a>
                  <button
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-white px-5 py-2.5 text-[var(--text-secondary)] text-sm font-medium hover:border-[var(--accent)] hover:text-[var(--accent-dark)] transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    Copy link
                  </button>
                </div>
              </div>

              {/* CTA */}
              <div className="bg-white rounded-2xl p-6 border border-[var(--border-color)] shadow-sm space-y-4">
                <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                  Want to see what your TBR timeline really looks like?
                </h2>
                <Link
                  to="/onboarding"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--cta)] px-6 py-3 text-[var(--text-primary)] text-sm font-semibold hover:bg-[var(--cta-hover)] transition-colors shadow-md shadow-[var(--cta)]/20"
                >
                  Get your full reading analysis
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
                <p className="text-xs text-[var(--text-secondary)]/50">
                  No account needed for the quiz, but your reading life deserves a roadmap.
                </p>
              </div>

              {/* Email capture */}
              <div className="bg-gradient-to-br from-[var(--accent)]/5 to-white rounded-2xl p-6 border border-[var(--accent)]/20 text-center">
                <h2 className="font-serif text-base font-semibold text-[var(--text-primary)] mb-1">
                  Want more insights like this?
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                  Get early access to deeper analysis, personalized recommendations, and your full reading profile.
                </p>
                {emailStatus === "success" || emailStatus === "duplicate" ? (
                  <p className="text-[var(--accent-dark)] font-medium text-sm">{emailMessage}</p>
                ) : (
                  <form onSubmit={handleQuizEmailSubmit} className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
                    <input
                      type="email"
                      value={quizEmail}
                      onChange={(e) => setQuizEmail(e.target.value)}
                      placeholder="your@email.com"
                      required
                      className="flex-1 rounded-full border border-[var(--border-color)] bg-white px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={emailStatus === "loading"}
                      className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {emailStatus === "loading" ? "Sending..." : "Notify Me"}
                    </button>
                  </form>
                )}
                {emailStatus === "error" && (
                  <p className="text-red-500 text-xs mt-2">{emailMessage}</p>
                )}
              </div>

              {/* Retake */}
              <button
                onClick={() => {
                  setStep(0);
                  setSelectedGenres([]);
                  setChooseAnswer("");
                  setTimeAnswer("");
                  setLengthAnswer(-1);
                }}
                className="text-sm text-[var(--text-secondary)]/60 hover:text-[var(--text-secondary)] transition-colors underline underline-offset-4"
              >
                Retake the quiz
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation buttons */}
      {step >= 1 && step <= 4 && (
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-[var(--border-color)] bg-[var(--bg-primary)]">
          <div className="max-w-lg mx-auto flex items-center justify-between">
            <button
              onClick={goBack}
              className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-sm font-medium"
            >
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
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back
            </button>

            {/* Progress dots */}
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    s === step
                      ? "bg-[var(--accent)] w-5"
                      : s < step
                        ? "bg-[var(--accent)]/40"
                        : "bg-[var(--border-color)]"
                  }`}
                />
              ))}
            </div>

            {step < 4 ? (
              <button
                onClick={goNext}
                disabled={!canProceed()}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            ) : (
              <button
                onClick={goNext}
                disabled={!canProceed()}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                See my archetype ✨
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[var(--footer-bg)] text-white px-5 py-3 rounded-xl shadow-lg text-sm animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
}

// ── Question Card ──────────────────────────────────────────────────────

function QuestionCard({
  question,
  subtitle,
  children,
  direction,
}: {
  question: string;
  subtitle?: string;
  children: React.ReactNode;
  direction: "forward" | "back";
}) {
  return (
    <div
      className={`space-y-6 ${
        direction === "forward" ? "animate-slide-in-right" : "animate-slide-in-left"
      }`}
    >
      <div className="text-center">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight">
          {question}
        </h1>
        {subtitle && (
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{subtitle}</p>
        )}
      </div>
      <div>{children}</div>
    </div>
  );
}
