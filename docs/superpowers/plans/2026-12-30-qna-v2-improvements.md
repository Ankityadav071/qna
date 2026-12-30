# QNA v2 Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the disappearing polls bug (including its `PGRST201` root cause), upgrade Tier List and Ranking mobile usability, apply targeted in-place UX improvements without redesigning QNA, and complete pre-launch hygiene on branch `upgrade-v2`.

**Architecture:** All changes stay on `upgrade-v2` and preserve QNA's existing violet/coral/amber visual language, white cards, `AppHeader`, `AppTabs`, routes, RLS, server-only message sending, and sender hashing. Each task ends with `npm run lint`, `npm run build`, and a commit.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `@supabase/ssr` / `@supabase/supabase-js`, native `<dialog>`.

**Spec:** `docs/superpowers/specs/2026-12-30-qna-v2-improvements-design.md`

## Global Constraints

- Never commit to `main`, merge, or deploy to production; work only on `upgrade-v2`.
- Never run SQL writes or test writes on the live Supabase project (`utcqwmzwvnlckegpgubj`).
- Never edit existing migrations `0001`–`0009` or drop/rename live tables or columns.
- Keep all existing routes, features, shared links, RLS, server-only message sending, and sender hashing unchanged.
- Improvement, **not** redesign: keep existing QNA gradient, cards, `AppHeader`, and `AppTabs`.
- Run `npm run lint` and `npm run build` after each task; verify layout at 380px width.
- Replace `safety@example.com` only after the owner provides the real email address.

## Review Focus

- Unambiguous PostgREST embed for `movie_games` → `movie_game_options` so `PGRST201` cannot silently return empty lists in `games`, `my-link`, `inbox`, or `InboxList` refresh.
- Switching between Movie Votes & Battles and Party Games must preserve newly created polls without losing state before reload, and creating from Party Games must immediately appear in Movie Polls.
- Query failures on `games`, `my-link`, `inbox`, and `tiers` must log server-side and render a visible Retry UI instead of pretending lists are empty.
- Every interactive control in `TierListBuilder.tsx` must be ≥44px (`min-h-11` / `min-w-11`), controls ≥13px (`0.8125rem`), inputs 16px (`1rem`), with Undo for ranking item removal and clear Saving / Saved / Couldn't save + Retry status.
- 3-step poll creator must preserve typed question, description, movies, and options when moving backward/forward between steps, and show the newly created poll immediately with Copy link and Share story.

---

### Task 1: Fix Bug #1 — Disambiguate `movie_game_options` FK, lift games state, refresh router, and surface query errors

**Files:**
- Modify: `src/lib/movie-games.ts` (export `MOVIE_GAME_OPTIONS_EMBED`)
- Create: `src/components/QueryErrorCard.tsx` (client Retry card using `router.refresh()`)
- Modify: `src/app/games/page.tsx`
- Modify: `src/app/my-link/page.tsx`
- Modify: `src/app/inbox/page.tsx`
- Modify: `src/app/tiers/page.tsx`
- Modify: `src/components/GamesShell.tsx`
- Modify: `src/components/MovieGamesHub.tsx`
- Modify: `src/components/PartyGamesDeck.tsx`
- Modify: `src/components/InboxList.tsx`
- Modify: `src/components/TierListBuilder.tsx` (add `router.refresh()` on create/save/delete)
- Modify: `src/components/MyLinkCard.tsx` (add `router.refresh()` on create/edit/delete/toggle)

**Interfaces:**
- Produces: `MOVIE_GAME_OPTIONS_EMBED = "movie_game_options!movie_game_options_game_id_fkey(id, title, year, poster_path, custom_poster_url, position, vote_count, eliminated_in_round)"` in `src/lib/movie-games.ts`.
- Produces: `QueryErrorCard({ title, message }: { title: string; message: string })` in `src/components/QueryErrorCard.tsx`.
- Updates `GamesShell` to own `const [games, setGames] = useState<OwnedMovieGame[]>(initialGames)` (resyncing cleanly when server `initialGames` changes), passing `games` + `onGameCreated` / `onGameUpdated` / `onGameDeleted` (or `setGames`) to `MovieGamesHub` and `onPollCreated(game: OwnedMovieGame)` to `PartyGamesDeck`.

- [ ] **Step 1:** Export `MOVIE_GAME_OPTIONS_EMBED` from `src/lib/movie-games.ts` and create `src/components/QueryErrorCard.tsx` with accessible `role="alert"` and a Retry button (`min-h-11`) that calls `router.refresh()`.
- [ ] **Step 2:** Replace all 4 unqualified `movie_game_options(...)` embeds with `MOVIE_GAME_OPTIONS_EMBED` in `games/page.tsx`, `my-link/page.tsx`, `inbox/page.tsx`, and `InboxList.tsx`.
- [ ] **Step 3:** Destructure `error` on all Supabase queries in `games/page.tsx`, `my-link/page.tsx`, `inbox/page.tsx`, and `tiers/page.tsx`; log errors with `console.error` (no secrets/PII) and render `QueryErrorCard` when a primary query fails.
- [ ] **Step 4:** Lift `games` state into `GamesShell.tsx`, pass shared state/callbacks to `MovieGamesHub.tsx`, and wire `PartyGamesDeck.tsx` to pass the created `OwnedMovieGame` (with `created_at`) to `onPollCreated` and trigger `router.refresh()`.
- [ ] **Step 5:** Add `router.refresh()` after create, edit, status toggle, advance, and delete in `MovieGamesHub.tsx`, `PartyGamesDeck.tsx`, `TierListBuilder.tsx`, `MyLinkCard.tsx`, and `InboxList.tsx` (also handle `gamesError` inside `InboxList.tsx` refresh).
- [ ] **Step 6:** Run `npm run lint` and `npm run build`; verify both pass cleanly with zero TypeScript/ESLint errors.
- [ ] **Step 7:** Commit: `fix: disambiguate movie_game_options FK, share GamesShell state, refresh router, and surface query errors`

---

### Task 2: Improve Tier List & Ranking mobile controls (`TierListBuilder.tsx`)

**Files:**
- Modify: `src/components/TierListBuilder.tsx`

- [ ] **Step 1:** Ensure all buttons/controls are at least 44px (`min-h-11` / `min-w-11`), labels/controls are at least 13px (`text-[0.8125rem]`), and text inputs are 16px (`text-base`). Replace `h-7 w-7` and `min-h-8` / `text-[0.6875rem]` controls throughout.
- [ ] **Step 2:** Replace the "New tier" and "New ranking" pills with two clear selector cards, each with a concise one-line explanation and a compact visual preview.
- [ ] **Step 3:** In **Tier mode**, tapping a movie opens a native `<dialog>` bottom sheet with large S/A/B/C/D (or custom tier) buttons, Move left, Move right, and Remove (≥44px each). Keep pointer/touch drag-and-drop as an extra.
- [ ] **Step 4:** In **Ranking mode**, show large position numbers, a clear drag handle, and ≥44px up/down buttons. Move Remove into a compact item action sheet/menu with an Undo toast/banner that restores the item at its original position.
- [ ] **Step 5:** Put tier color, rename, reorder, and delete behind a single "Edit tier" button per row (or toggleable sheet/panel) so the main board stays uncluttered.
- [ ] **Step 6:** Upgrade sync status UI to clear states: `"Saving…"`, `"Saved"`, and `"Couldn’t save"` with an inline Retry button (`saveList`).
- [ ] **Step 7:** Run `npm run lint` and `npm run build`; inspect at 380px width to confirm no horizontal overflow or clipped targets.
- [ ] **Step 8:** Commit: `improve: enlarge TierListBuilder touch targets, add action sheet, Undo, and save retry state`

---

### Task 3: Targeted UX clarity improvements (keeping existing QNA design)

**Files:**
- Modify: `src/components/MovieGamesHub.tsx`
- Modify: `src/components/MyLinkCard.tsx`
- Modify: `src/components/InboxList.tsx`
- Modify: `src/components/PartyGamesDeck.tsx`

- [ ] **Step 1:** Convert poll creation in `MovieGamesHub.tsx` into a clear 3-step flow (**1. Question → 2. Movies → 3. Options**) that preserves all typed inputs, selected movies, mode, timer, category, and visibility toggle when moving between steps. Hide advanced settings (timer, battle mode, category, description, show results before vote) cleanly under Step 3 / "More options".
- [ ] **Step 2:** After creating a poll (from either `MovieGamesHub` or `PartyGamesDeck`), display the newly created poll immediately at the top with prominent **Copy link** and **Share story** actions and one clear primary button.
- [ ] **Step 3:** Give every empty screen (`MovieGamesHub`, `MyLinkCard`, `InboxList`, `TierListBuilder`) a plain explanation of what it is and one clear button to start. Keep secondary actions quieter than the single primary CTA per card/screen.
- [ ] **Step 4:** Check spacing rhythm (4px steps), font sizes (avoid sub-13px controls), visible focus rings, and `prefers-reduced-motion` classes across the touched components.
- [ ] **Step 5:** Run `npm run lint` and `npm run build`; verify at 380px width.
- [ ] **Step 6:** Commit: `improve: 3-step poll creator, immediate post-create share actions, and clearer empty states`

---

### Task 4: Pre-launch hygiene & owner reports review

**Files:**
- Create: `.env.example`
- Modify: `.gitignore` (add `!.env.example`)
- Modify: `README.md` (document all 9 migrations `0001`–`0009` and current routes/features)
- Create: `src/app/reports/page.tsx` (protected owner reports review page using existing `reports` RLS)
- Modify: `src/components/SettingsCard.tsx` (add quiet link to `/reports`)
- Keep flagged: `src/lib/brand.ts` (`CONTACT_EMAIL` untouched until owner provides real email)

- [ ] **Step 1:** Add `.env.example` documenting `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `MESSAGE_API_SECRET`, `SENDER_HASH_SALT`, and optional `TMDB_API_KEY`; add `!.env.example` to `.gitignore`.
- [ ] **Step 2:** Update `README.md` to list all migrations `0001`–`0009` in order and add `/games`, `/tiers`, `/g/[slug]`, `/t/[slug]`, and `/reports`.
- [ ] **Step 3:** Create `src/app/reports/page.tsx` showing the signed-in owner's submitted reports (reason, message preview, timestamp) with proper error handling (`QueryErrorCard`) and empty state, without modifying RLS or adding migrations. Add a link in `SettingsCard.tsx`.
- [ ] **Step 4:** Run `npm run lint`, `npm run build`, and `git status` / `git diff --stat`. Confirm zero edits to `0001`–`0009` and zero commits on `main`.
- [ ] **Step 5:** Commit: `chore: add .env.example, update README migrations, and add owner reports review page`
