import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { signUp } from "~/lib/auth-fns";
import { computeQuizArchetypeName } from "~/lib/archetypes";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

const TOTAL_STEPS = 4;

const GENRES = [
  "Fantasy",
  "Science Fiction",
  "Romance",
  "Mystery/Thriller",
  "Literary Fiction",
  "Historical Fiction",
  "Horror",
  "Non-Fiction",
  "Memoir",
  "Young Adult",
  "Graphic Novels",
  "Poetry",
];

const ARCHETYPE_RESULTS = [
  {
    title: "The Compulsive World-Builder",
    emoji: "🌍",
    description:
      "You live for immersive worlds and epic sagas. Series are your love language, and you're not afraid of a 500-page commitment.",
  },
  {
    title: "The Mood Reader",
    emoji: "🌊",
    description:
      "You follow your reading whims wherever they lead. Your TBR is delightfully chaotic, and that's exactly how you like it.",
  },
  {
    title: "The Completionist",
    emoji: "✅",
    description:
      "You finish what you start — every series, every author backlog. Your reading life is beautifully organized.",
  },
  {
    title: "The Genre Devotee",
    emoji: "🔍",
    description:
      "You know what you love and you're not apologizing. Your favorite genres are your home, and you decorate them well.",
  },
  {
    title: "The Night Owl Reader",
    emoji: "🦉",
    description:
      "The quiet hours are your reading hours. You gravitate toward atmospheric, introspective books that match the stillness.",
  },
  {
    title: "The Armchair Adventurer",
    emoji: "🧳",
    description:
      "Every book is a plane ticket. You read to explore the world — different cultures, landscapes, and ways of life.",
  },
];

function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [goodreadsUsername, setGoodreadsUsername] = useState("");
  const [booksPerYear, setBooksPerYear] = useState("20-30");
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [readingSpeed, setReadingSpeed] = useState("moderate");
  // Compute archetype from quiz answers (not random!)
  const archetype = useMemo(() => {
    const bpyNum =
      booksPerYear === "10-20"
        ? 15
        : booksPerYear === "20-30"
          ? 25
          : booksPerYear === "30-50"
            ? 40
            : booksPerYear === "50+"
              ? 60
              : booksPerYear === "100+"
                ? 100
                : null;
    const archetypeName = computeQuizArchetypeName(
      selectedGenres,
      readingSpeed,
      bpyNum,
    );
    return (
      ARCHETYPE_RESULTS.find((a) => a.title === archetypeName) ??
      ARCHETYPE_RESULTS[0]
    );
  }, [selectedGenres, readingSpeed, booksPerYear]);

  // Sign-up fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [signUpError, setSignUpError] = useState("");
  const [signingUp, setSigningUp] = useState(false);

  const toggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre],
    );
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return true;
      case 2:
        return true;
      case 3:
        return selectedGenres.length > 0;
      default:
        return true;
    }
  };

  const handleFinish = async () => {
    setSignUpError("");

    // Validate sign-up fields
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      setSignUpError("Please provide a valid email address.");
      return;
    }
    if (password.length < 8) {
      setSignUpError("Password must be at least 8 characters.");
      return;
    }
    if (!username.trim() || username.trim().length < 2) {
      setSignUpError("Username must be at least 2 characters.");
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(username.trim())) {
      setSignUpError(
        "Username can only contain letters, numbers, hyphens, and underscores.",
      );
      return;
    }

    setSigningUp(true);

    try {
      // Parse books per year: take the lower bound
      const bpy =
        booksPerYear === "10-20"
          ? 15
          : booksPerYear === "20-30"
            ? 25
            : booksPerYear === "30-50"
              ? 40
              : booksPerYear === "50+"
                ? 60
                : booksPerYear === "100+"
                  ? 100
                  : null;

      await signUp({
        data: {
          email: email.trim(),
          password,
          username: username.trim(),
          readingSpeed,
          booksPerYear: bpy ?? undefined,
          archetypeName: archetype.title,
        },
      });

      navigate({ to: "/dashboard" });
    } catch (err) {
      setSignUpError(
        err instanceof Error ? err.message : "Failed to create account.",
      );
    } finally {
      setSigningUp(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-primary)] flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)]">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-2xl">📖</span>
          <span className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            StoryCircle
          </span>
        </Link>
        <div className="text-sm text-[var(--text-secondary)]">
          Step {step} of {TOTAL_STEPS}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-[var(--bg-primary)]-dark">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-500 ease-out"
          style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
        />
      </div>

      {/* Step content */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-lg">
          {/* Step 1: Connect Goodreads */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-5xl mb-4">📥</div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                  Connect your books
                </h1>
                <p className="mt-2 text-[var(--text-secondary)]">
                  We&apos;ll pull in your reading history from Goodreads to build
                  your personalized profile. You can skip this and add books
                  manually later.
                </p>
              </div>

              <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                    Goodreads username
                  </label>
                  <input
                    type="text"
                    value={goodreadsUsername}
                    onChange={(e) => setGoodreadsUsername(e.target.value)}
                    placeholder="e.g. jane_reader42"
                    className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                  />
                </div>

                <div className="text-center text-sm text-[var(--text-secondary)]">or</div>

                <div className="border-2 border-dashed border-[var(--border-color)] rounded-xl p-8 text-center hover:border-[var(--accent)] transition-colors cursor-pointer">
                  <div className="text-3xl mb-2">📁</div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Upload your Goodreads CSV export
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]/60 mt-1">
                    Export from Goodreads → My Books → Import/Export
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Set up TBR */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-5xl mb-4">📋</div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                  Set up your TBR
                </h1>
                <p className="mt-2 text-[var(--text-secondary)]">
                  Your To-Be-Read list is the heart of StoryCircle. Add books
                  you&apos;ve been meaning to read, and we&apos;ll help you
                  prioritize.
                </p>
              </div>

              <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                    Add a book to your TBR
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Search by title or author..."
                      className="flex-1 px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                    />
                    <button className="rounded-lg bg-[var(--accent)] px-4 py-3 text-white font-medium hover:bg-[var(--accent-dark)] transition-colors shrink-0">
                      Add
                    </button>
                  </div>
                </div>

                <div className="text-center py-8 text-[var(--text-secondary)]/60">
                  <p className="text-sm">
                    No books added yet — you can always add them later.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Reading habits */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-5xl mb-4">📊</div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                  Your reading habits
                </h1>
                <p className="mt-2 text-[var(--text-secondary)]">
                  Tell us about how you read so we can tailor your experience.
                </p>
              </div>

              <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm space-y-6">
                {/* Books per year */}
                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                    How many books do you read per year?
                  </label>
                  <select
                    value={booksPerYear}
                    onChange={(e) => setBooksPerYear(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                  >
                    <option value="10-20">10–20 books</option>
                    <option value="20-30">20–30 books</option>
                    <option value="30-50">30–50 books</option>
                    <option value="50+">50+ books</option>
                    <option value="100+">100+ books (you&apos;re a machine!)</option>
                  </select>
                </div>

                {/* Reading speed */}
                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                    How fast do you read?
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        value: "slow",
                        label: "🐢 Slow & steady",
                        desc: "I savor every word",
                      },
                      {
                        value: "moderate",
                        label: "📖 Moderate",
                        desc: "A book a week or two",
                      },
                      {
                        value: "fast",
                        label: "🚀 Speed reader",
                        desc: "I devour books",
                      },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setReadingSpeed(opt.value)}
                        className={`p-4 rounded-xl border text-center transition-colors ${
                          readingSpeed === opt.value
                            ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                            : "border-[var(--border-color)] hover:border-[var(--accent)]/50 text-[var(--text-secondary)]"
                        }`}
                      >
                        <div className="text-sm font-medium">{opt.label}</div>
                        <div className="text-xs mt-1 opacity-70">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Favorite genres */}
                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                    Pick your favorite genres{" "}
                    <span className="text-[var(--cta)]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {GENRES.map((genre) => (
                      <button
                        key={genre}
                        onClick={() => toggleGenre(genre)}
                        className={`px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${
                          selectedGenres.includes(genre)
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--bg-primary)]-dark text-[var(--text-secondary)] hover:bg-[var(--accent)]/20"
                        }`}
                      >
                        {genre}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Archetype reveal + Account creation */}
          {step === 4 && (
            <div className="space-y-6 text-center">
              <div className="text-6xl mb-4">{archetype.emoji}</div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                You are{" "}
                <span className="text-[var(--accent)] italic">{archetype.title}</span>
              </h1>
              <p className="text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
                {archetype.description}
              </p>

              {/* Account creation form */}
              <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm text-left">
                <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4 text-center">
                  Create your account
                </h3>

                {signUpError && (
                  <div className="bg-[var(--cta)]/10 border border-[var(--cta)]/30 rounded-lg px-4 py-3 text-sm text-[var(--cta-hover)] mb-4">
                    {signUpError}
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="bookworm42"
                      className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full px-4 py-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/40 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
                <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-3">
                  What&apos;s next?
                </h3>
                <ul className="text-left text-sm text-[var(--text-secondary)] space-y-2 max-w-xs mx-auto">
                  <li className="flex items-start gap-2">
                    <span className="text-[var(--accent)] mt-0.5">✦</span>
                    We&apos;ll analyze your reading patterns
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[var(--accent)] mt-0.5">✦</span>
                    Build your personalized TBR roadmap
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[var(--accent)] mt-0.5">✦</span>
                    Connect you with your reading circle
                  </li>
                </ul>
              </div>

              <button
                onClick={handleFinish}
                disabled={signingUp}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3.5 text-white font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-lg shadow-[var(--accent)]/25 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {signingUp ? "Creating your account..." : "Enter StoryCircle"}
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
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation buttons */}
      <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--bg-primary)]">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          {step > 1 ? (
            <button
              onClick={() => setStep((s) => s - 1)}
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
          ) : (
            <div />
          )}

          {step < TOTAL_STEPS ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={!canProceed()}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Continue
            </button>
          ) : null}

          {step === 1 && (
            <button
              onClick={() => setStep(2)}
              className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              Skip for now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
