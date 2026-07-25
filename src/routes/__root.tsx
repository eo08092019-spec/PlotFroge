import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

import appCss from "~/styles/app.css?url";

const SITE_URL = "https://storycircle.app";
const SITE_NAME = "StoryCircle";
const DEFAULT_TITLE = "StoryCircle — Turn your TBR into a reading roadmap";
const DEFAULT_DESCRIPTION =
  "Discover your reading archetype, get personalized TBR analysis, and connect with kindred book souls. Turn your scattered reading life into a smart reading roadmap.";
const OG_IMAGE = `${SITE_URL}/og?type=quiz`;

// Archetype meta lookup for OG images and SEO
const ARCHETYPE_SEO: Record<string, { name: string; emoji: string; title: string; description: string }> = {
  "compulsive-world-builder": {
    name: "The Compulsive World-Builder",
    emoji: "🌍",
    title: "StoryCircle — The Compulsive World-Builder Reading Archetype",
    description: "You don't just read books — you inhabit them. Discover if you're a Compulsive World-Builder, the reader drawn to richly constructed worlds and epic sagas.",
  },
  "mood-reader": {
    name: "The Mood Reader",
    emoji: "🌊",
    title: "StoryCircle — The Mood Reader Reading Archetype",
    description: "Do you follow your reading whims wherever they lead? Discover if you're a Mood Reader — the reader whose TBR is beautifully chaotic and guided by emotion.",
  },
  completionist: {
    name: "The Completionist",
    emoji: "✅",
    title: "StoryCircle — The Completionist Reading Archetype",
    description: "Do you finish every book and series you start? Discover if you're a Completionist — the reader with an unbreakable reading discipline.",
  },
  "genre-devotee": {
    name: "The Genre Devotee",
    emoji: "🔍",
    title: "StoryCircle — The Genre Devotee Reading Archetype",
    description: "Do you go deep in just 2–3 genres? Discover if you're a Genre Devotee — the reader who knows exactly what they love.",
  },
  "night-owl-reader": {
    name: "The Night Owl Reader",
    emoji: "🦉",
    title: "StoryCircle — The Night Owl Reader Reading Archetype",
    description: "Do you come alive when the world sleeps? Discover if you're a Night Owl Reader — the reader who thrives on atmospheric, dark books.",
  },
  "armchair-adventurer": {
    name: "The Armchair Adventurer",
    emoji: "🧳",
    title: "StoryCircle — The Armchair Adventurer Reading Archetype",
    description: "Do you read to travel without leaving your chair? Discover if you're an Armchair Adventurer — the reader whose bookshelf is a passport.",
  },
};

function getArchetypeMeta(slug: string) {
  return ARCHETYPE_SEO[slug] || null;
}

function getOgImage(pathname: string): string {
  if (pathname.startsWith("/quiz")) return `${SITE_URL}/og?type=quiz`;
  if (pathname.startsWith("/tbr-calculator")) return `${SITE_URL}/og?type=tbr`;
  if (pathname.startsWith("/archetypes/")) {
    // Extract slug from path and map to archetype data for per-archetype OG
    const slug = pathname.replace("/archetypes/", "").split("/")[0];
    const archetypeMeta = getArchetypeMeta(slug);
    if (archetypeMeta) {
      return `${SITE_URL}/og?type=archetype&name=${encodeURIComponent(archetypeMeta.name)}&emoji=${encodeURIComponent(archetypeMeta.emoji)}`;
    }
    return `${SITE_URL}/og?type=quiz`;
  }
  return OG_IMAGE;
}

// Map of route prefixes to page names for dynamic titles
const ROUTE_TITLES: Record<string, string> = {
  "/login": "Login",
  "/onboarding": "Get Started",
  "/payment/success": "Payment Confirmed",
  "/quiz": "What's Your Reading Archetype?",
  "/tbr-calculator": "TBR Calculator — How Long Will Your Reading List Take?",
  "/dashboard": "Dashboard",
  "/tbr": "My TBR",
  "/library": "My Library",
  "/reading-style": "Reading Style",
  "/circle": "Circle",
  "/settings": "Settings",
};

function getPageTitle(pathname: string): string {
  // Archetype pages
  if (pathname.startsWith("/archetypes/")) {
    const slug = pathname.replace("/archetypes/", "").split("/")[0];
    const meta = getArchetypeMeta(slug);
    if (meta) return meta.title;
  }
  // Exact match first
  if (ROUTE_TITLES[pathname]) {
    return `StoryCircle — ${ROUTE_TITLES[pathname]}`;
  }
  // Prefix match for nested routes (e.g., /shared-tbr/xyz)
  for (const [prefix, name] of Object.entries(ROUTE_TITLES)) {
    if (pathname.startsWith(prefix + "/")) {
      return `StoryCircle — ${name}`;
    }
  }
  // Home page
  if (pathname === "/") return DEFAULT_TITLE;
  return DEFAULT_TITLE;
}

export const Route = createRootRoute({
  head: ({ matches }: { matches: any[] }) => {
    // Determine current pathname from the last match's routeId or pathname
    let pathname = "/";
    if (matches && matches.length > 0) {
      const lastMatch = matches[matches.length - 1];
      pathname = lastMatch.pathname || "/";
    }
    const ogImage = getOgImage(pathname);
    const pageTitle = getPageTitle(pathname);
    const isArchetype = pathname.startsWith("/archetypes/");
    let pageDesc = DEFAULT_DESCRIPTION;
    if (isArchetype) {
      const slug = pathname.replace("/archetypes/", "").split("/")[0];
      const meta = getArchetypeMeta(slug);
      if (meta) pageDesc = meta.description;
    }

    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: pageTitle },
        { name: "description", content: pageDesc },
        // Open Graph
        { property: "og:title", content: pageTitle },
        { property: "og:description", content: pageDesc },
        { property: "og:image", content: ogImage },
        { property: "og:type", content: "website" },
        { property: "og:url", content: pathname === "/" ? SITE_URL : `${SITE_URL}${pathname}` },
        { property: "og:site_name", content: SITE_NAME },
        // Twitter Card
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: pageTitle },
        { name: "twitter:description", content: pageDesc },
        { name: "twitter:image", content: ogImage },
        // Canonical & robots
        { rel: "canonical", href: pathname === "/" ? SITE_URL : `${SITE_URL}${pathname}` },
        { name: "robots", content: "index, follow" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        {
          rel: "preconnect",
          href: "https://fonts.googleapis.com",
        },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossOrigin: "anonymous",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=swap",
        },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-primary)]">
      <div className="text-center">
        <h1 className="font-serif text-6xl text-[var(--accent)]">404</h1>
        <p className="mt-4 text-[var(--text-secondary)]">This page has wandered off the shelf.</p>
        <a
          href="/"
          className="mt-6 inline-block rounded-full bg-[var(--accent)] px-6 py-2 text-[var(--footer-text)] hover:bg-[var(--accent-dark)] transition-colors"
        >
          Return home
        </a>
      </div>
    </div>
  ),
  component: RootComponent,
});

function RootComponent() {
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;

  useEffect(() => {
    document.title = getPageTitle(pathname);
  }, [pathname]);

  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script async src="https://plausible.io/js/pa-2F0xU05Z3_hXaB2UgzmCe.js"></script>
        <script>
          {`window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()`}
        </script>
      </head>
      <body>
        {children}
        <Scripts />
        <script
          dangerouslySetInnerHTML={{
            __html: `
(function() {
  if (typeof window === 'undefined' || !window.Capacitor) return;
  const { App } = window.Capacitor.Plugins || {};
  if (!App) return;
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back();
    } else {
      App.exitApp();
    }
  });
})();
`,
          }}
        />
      </body>
    </html>
  );
}
