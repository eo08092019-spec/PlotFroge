import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/payment/success")({
  component: PaymentSuccess,
});

function PaymentSuccess() {
  return (
    <div className="min-h-dvh bg-[var(--bg-primary)] flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2">
            <span className="text-3xl">📖</span>
            <span className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              StoryCircle
            </span>
          </Link>
        </div>

        {/* Success card */}
        <div className="bg-[var(--bg-secondary)] rounded-2xl p-8 border border-[var(--border-color)] shadow-sm text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-4">
            Thank you for upgrading!
          </h1>
          <p className="text-[var(--text-secondary)] leading-relaxed mb-6">
            Your premium access is being activated. You'll receive a confirmation
            email shortly. If you don't see premium features within a few minutes,
            check your email or contact support.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3.5 text-white font-medium hover:bg-[var(--accent-dark)] transition-colors shadow-lg shadow-[var(--accent)]/25"
          >
            Go to StoryCircle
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

        {/* Footer */}
        <p className="mt-6 text-center text-sm text-[var(--text-muted)]">
          Questions?{" "}
          <a href="mailto:support@storycircle.app" className="text-[var(--accent)] hover:text-[var(--accent-dark)] underline transition-colors">
            Contact support
          </a>
        </p>
      </div>
    </div>
  );
}
