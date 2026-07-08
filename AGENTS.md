# StudyAI — Agent Rules

## Project Overview
- **Framework**: TanStack Start (Vite + TanStack Router) with React 19
- **Database & Auth**: Supabase (PostgreSQL + Row-Level Security + Supabase Auth)
- **AI Provider**: OpenRouter (OpenAI-compatible API)
- **Styling**: Tailwind CSS v4

## Key Conventions
- Use Supabase client from `@/integrations/supabase/client` for client-side queries
- Use `requireSupabaseAuth` middleware for authenticated server functions
- AI functions use `createAiProvider` from `@/lib/ai-gateway.server`
- All database types are in `@/integrations/supabase/types.ts`
