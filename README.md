# Trace — production foundation

This project is the first production pass of the supplied Trace prototype.

## Stack
- Next.js + React + TypeScript
- Tailwind CSS
- Supabase Auth + Postgres + Storage

## Run
1. Copy `.env.example` to `.env.local`.
2. Add your Supabase project URL and publishable key.
3. Apply `supabase/migrations/001_trace.sql` to the project.
4. `npm install`
5. `npm run dev`

The UI preserves the supplied Trace prototype while moving persistence to Supabase. Automatic background geofencing is intentionally a later mobile-native phase; the current web build logs visits manually and stores them per authenticated user.
