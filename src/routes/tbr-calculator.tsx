import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo, useCallback } from "react";
import { subscribe } from "~/lib/subscriber-fns";

export const Route = createFileRoute("/tbr-calculator")({
  component: TBRCalculator,
});

const SHARE_URL = "https://storycircle.app/tbr-calculator";

const SPEED_PRESETS = [
  { label: "Slow", value: 20, desc: "~20 pages/day" },
  { label: "Average", value: 30, desc: "~30 pages/day" },
  { label: "Fast", value: 50, desc: "~50 pages/day" },
] as const;

const LENGTH_PRESETS = [
  { label: "Short", value: 250, desc: "~250 pages" },
  { label: "Standard", value: 350, desc: "~350 pages" },
  { label: "Long", value: 500, desc: "~500 pages" },
] as const;

const HP_SERIES_PAGES = 4224; // Total pages across all 7 Harry Potter books

function getShareText(months: number): string {
  return `My TBR will take ${months} month${months !== 1 ? "s" : ""} to finish. How long will yours take? ${SHARE_URL}`;
}

export default function TBRCalculator() {
  const [step, setStep] = useState(1);
  const [bookCount, setBookCount] = useState<number>(50);
  const [speedPreset, setSpeedPreset] = useState<number | null>(1); // index into SPEED_PRESETS
  const [customSpeed, setCustomSpeed] = useState<number>(30);
  const [lengthPreset, setLengthPreset] = useState<number | null>(1); // index into LENGTH_PRESETS
  const [customLength, setCustomLength] = useState<number>(350);

  // Email capture state
  const [email, setEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState<"idle" | "loading" | "success" | "duplicate" | "error">("idle");
  const [emailMessage, setEmailMessage] = useState("");

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const readingSpeed = speedPreset !== null ? SPEED_PRESETS[speedPreset].value : customSpeed;
  const avgBookLength = lengthPreset !== null ? LENGTH_PRESETS[lengthPreset].value : customLength;

  const results = useMemo(() => {
    if (step < 4) return null;
    const totalPages = bookCount * avgBookLength;
    const days = Math.round(totalPages / readingSpeed);
    const weeks = Math.round(days / 7);
    const months = Math.round(days / 30.44);
    const hpTimes = Math.round((totalPages / HP_SERIES_PAGES) * 10) / 10;
    const yearFraction = Math.min(1, months / 12);
    return { totalPages, days, weeks, months, hpTimes, yearFraction };
  }, [step, bookCount, avgBookLength, readingSpeed]);

  const goNext = () => setStep((s) => Math.min(4, s + 1));
  const goBack = () => setStep((s) => Math.max(1, s - 1));

  const canProceed = () => {
    switch (step) {
      case 1: return bookCount >= 1 && bookCount <= 5000;
      case 2: return speedPreset !== null || customSpeed > 0;
      case 3: return lengthPreset !== null || customLength > 0;
      default: return true;
    }
  };

  const handleShare = async () => {
    if (!results) return;
    const text = getShareText(results.months);
    if (navigator.share) {
      try {
        await navigator.share({ title: "TBR Calculator", text, url: SHARE_URL });
      } catch { /* cancelled */ }
    } else {
      try {
        await navigator.clipboard.writeText(text);
        showToast("Copied to clipboard!");
      } catch {
        showToast(text);
      }
    }
  };

  const getTwitterShareUrl = () => {
    if (!results) return "#";
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(getShareText(results.months))}`;
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setEmailStatus("loading");
    try {
      const result = await subscribe({ email: email.trim(), source: "tbr_calculator" });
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
        {step < 4 && (
          <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Step {step} of 3
          </div>
        )}
      </div>

      {/* Progress bar */}
      {step < 4 && (
        <div className="h-1 bg-[var(--bg-tertiary)]">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-500 ease-out"
            style={{ width: `${((step - 1) / 3) * 100}%` }}
          />
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-lg">
          {/* Step 1: Book count */}
          {step === 1 && (
            <div className="text-center space-y-8 animate-fade-in">
              <div className="text-6xl sm:text-7xl">📚</div>
              <div>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight">
                  How many books are in your TBR?
                </h1>
                <p className="mt-3 text-[var(--text-secondary)]">
                  Be honest — we won&apos;t judge. (Well, maybe a little.)
                </p>
              </div>
              <div className="max-w-xs mx-auto">
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={bookCount}
                  onChange={(e) => setBookCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full text-center text-4xl sm:text-5xl font-serif font-bold text-[var(--accent-dark)] bg-white border-2 border-[var(--accent)]/30 rounded-2xl px-4 py-6 focus:outline-none focus:border-[var(--accent)] transition-colors"
                />
                <div className="flex justify-between mt-2 text-xs text-[var(--text-secondary)]/60">
                  <span>1</span>
                  <span>books</span>
                  <span>5,000</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5000}
                  value={Math.min(bookCount, 5000)}
                  onChange={(e) => setBookCount(parseInt(e.target.value))}
                  className="w-full mt-2 accent-[var(--accent)]"
                />
              </div>
            </div>
          )}

          {/* Step 2: Reading speed */}
          {step === 2 && (
            <div className="space-y-8 animate-fade-in">
              <div className="text-center">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight">
                  How fast do you read?
                </h1>
                <p className="mt-2 text-[var(--text-secondary)]">Pick the closest match</p>
              </div>
              <div className="space-y-3">
                {SPEED_PRESETS.map((preset, i) => (
                  <button
                    key={i}
                    onClick={() => { setSpeedPreset(i); setCustomSpeed(preset.value); }}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      speedPreset === i
                        ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                        : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                    }`}
                  >
                    <span className="font-semibold">{preset.label}</span>
                    <span className="ml-2 text-sm opacity-60">{preset.desc}</span>
                  </button>
                ))}
                <button
                  onClick={() => { setSpeedPreset(null); }}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    speedPreset === null
                      ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                      : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <span className="font-semibold">I know my speed</span>
                  {speedPreset === null && (
                    <div className="mt-2">
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={customSpeed}
                        onChange={(e) => setCustomSpeed(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-24 text-center text-lg font-bold bg-white border border-[var(--accent)]/30 rounded-lg px-3 py-2 focus:outline-none focus:border-[var(--accent)]"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="ml-2 text-sm opacity-60">pages/day</span>
                    </div>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Average book length */}
          {step === 3 && (
            <div className="space-y-8 animate-fade-in">
              <div className="text-center">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight">
                  Average book length?
                </h1>
                <p className="mt-2 text-[var(--text-secondary)]">What&apos;s the typical size of books in your TBR?</p>
              </div>
              <div className="space-y-3">
                {LENGTH_PRESETS.map((preset, i) => (
                  <button
                    key={i}
                    onClick={() => { setLengthPreset(i); setCustomLength(preset.value); }}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      lengthPreset === i
                        ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                        : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                    }`}
                  >
                    <span className="font-semibold">{preset.label}</span>
                    <span className="ml-2 text-sm opacity-60">{preset.desc}</span>
                  </button>
                ))}
                <button
                  onClick={() => { setLengthPreset(null); }}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    lengthPreset === null
                      ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent-dark)]"
                      : "border-[var(--border-color)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <span className="font-semibold">Custom length</span>
                  {lengthPreset === null && (
                    <div className="mt-2">
                      <input
                        type="number"
                        min={50}
                        max={2000}
                        value={customLength}
                        onChange={(e) => setCustomLength(Math.max(50, parseInt(e.target.value) || 50))}
                        className="w-24 text-center text-lg font-bold bg-white border border-[var(--accent)]/30 rounded-lg px-3 py-2 focus:outline-none focus:border-[var(--accent)]"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="ml-2 text-sm opacity-60">pages</span>
                    </div>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Results */}
          {step === 4 && results && (
            <div className="space-y-6 animate-fade-in">
              <div className="text-center space-y-3">
                <div className="text-5xl sm:text-6xl">⏱️</div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                  Your TBR will take approximately{" "}
                  <span className="text-[var(--accent)] italic">{results.months} month{results.months !== 1 ? "s" : ""}</span>{" "}
                  to finish
                </h1>
              </div>

              {/* Progress bar of a year */}
              <div className="bg-white rounded-2xl p-6 border border-[var(--border-color)] shadow-sm">
                <div className="flex justify-between text-sm text-[var(--text-secondary)] mb-2">
                  <span>0 months</span>
                  <span>12 months</span>
                </div>
                <div className="h-4 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-light)] rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${results.yearFraction * 100}%` }}
                  />
                </div>
                <p className="text-center text-sm text-[var(--text-secondary)] mt-2">
                  {results.yearFraction >= 1
                    ? "That's over a year of reading! 📅"
                    : `That's ${Math.round(results.yearFraction * 100)}% of a year`}
                </p>
              </div>

              {/* Breakdown */}
              <div className="bg-white rounded-2xl p-6 border border-[var(--border-color)] shadow-sm">
                <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-3 text-center">
                  The math
                </h2>
                <div className="space-y-2 text-sm text-[var(--text-secondary)]">
                  <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
                    <span>{bookCount} books × {avgBookLength} pages</span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">{results.totalPages.toLocaleString()} total pages</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
                    <span>÷ {readingSpeed} pages/day</span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">{results.days.toLocaleString()} days</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>=</span>
                    <span className="font-mono font-bold text-[var(--accent-dark)]">{results.months} month{results.months !== 1 ? "s" : ""}</span>
                  </div>
                </div>
              </div>

              {/* Fun stats */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="bg-gradient-to-br from-[var(--accent)]/10 to-white rounded-xl p-4 border border-[var(--accent)]/20 text-center">
                  <p className="text-2xl mb-1">📖</p>
                  <p className="text-xs text-[var(--text-secondary)]">That&apos;s</p>
                  <p className="text-xl font-bold text-[var(--accent-dark)]">{results.weeks} weeks</p>
                  <p className="text-xs text-[var(--text-secondary)]">of non-stop reading</p>
                </div>
                <div className="bg-gradient-to-br from-[var(--cta)]/20 to-white rounded-xl p-4 border border-[var(--cta)]/30 text-center">
                  <p className="text-2xl mb-1">⚡</p>
                  <p className="text-xs text-[var(--text-secondary)]">You could read</p>
                  <p className="text-xl font-bold text-[var(--accent-dark)]">Harry Potter × {results.hpTimes}</p>
                  <p className="text-xs text-[var(--text-secondary)]">in that time</p>
                </div>
              </div>

              {/* Share section */}
              <div className="space-y-3">
                <p className="text-sm font-semibold text-[var(--text-primary)] text-center">
                  Share your result
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={handleShare}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-md shadow-[var(--accent)]/20"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                    Share
                  </button>
                  <a
                    href={getTwitterShareUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-white text-sm font-medium hover:bg-gray-800 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                    Share on X
                  </a>
                </div>
              </div>

              {/* Email capture */}
              <div className="bg-gradient-to-br from-[var(--accent)]/5 to-white rounded-2xl p-6 border border-[var(--accent)]/20 text-center">
                <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
                  Get your full personalized reading analysis
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                  Sign up for early access to personalized TBR analysis and reading archetype insights.
                </p>
                {emailStatus === "success" || emailStatus === "duplicate" ? (
                  <div className="text-center">
                    <p className="text-[var(--accent-dark)] font-medium text-sm">{emailMessage}</p>
                  </div>
                ) : (
                  <form onSubmit={handleEmailSubmit} className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      required
                      className="flex-1 rounded-full border border-[var(--border-color)] bg-white px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={emailStatus === "loading"}
                      className="rounded-full bg-[var(--accent)] px-6 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {emailStatus === "loading" ? "Sending..." : "Notify Me"}
                    </button>
                  </form>
                )}
                {emailStatus === "error" && (
                  <p className="text-red-500 text-xs mt-2">{emailMessage}</p>
                )}
              </div>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-center">
                <Link
                  to="/quiz"
                  className="text-sm text-[var(--accent-dark)] font-medium hover:text-[var(--accent)] transition-colors underline underline-offset-4"
                >
                  What&apos;s your reading archetype? →
                </Link>
                <Link
                  to="/onboarding"
                  className="text-sm text-[var(--accent-dark)] font-medium hover:text-[var(--accent)] transition-colors underline underline-offset-4"
                >
                  Get personalized analysis →
                </Link>
              </div>

              {/* Recalculate */}
              <div className="text-center">
                <button
                  onClick={() => setStep(1)}
                  className="text-sm text-[var(--text-secondary)]/60 hover:text-[var(--text-secondary)] transition-colors underline underline-offset-4"
                >
                  Recalculate
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom nav */}
      {step >= 1 && step <= 3 && (
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-[var(--border-color)] bg-[var(--bg-primary)]">
          <div className="max-w-lg mx-auto flex items-center justify-between">
            {step > 1 ? (
              <button
                onClick={goBack}
                className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
            ) : (
              <div />
            )}
            <button
              onClick={goNext}
              disabled={!canProceed()}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 text-white text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {step === 3 ? "Calculate my TBR ✨" : "Next"}
            </button>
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
