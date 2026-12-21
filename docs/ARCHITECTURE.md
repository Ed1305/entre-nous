# ENTRE NOUS — Architecture (Étape 1)

Status: **approved by Garden on 2026-12-21; stages 1–3 built, stage 4 code written (see README status table).**

## 1. Audit

There is no existing codebase for ENTRE NOUS: the project channel holds only the three design references. So nothing is being replaced or renamed; the stack below is the master prompt's preferred stack.

## 2. Platform decision

| Target | How | Why |
|---|---|---|
| Web (desktop, tablet, phone) | Next.js 15 App Router, TypeScript, **static export** (`output: "export"`) | One codebase; static output can be hosted on Vercel **and** bundled inside the Android app. |
| iOS | **PWA** (manifest + service worker), installed from Safari → "Sur l'écran d'accueil" | No Mac needed; iOS supports installable PWAs with standalone display. |
| Android | **Capacitor 8** wrapping the same static build into a real APK/AAB | A genuine native app (own icon, splash, back button, deep links, haptics, share sheet) that works offline for content, without maintaining a second codebase. The PWA also installs on Android for anyone who prefers it. |

Consequence of static export: **no server actions or API routes**. All data goes from the browser/app straight to Supabase, protected by Row Level Security (RLS) and a few `SECURITY DEFINER` Postgres functions (invites, account deletion). This is the safe pattern for Supabase and the only one that works inside a Capacitor bundle. The service-role key is never used by the app.

APK builds: Garden develops on Windows. The repo will include a GitHub Actions workflow that builds a signed-debug APK on every push to `main` (downloadable artifact), so Android Studio is optional. A release-signed AAB for the Play Store is a later, separate step that needs his yes.

## 3. Stack

- Next.js 15 (App Router) + React 19 + TypeScript (strict)
- Tailwind CSS v4 + small in-house components in `src/components/ui` (button, card, field, dialog, toast…) styled with the ENTRE NOUS tokens + lucide-react
- Fonts: Playfair Display (headings), Inter (body), self-hosted via `next/font`
- Supabase: Auth (email + password, reset by 6-digit email code so it works inside the Android app), Postgres, RLS, Realtime (Postgres Changes + Presence), Storage (private bucket for journal photos)
- Zod (validation, shared between forms and data layer), React Hook Form
- A small `useData` hook that reloads on any couple change (realtime or local), instead of a query library
- A hand-written service worker (`public/sw.js`): cache-first for build assets, network-first for pages, never caches Supabase data
- PDF: `jspdf` client-side (lazy-loaded); JSON export client-side; print mode via print CSS
- Tests: Vitest (game engine, content checks, Zod), Playwright (mobile + desktop viewports), SQL tests for RLS against a local Supabase
- Capacitor 8 + plugins: App (deep links + Android back button), Filesystem + Share (exports), SplashScreen, StatusBar

## 4. Folder layout

```
entre-nous/
  src/
    app/                     routes (see §5)
    components/
      ui/                    shadcn primitives, restyled
      layout/                sidebar, bottom nav, header, theme toggle
      game/                  question card, turn indicator, controls, follow-up, "Merci d'avoir partagé cela"
      dashboard/ journal/ challenges/ future/ favorites/ history/ export/
    content/                 THE single source of question content
      categories.ts  questions.ts  follow-ups.ts  challenges.ts  future-modules.ts
    lib/
      game/                  pure game engine (no React, no Supabase) → unit-tested
      data/                  repository layer: one interface, two adapters
        demo-adapter.ts      Étape 2 only, clearly labelled "Données de démonstration"
        supabase-adapter.ts  Étape 4
      supabase/              browser client, typed with generated types
      realtime/              session channel (changes + presence + reconciliation)
      validation/            Zod schemas
  supabase/
    migrations/20261221000000_init.sql schema, RLS, functions, realtime publication
    seed.sql                 GENERATED from src/content by scripts/generate-seed.ts
    tests/rls.test.sql
  scripts/
    check-content.ts         fails the build unless 120/20×6/30/≥40 and no duplicates
    generate-seed.ts
  android/                   Capacitor project (generated)
  capacitor.config.ts
  .github/workflows/         ci.yml (lint, typecheck, tests, build) + android-apk.yml
```

Question text lives only in `src/content/*.ts`. The UI reads it through the data layer; Postgres gets the same rows through the generated seed, so the two can never drift.

## 5. Routes (French URLs, French UI)

Public / auth:

| Route | Purpose |
|---|---|
| `/` | Splash: logo, tagline, "Commencer notre aventure" / "J'ai déjà un compte" |
| `/connexion` | Sign in |
| `/inscription` | Create account |
| `/mot-de-passe` | Reset password by email code |
| `/rejoindre?code=XXXXXX` | Partner two joins the couple space (also opened by the Android deep link) |

Onboarding (signed in, no couple yet):

| Route | Purpose |
|---|---|
| `/bienvenue` | 5-step flow: welcome → couple profile → experience choice → rules → invite partner / enter dashboard |

App (signed in, has couple):

| Route | Nav label |
|---|---|
| `/tableau-de-bord` | Tableau de bord |
| `/jouer` | Jouer maintenant — pick mode (A–H) and one or two phones |
| `/jouer/partie?id=…` | Full-screen game (no nav) |
| `/categories` | Catégories (6 cards) |
| `/categories/[slug]` | One category: its 20 questions, progress, play this category |
| `/defis` | Défis (30 challenges, filter, mark done) |
| `/avenir` | Notre avenir — "Construisons notre demain": 10 modules + planning board |
| `/favoris` | Nos favoris |
| `/journal` | Notre journal (list, search, filter) |
| `/journal/nouveau` and `/journal/entree?id=…` | Create / read / edit an entry |
| `/historique` | Historique (sessions, resume unfinished) |
| `/souvenirs` | Mode H — Nos souvenirs (saved answers + journal timeline) |
| `/parametres` | Profile, couple, invite, theme, privacy, export, delete account / space |
| `/imprimer` | Print mode for question and challenge cards |

Ids go in query strings (`?id=`) instead of path segments because static export cannot pre-render user-created ids. The six category slugs are known in advance, so they stay as path segments.

Mobile bottom nav shows 5 items (Accueil, Jouer, Catégories, Journal, Plus); "Plus" opens the rest. Desktop uses a slim left sidebar with all 9.

## 6. Data schema

Full SQL with constraints, indexes, RLS and functions: `supabase/migrations/20261221000000_init.sql`. Summary:

**Reference data (read-only to every signed-in user, written only by migrations/seed)**
- `categories` (id slug, name, description, icon, sort_order)
- `questions` (id e.g. `se-decouvrir-01`, category_id, question UNIQUE, follow_up, difficulty 1–3, tags[], sort_order) — 120 rows
- `follow_up_prompts` (id, prompt UNIQUE) — ≥ 40 rows; each question references one via `follow_up_id` and may also carry its own contextual `follow_up` text
- `challenges` (id, title UNIQUE, description, duration_minutes, category, sort_order) — 30 rows

**Couple data (only the two members can see it)**
- `profiles` (id = auth user, display_name, avatar_url, theme)
- `couples` (partner_one_id, partner_two_id nullable until the invite is accepted, partner_one_name, partner_two_name, couple_name, relationship_start, experience, language)
- `couple_invites` (code 8 chars, expires after 7 days, single use)
- `game_sessions` (mode, device_mode one/two phones, settings json, current_position, current_slot 1|2, status active/paused/completed/abandoned, timestamps, `version` for safe concurrent updates)
- `session_questions` (session, question, position, player_slot, answered_at, skipped, discovered, follow_up_revealed) — unique per session + question, which is what guarantees "no repeat within a session"
- `answers` (session_question, author, content, **visibility private | shared**, default private)
- `favorites` (item_type question | challenge, item_id) unique per couple
- `journal_entries` (author, title, entry_date, category, content, photo_path, is_favorite, **visibility private | shared**, default private)
- `challenge_completions`, `shared_projects` (planning board: title, description, target_date, assigned_partner one|two|both, status, notes)

**Privacy rules enforced in the database, not just the UI**
- Every couple table is readable/writable only by `partner_one_id` or `partner_two_id`.
- Answers and journal entries marked `private` are visible **only to their author**, even to the partner. Switching to `shared` is an explicit action ("Partager avec [prénom]").
- Journal photos live in a private Storage bucket at `couple_id/…`, served by short-lived signed URLs.
- No compatibility scores exist anywhere in the schema.
- Account deletion and couple-space deletion go through `SECURITY DEFINER` functions that check the caller and require a typed confirmation.

## 7. Two-Phone Mode (Mode Deux Téléphones)

1. Partner one creates the space and taps "Inviter mon/ma partenaire" → a code and link `/rejoindre?code=…` (share sheet on Android).
2. Partner two signs up on their own phone, enters the code → `accept_invite()` fills `partner_two_id`.
3. Either partner starts a game and picks **"Deux téléphones"**. The other phone sees a banner "Ta partie vous attend" and joins.
4. Both phones subscribe to one Realtime channel `session:{id}`:
   - **Postgres Changes** on `game_sessions`, `session_questions`, `answers` (RLS-filtered, so a private answer is never pushed to the partner).
   - **Presence** shows whether the partner is connected ("Amani est là").
5. Each phone shows the same question and "C'est au tour de [prénom]". Only the phone whose slot it is shows the answer box; the other shows "Écoute et accueille sa réponse".
6. Each answer has a toggle "Garder pour moi / Partager". Shared answers appear on the partner's phone after both have answered that question.
7. Advancing uses `advance_session(session_id, expected_position)`: if both tap "Suivant" at once, only the first succeeds and the second phone simply receives the new state. No double skips.
8. If Realtime drops (subway, sleep), the app refetches the session on reconnect / app resume / every 15 s while visible, and the database row wins. Progress is never stored only on a device.

One-phone play (pass the phone) uses the same tables with `device_mode = 'one_device'`; the single signed-in account plays both turns.

## 8. Game engine (pure TypeScript, unit-tested)

- **A Classique**: chosen categories in order, alternating slots.
- **B Aléatoire**: shuffle of all 120 minus those already in this session.
- **C Soirée ensemble**: 15/30/45/60 min → about 4/8/12/16 questions (≈ 3.5 min each) + 1 challenge for 45 and 60, balanced across categories.
- **D Conversation profonde**: weighted to Intimité émotionnelle and Confiance et communication, rising difficulty.
- **E Spécial fiancés**: Notre avenir first, plus tagged questions on finances, family, faith, household, expectations.
- **F Défis**: random challenges not yet completed first.
- **G Question du jour**: deterministic pick from the date, so both phones get the same one.
- **H Nos souvenirs**: not a session; opens `/souvenirs`.

Skip is always allowed, follow-ups are always optional, nothing is scored.

## 9. Stages and what needs Garden's yes

1. Architecture (this doc) ← **now**
2. Interface with demo data, labelled "Données de démonstration" on screen
3. Content: 120 questions, ≥ 40 follow-ups, 30 challenges, with `check-content` failing the build on any duplicate or wrong count
4. Supabase wiring, auth, invites, Realtime, favorites, sessions, journal, history, export
5. Tests: unit, RLS, Playwright on mobile + desktop viewports, Android build
6. Production build and checks on the deployed URL

Needs his yes first: creating the GitHub repo, creating the Supabase project (free tier), creating the Vercel project, and any store publishing.
