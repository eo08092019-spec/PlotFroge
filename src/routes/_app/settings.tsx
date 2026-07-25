import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { getPremiumStatus } from "~/lib/premium";
import { requestUpgrade } from "~/lib/admin-fns";

export const Route = createFileRoute("/_app/settings")({
  validateSearch: (search: Record<string, unknown>) => ({
    upgrade: search.upgrade === "true" || search.upgrade === true,
  }),
  component: Settings,
});

// ── Types ──────────────────────────────────────────────────────────────

type Theme = "library" | "midnight" | "garden" | "sunset";
type ShelfStyle = "classic" | "gallery" | "compact";

const THEMES: { value: Theme; label: string; description: string; emoji: string }[] = [
  { value: "library", label: "Quiet Library", description: "Blue-gray with warm gold accents", emoji: "📚" },
  { value: "midnight", label: "Midnight Library", description: "Dark navy with gold accents", emoji: "🌙" },
  { value: "garden", label: "Garden Reader", description: "Fresh mint and forest greens", emoji: "🌿" },
  { value: "sunset", label: "Sunset Pages", description: "Warm peach and coral tones", emoji: "🌅" },
];

const SHELF_STYLES: { value: ShelfStyle; label: string; description: string }[] = [
  { value: "classic", label: "Classic", description: "Standard grid layout" },
  { value: "gallery", label: "Gallery", description: "Larger covers, more visual" },
  { value: "compact", label: "Compact", description: "Dense list, information-rich" },
];

// ── Component ──────────────────────────────────────────────────────────

function Settings() {
  const { upgrade: showUpgrade } = Route.useSearch() as { upgrade?: boolean };
  const { user } = Route.useRouteContext() as {
    user: {
      id: string;
      email: string;
      username: string;
      displayName: string | null;
      readingSpeed: "slow" | "average" | "fast" | null;
      isPremium: boolean;
      premiumUntil: string | null;
    };
  };

  const [premiumStatus, setPremiumStatus] = useState<Awaited<ReturnType<typeof getPremiumStatus>> | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Theme + shelf state
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("storycircle-theme") as Theme) || "library";
    }
    return "library";
  });
  const [shelfStyle, setShelfStyle] = useState<ShelfStyle>(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("storycircle-shelf") as ShelfStyle) || "classic";
    }
    return "classic";
  });

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  // Load premium status
  useEffect(() => {
    getPremiumStatus().then((s) => {
      setPremiumStatus(s);
      setLoadingStatus(false);
    });
  }, []);

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("storycircle-theme", theme);
  }, [theme]);

  // Apply shelf style
  useEffect(() => {
    document.documentElement.setAttribute("data-shelf", shelfStyle);
    localStorage.setItem("storycircle-shelf", shelfStyle);
  }, [shelfStyle]);

  const isPremium = premiumStatus?.isPremium ?? user.isPremium;
  const premiumUntil = premiumStatus?.premiumUntil ?? user.premiumUntil;

  const handleSavePreferences = async () => {
    setSaving(true);
    // Simulate save delay
    await new Promise((r) => setTimeout(r, 400));
    setSaving(false);
    setSavedMsg("Preferences saved!");
    setTimeout(() => setSavedMsg(""), 2500);
  };

  return (
    <div className="space-y-8 max-w-2xl">
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div>
        <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">Settings</h1>
        <p className="mt-1 text-[var(--text-secondary)]">
          Manage your account, premium status, and app customization.
        </p>
      </div>

      {/* ── Account Section ─────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
        <div className="p-6">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
            Account
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            Your account details and reading preferences.
          </p>

          <div className="space-y-4">
            {/* Display name (read-only for now) */}
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={user.displayName || user.username}
                readOnly
                className="w-full px-4 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]/50 text-[var(--text-primary)]/60 cursor-not-allowed"
              />
            </div>

            {/* Email (read-only) */}
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={user.email}
                readOnly
                className="w-full px-4 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]/50 text-[var(--text-primary)]/60 cursor-not-allowed"
              />
            </div>

            {/* Username (read-only) */}
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={user.username}
                readOnly
                className="w-full px-4 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]/50 text-[var(--text-primary)]/60 cursor-not-allowed"
              />
            </div>

            {/* Reading speed */}
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Reading Speed
              </label>
              <select
                defaultValue={user.readingSpeed || "average"}
                className="w-full px-4 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
              >
                <option value="slow">🐢 Slow (20 pages/day)</option>
                <option value="average">🚶 Average (30 pages/day)</option>
                <option value="fast">🏃 Fast (50 pages/day)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ── Premium Section ─────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
        <div className="p-6">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
            {isPremium ? "✨ Premium" : "Premium"}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            {isPremium
              ? "You're a StoryCircle Premium member!"
              : "Unlock the full StoryCircle experience."}
          </p>

          {loadingStatus ? (
            <div className="animate-pulse text-[var(--text-secondary)]/60 text-sm py-4">
              Loading premium status...
            </div>
          ) : isPremium ? (
            /* Premium active state */
            <div className="bg-[var(--accent)]/10 border border-[var(--accent)]/30 rounded-xl p-5">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-3xl">✨</span>
                <div>
                  <p className="font-semibold text-[var(--accent-dark)] text-lg">Premium Member</p>
                  {premiumUntil && (
                    <p className="text-sm text-[var(--text-secondary)]">
                      Premium until{" "}
                      {new Date(premiumUntil).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  )}
                  {!premiumUntil && (
                    <p className="text-sm text-[var(--text-secondary)]">Lifetime access</p>
                  )}
                </div>
              </div>
              <button
                disabled
                className="mt-2 rounded-full border border-[var(--accent)]/40 text-[var(--accent-dark)] px-5 py-2.5 text-sm font-medium opacity-60 cursor-not-allowed"
              >
                Manage Subscription (coming soon)
              </button>
            </div>
          ) : (
            /* Free tier — upgrade CTA */
            <div
              className={`rounded-xl border-2 p-5 transition-colors ${
                showUpgrade
                  ? "border-[var(--accent)] bg-[var(--accent)]/5 animate-pulse-once"
                  : "border-[var(--border-color)]"
              }`}
            >
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-3">
                Upgrade to Premium
              </h3>

              {/* Pricing */}
              <div className="flex gap-4 mb-5">
                <div className="flex-1 rounded-xl border border-[var(--border-color)] p-4 text-center bg-[var(--bg-primary)]/50">
                  <p className="text-sm text-[var(--text-secondary)]">Monthly</p>
                  <p className="text-2xl font-bold text-[var(--text-primary)] mt-1">$4.99</p>
                  <p className="text-xs text-[var(--text-secondary)]/60">per month</p>
                </div>
                <div className="flex-1 rounded-xl border-2 border-[var(--accent)] p-4 text-center bg-[var(--accent)]/5 relative">
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[var(--accent)] text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                    SAVE 33%
                  </span>
                  <p className="text-sm text-[var(--text-secondary)]">Yearly</p>
                  <p className="text-2xl font-bold text-[var(--text-primary)] mt-1">$39.99</p>
                  <p className="text-xs text-[var(--text-secondary)]/60">per year ($3.33/mo)</p>
                </div>
              </div>

              {/* Upgrade buttons */}
              <div className="flex gap-3 mb-3">
                <button
                  onClick={async () => {
                    await requestUpgrade({ data: { email: user.email, product: "monthly" } });
                    window.location.href = "https://buy.stripe.com/fZudR99C8dnA1ks4lGa7C00";
                  }}
                  className="flex-1 rounded-full bg-[var(--accent)] text-white px-6 py-3 text-sm font-semibold hover:bg-[var(--accent-dark)] transition-colors"
                >
                  Monthly
                </button>
                <button
                  onClick={async () => {
                    await requestUpgrade({ data: { email: user.email, product: "yearly" } });
                    window.location.href = "https://buy.stripe.com/eVq6oH4hO83g7IQaK4a7C01";
                  }}
                  className="flex-1 rounded-full bg-[var(--cta)] text-[var(--text-primary)] px-6 py-3 text-sm font-semibold hover:bg-[var(--cta-hover)] transition-colors"
                >
                  Yearly
                </button>
              </div>
              <p className="text-xs text-center text-[var(--text-secondary)]/60">
                After payment, your premium access will be activated shortly.
                You&apos;ll receive a confirmation email from Stripe.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Feature Comparison ──────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
        <div className="p-6">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
            Feature Comparison
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            What you get with each plan.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)]">
                  <th className="text-left py-3 pr-4 font-medium text-[var(--text-primary)]">Feature</th>
                  <th className="text-center py-3 px-4 font-medium text-[var(--text-primary)]">Free</th>
                  <th className="text-center py-3 pl-4 font-medium text-[var(--accent-dark)]">Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark">
                {[
                  { feature: "TBR Analysis", free: "✅", premium: "✅" },
                  { feature: "Archetype Assignment", free: "✅", premium: "✅" },
                  { feature: "Goodreads Import", free: "✅", premium: "✅" },
                  { feature: "Library Search", free: "5/day", premium: "Unlimited" },
                  { feature: "Follow Readers", free: "10 max", premium: "Unlimited" },
                  { feature: "Theme Customization", free: "1 theme", premium: "4 themes" },
                  { feature: "Shelf Styling", free: "Classic", premium: "3 styles" },
                  { feature: "Archetype Insights", free: "Basic", premium: "Deep + Chats" },
                  { feature: "Profile Badge", free: "—", premium: "✨ Badge" },
                ].map((row) => (
                  <tr key={row.feature} className="hover:bg-[var(--bg-primary)]/30 transition-colors">
                    <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">{row.feature}</td>
                    <td className="py-3 px-4 text-center text-[var(--text-secondary)]">{row.free}</td>
                    <td className="py-3 pl-4 text-center text-[var(--accent-dark)] font-medium">
                      {row.premium}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── App Customization ───────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
        <div className="p-6">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
            App Customization
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            Personalize your StoryCircle experience.
          </p>

          {/* Theme Picker */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
              🎨 Theme
              {!isPremium && (
                <span className="ml-2 inline-flex items-center gap-1 text-xs text-[var(--cta-hover)] bg-[var(--cta)]/10 px-2 py-0.5 rounded-full">
                  🔒 Premium
                </span>
              )}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {THEMES.map((t) => {
                const locked = !isPremium && t.value !== "library";
                return (
                  <button
                    key={t.value}
                    disabled={locked}
                    onClick={() => setTheme(t.value)}
                    className={`relative text-left p-4 rounded-xl border-2 transition-all ${
                      locked
                        ? "border-[var(--border-color)] bg-[var(--bg-primary)]/30 opacity-60 cursor-not-allowed"
                        : theme === t.value
                          ? "border-[var(--accent)] bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]/30"
                          : "border-[var(--border-color)] hover:border-[var(--accent)]/50 bg-white"
                    }`}
                  >
                    {locked && (
                      <span className="absolute top-2 right-2 text-xs">🔒</span>
                    )}
                    <span className="text-xl mb-1 block">{t.emoji}</span>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{t.label}</p>
                    <p className="text-xs text-[var(--text-secondary)]/60 mt-0.5">{t.description}</p>
                    {theme === t.value && !locked && (
                      <span className="absolute top-2 right-2 text-xs bg-[var(--accent)] text-white rounded-full w-5 h-5 flex items-center justify-center">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shelf Styling */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
              📚 Shelf Styling
              {!isPremium && (
                <span className="ml-2 inline-flex items-center gap-1 text-xs text-[var(--cta-hover)] bg-[var(--cta)]/10 px-2 py-0.5 rounded-full">
                  🔒 Premium
                </span>
              )}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {SHELF_STYLES.map((s) => {
                const locked = !isPremium && s.value !== "classic";
                return (
                  <button
                    key={s.value}
                    disabled={locked}
                    onClick={() => setShelfStyle(s.value)}
                    className={`text-center p-4 rounded-xl border-2 transition-all ${
                      locked
                        ? "border-[var(--border-color)] bg-[var(--bg-primary)]/30 opacity-60 cursor-not-allowed"
                        : shelfStyle === s.value
                          ? "border-[var(--accent)] bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]/30"
                          : "border-[var(--border-color)] hover:border-[var(--accent)]/50 bg-white"
                    }`}
                  >
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {locked && "🔒 "}{s.label}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]/60 mt-0.5">{s.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Save button */}
          <div className="mt-6 pt-4 border-t border-[var(--border-color)] flex items-center gap-3">
            <button
              onClick={handleSavePreferences}
              disabled={saving}
              className="rounded-full bg-[var(--accent)] text-white px-6 py-2.5 text-sm font-medium hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Preferences"}
            </button>
            {savedMsg && (
              <span className="text-sm text-[var(--accent-dark)] animate-fade-in">{savedMsg}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
