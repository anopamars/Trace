# Trace — Supabase Connected

Frontend is wired to the dedicated Trace Supabase project.

- Project ref: jctivddgqrnosmqigaig
- Tables: profiles, trips, visits
- Storage: avatars
- Auth: Supabase email/password
- RLS: enabled

The app loads cloud state after authentication and writes visits, trips, profile changes, notes, theme, and account deletion to Supabase.

Run:

```bash
npm install
npm run dev
```

Environment variables are in `.env.example`. The local `.env.local` contains the project's publishable key and should not be committed to a public repository.
