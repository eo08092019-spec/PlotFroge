# Architecture

Quick-reference architecture overview for StoryCircle.

## Route Structure
- `src/routes/` — File-based routing (TanStack Start)
  - `__root.tsx` — HTML shell, meta tags, fonts
  - `_app.tsx` — Authenticated app layout
  - `_app/*.tsx` — Authenticated pages (dashboard, tbr, library, etc.)
  - `index.tsx` — Public landing page
  - `quiz.tsx` — Public archetype quiz
  - `tbr-calculator.tsx` — Public TBR calculator
  - `archetypes.$slug.tsx` — Public archetype explainer pages

## Database Layer
- `src/db/` — Database layer (Drizzle)
  - `index.ts` — DB client
  - `schema/` — Table definitions

## Business Logic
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

## Components
- `src/components/` — Reusable UI components

## Tech Stack
- TanStack Start (React + Vite + Tailwind CSS)
- Bun runtime
- Neon (serverless Postgres) + Drizzle ORM
- Google Gemini AI
- Vercel (hosting)
