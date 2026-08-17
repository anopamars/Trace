# Trace setup

## 1. Supabase
Create a Supabase project, then run `supabase/migrations/001_trace.sql` in its SQL editor.

The migration creates:
- `profiles`
- `trips`
- `visits`
- Row Level Security policies so users can only access their own rows
- an `avatars` Storage bucket and owner policies
- a profile trigger for new Auth users

## 2. Environment
Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Use a publishable key in the browser. Never put a Supabase secret/service-role key in `.env.local` exposed to Next.js client code.

## 3. Install / run
```bash
npm install
npm run dev
```

The sandbox could not complete `npm install` because external package downloads timed out, so dependencies are declared but not vendored.

## 4. Current production boundary
The web version now uses Supabase Auth, Postgres and Storage rather than the prototype's device-only `window.storage` persistence.

Background location/geofencing is not implemented in the web version. That should be the next native iOS/Android phase because reliable background location requires OS-level permissions and behavior.
