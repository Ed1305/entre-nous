# ENTRE NOUS

*Deux cœurs, une histoire, mille découvertes.*

A French couples connection game: 120 questions in 6 categories, 30 challenges, 8 game modes,
a private journal, shared future planning and **Two-Phone Mode** (each partner plays on their own phone, live).

- **Web + iOS**: installable PWA (Safari → Partager → « Sur l'écran d'accueil »).
- **Android**: the same static build wrapped with Capacitor into a native APK.
- **Backend**: Supabase (Auth, Postgres with Row Level Security, Storage, Realtime).

Architecture, routes and schema: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Status

| Area | State |
|---|---|
| Content: 120 questions (6 × 20), 44 follow-ups, 30 challenges, no duplicates | Implemented, checked by `npm run check:content` on every build |
| Game engine (8 modes, no repeats, alternating turns, soirée sizes, daily question) | Implemented, unit-tested |
| All 20 routes and components, light + burgundy themes, mobile + desktop layouts | Implemented, build passes |
| Demo storage (no backend): accounts, couple, invite, sessions, answers, favorites, journal + photos, challenges, projects, exports | Implemented, unit-tested (clearly labelled « Mode démo » on screen) |
| Supabase project `entre-nous` (free, HR_System org): migrations, 120 questions + 30 challenges loaded and checksum-verified | Live |
| Privacy and access control (RLS) | Tested on the live database with `supabase/tests/rls_check.sql` (all checks pass, test data rolled back) |
| Two-Phone Mode over Supabase Realtime | Written; **not yet tested on two real phones** |
| Guessing game (on by default): one partner answers, the other guesses; answers sealed until both are in (two phones) or said aloud (one phone); the person who answered judges exact / close / miss (2 / 1 / 0 points); score per game, in history and on the dashboard | Implemented, unit-tested; database rules tested live with `supabase/tests/guessing_check.sql` (rolled back); **not yet tested on two real phones** |
| PDF / JSON export, print cards | Implemented |
| Android project (Capacitor 8) + GitHub Action that builds the APK | Implemented; APK built on every push to main (artifact `entre-nous-debug-apk`) |
| Browser tests (Playwright) on mobile/desktop viewports | Pending: needs a deployed URL |

## Run it locally (Windows PowerShell)

```powershell
npm install; npm run dev
```

Open http://localhost:3000. Without Supabase variables the app runs in **Mode démo**:
data stays in your browser. To try Two-Phone Mode in demo, open two tabs, create two accounts,
and join with the invite code — the tabs sync live.

## Connect Supabase

1. Create a project at supabase.com (free tier is enough for two people).
2. Run the migration and the seed (SQL editor, in this order):
   - `supabase/migrations/20261221000000_init.sql`
   - `supabase/migrations/20261221000100_tighten_function_grants.sql`
   - `supabase/migrations/20261221000200_fixes_from_live_test.sql`
   - `supabase/seed.sql` (regenerate with `npm run seed:generate` after editing `src/content`)
3. Authentication → URL Configuration: set the Site URL to your deployed address and add `<site>/**` to Redirect URLs.
   Password reset uses Supabase's **default** e-mail (a link back to `/mot-de-passe/`), so no template edit is needed.
4. E-mail delivery: Supabase's built-in sender only mails **members of the Supabase organization** and only a few messages per hour.
   Either set up custom SMTP (Authentication → Emails → SMTP, e.g. Resend's free plan) or turn off **Confirm email**
   (Authentication → Sign In / Providers → Email) so your partner can sign up without receiving an e-mail.
5. Copy `.env.example` to `.env.local` and fill in the URL and the **anon** key. Never use the service-role key in this app.

## Deploy (Vercel)

Import the repo in Vercel (framework: Next.js; the build is a static export in `out/`).
Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL` as environment variables.

## Android

- **On GitHub**: the build reads the public Supabase URL, anon key and site address from `.env.production`.
  The *Android APK* workflow builds `app-debug.apk` on every push to `main` (Actions → run → Artifacts).
- **Locally** (needs Android Studio):

```powershell
npm run android:sync; npm run android:open
```

Invitation links also open the app through `entrenous://rejoindre?code=XXXXXXXX`.
A signed release build for the Play Store is a separate step.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Content check + static export to `out/` |
| `npm test` | Unit tests (game engine, demo repository, privacy rules) |
| `npm run check:content` | Fails if counts are wrong or any question/challenge is duplicated |
| `npm run seed:generate` | Writes `supabase/seed.sql` from `src/content` |
| `npm run android:sync` | Builds and copies the web app into the Android project |

## Privacy

Answers and journal entries are **private by default**; the partner sees them only after « Partager ».
This is enforced by Postgres Row Level Security, not only by the interface. Data is encrypted in transit (HTTPS);
it is **not** end-to-end encrypted. Journal photos are re-encoded on the device (removing GPS data) and stored in a private bucket.
