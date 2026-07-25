# StoryCircle

A reading analysis and social platform that turns your scattered TBR into a smart reading roadmap.

## Tech Stack
- TanStack Start (React + Vite + Tailwind CSS)
- Bun runtime
- Neon (serverless Postgres) + Drizzle ORM
- Google Gemini AI (trope detection, recommendations)
- Stripe (payments)
- Plausible (analytics)
- Vercel (hosting)

## Environment Variables
| Variable | Required | Purpose |
|----------|----------|---------|
| DATABASE_URL | Yes | Neon Postgres connection |
| GOOGLE_API_KEY | Yes | Gemini AI for trope detection + recommendations |
| VERCEL_TOKEN | For deploy | Vercel deployment |
| PLAUSIBLE_DOMAIN | Optional | Analytics domain |
| PLAUSIBLE_API_KEY | Optional | Analytics key |

## Getting Started

### Prerequisites
- Bun >= 1.3
- A Neon database (DATABASE_URL)
- A Google AI API key

### Install
```bash
bun install
```

### Database
```bash
bun run db:push    # Push schema to Neon
bun run db:seed    # Seed archetypes
```

### Develop
```bash
bun run dev        # Start dev server on port 3000
```

### Deploy
```bash
bun run publish    # Build + serve preview
bun run go-live    # Build + deploy to Vercel
```

## Architecture
- `src/routes/` — File-based routing (TanStack Start)
  - `__root.tsx` — HTML shell, meta tags, fonts
  - `_app.tsx` — Authenticated app layout
  - `_app/*.tsx` — Authenticated pages (dashboard, tbr, library, etc.)
  - `index.tsx` — Public landing page
  - `quiz.tsx` — Public archetype quiz
  - `tbr-calculator.tsx` — Public TBR calculator
  - `archetypes.$slug.tsx` — Public archetype explainer pages
- `src/db/` — Database layer (Drizzle)
  - `index.ts` — DB client
  - `schema/` — Table definitions
- `src/lib/` — Business logic
  - `auth-fns.ts` — Authentication
  - `books-fns.ts` — Book management
  - `tbr-analysis.ts` — TBR analysis engine
  - `archetypes.ts` — Archetype scoring + insights
  - `social-fns.ts` — Follow, share, circle
  - `ai-tropes.ts` — Gemini trope detection
  - `ai-recommendations.ts` — Gemini book recommendations
  - `ai-insights.ts` — Gemini reading insights
  - `amazon.ts` — Amazon affiliate links
  - `premium.ts` — Premium gating
- `src/components/` — Reusable UI components

## Revenue Model
- Freemium: Free users get 5 searches/day, 10 follows, basic insights
- Premium: $4.99/mo or $39.99/yr via Stripe
- Affiliate: Amazon Associates (tag: storycirle-21) on all book links

## Key Features
- TBR analysis with time estimation and theme clustering
- 6 reader archetypes with signal-based scoring
- Google Books + OpenLibrary search with AI trope enrichment
- Library catalog search (50 US public libraries)
- Social features: follow, share TBRs, find similar readers
- Public tools: archetype quiz, TBR calculator
- AI-powered recommendations and personalized insights

## Admin
- `/admin` — Admin dashboard (requires is_admin flag)
- Pending upgrades are processed manually via admin dashboard

## iOS App

### Prerequisites
- Xcode 16+
- Apple Developer account
- Node.js / Bun

### Setup
```bash
bun install
bun run build
bunx cap sync ios
bunx cap open ios   # Opens in Xcode
```

### Run on device/simulator
1. Open `ios/App/App.xcworkspace` in Xcode
2. Select your team in Signing & Capabilities
3. Build and run (Cmd+R)

### Architecture
The iOS app wraps the Vercel-deployed web app in a Capacitor WebView. All business logic,
authentication, and data access happen through the web app — the native wrapper provides
iOS-native status bar styling, splash screen, and back-button/screen-edge-gesture handling.

To update the iOS app after deploying web changes:
```bash
bun run ios:update   # Builds web + syncs to iOS project
```
