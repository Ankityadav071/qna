# QNA v2 Improvements Design (In-Place, No Redesign)

**Branch:** `upgrade-v2` (never commit to `main`, merge, or deploy to production)
**Source:** [QNA_final_update_direction-haiquf.md](../../../upload/619f863e-9635-4de6-a050-34c54fd99766/QNA_final_update_direction-haiquf.md) + live read-only diagnosis

## Intent

Fix the bug causing all saved movie polls to disappear, make Tier List and Ranking controls genuinely comfortable on phones (≥44px targets, readable text), sharpen flow clarity across polls and existing screens, and finish pre-launch hygiene — **without redesigning QNA**. Keep the existing violet/coral/amber brand gradient, white cards, `AppHeader`, `AppTabs`, routes, shared links, RLS, server-only message sending, and sender hashing intact.

## Goals / Non-goals / Constraints

- **Goals:**
  1. Restore visibility and persistence of all polls across Movies, Party Games, Questions, and Inbox.
  2. Bring every Tier List and Ranking control up to mobile-friendly touch targets (≥44px) and readable type (≥13px controls, 16px inputs), with simpler flows and Undo/sync feedback.
  3. Improve clarity in place (one clear primary action per screen, calmer secondary buttons, 3-step poll creation keeping typed data, instant post-create share actions, clear empty/loading/error states, reduced motion and visible focus).
  4. Finish pre-launch items (`README.md` migration list `0001`–`0009`, `.env.example` + `.gitignore` opt-in, owner reports review view, flag `CONTACT_EMAIL` until the owner provides a real address).
- **Non-goals:**
  - Full visual redesign (`#F7F5FB` shell overhaul, replacing `AppTabs` with a bottom navigation bar, stripping the gradient from authenticated pages).
  - Editing existing migrations `0001`–`0009`, dropping/renaming live tables or columns, or running test writes on the live database (`utcqwmzwvnlckegpgubj`).
  - Replacing `CONTACT_EMAIL` with a guessed address.
- **Constraints:**
  - Branch `upgrade-v2` only; small, reviewable commits (one task/screen at a time).
  - Pass `npm run lint` and `npm run build` after each task; check UI at 380px width.
  - Read `AGENTS.md` / Next.js 16 docs before touching routing/server patterns.

## Live DB Diagnosis (Read-Only, 2026-12-30)

Checked live Supabase project `yourname-anon-qa` (`utcqwmzwvnlckegpgubj`) read-only:
- All tables and columns from migrations `0001`–`0009` exist (`list_migrations` tracks the last 3; `0001`–`0006` were applied earlier).
- Data **is** saved: `movie_games` (7 rows, all `active`, 1 owner, 2–4 options each), `movie_game_options` (17 rows), `movie_game_votes` (3 rows), `tier_lists` (10 rows), `questions` (3 rows), `users` (2 rows).
- RLS policies on `movie_games`, `movie_game_options`, `questions`, and `tier_lists` are scoped to `auth.uid() = user_id`.
- **Root cause:** Migration `0008_battles_timers_tiers.sql` added `movie_games.winner_option_id -> movie_game_options.id`, creating a second FK between `movie_games` and `movie_game_options`. All four unqualified `movie_game_options(...)` embeds trigger PostgREST `PGRST201` (ambiguous relationship), and the callers ignore `error`, rendering empty lists everywhere:
  - `src/app/games/page.tsx:38`
  - `src/app/my-link/page.tsx:59`
  - `src/app/inbox/page.tsx:50`
  - `src/components/InboxList.tsx:259`
- **Secondary causes:** `GamesShell.tsx` unmounts `MovieGamesHub` on tab switch and never wires `PartyGamesDeck.onPollCreated`; mutations in `MovieGamesHub`, `PartyGamesDeck`, `TierListBuilder`, `MyLinkCard`, and `InboxList` omit `router.refresh()`; `games/page.tsx`, `my-link/page.tsx`, `inbox/page.tsx`, and `tiers/page.tsx` ignore query errors.

## Approaches Considered

1. **Improve in place on `upgrade-v2` (selected):** Keep existing QNA visuals and `AppTabs`; execute Bug #1 → `TierListBuilder` → targeted UX clarity → pre-launch hygiene in small commits on `upgrade-v2`.
2. **Bug #1 hotfix only:** Fixes polls fastest, defers Tier List usability, UX clarity, and pre-launch items.
3. **Full `#F7F5FB` + bottom-bar redesign:** Rejected by owner ("improvement, not redesign").

## Key Decisions (Builder's Calls)

- Use a shared constant `MOVIE_GAME_SELECT_FIELDS` / `MOVIE_GAME_OPTIONS_EMBED = "movie_game_options!movie_game_options_game_id_fkey(...)"` in `src/lib/movie-games.ts` so all four queries stay consistent and unambiguous.
- Add a lightweight reusable `QueryErrorCard` client component (message + Retry button calling `router.refresh()`) for server loaders when Supabase returns an error, logging the error server-side with `console.error`.
- Lift `games` state into `GamesShell.tsx` and keep `MovieGamesHub` and `PartyGamesDeck` updating that shared list (passing `onPollCreated` with the full `OwnedMovieGame` record).
- For `TierListBuilder.tsx`, implement the tap-a-movie sheet using a native `<dialog>` (matching the app's existing modal pattern in `globals.css`) so focus trapping, Escape dismissal, and mobile bottom-sheet styling work cleanly without adding new dependencies.
- For pre-launch owner reports review, add a minimal `/reports` server-rendered view scoped strictly to the authenticated owner's own reports (`reports` table already enforces `auth.uid() = reporter_id` under RLS — zero migration needed), linked quietly from `SettingsCard`. Note to owner: cross-user admin moderation would require a separate role/migration once they decide who moderates.
- Leave `CONTACT_EMAIL` in `src/lib/brand.ts` as-is with a clear note until the owner provides the real email address.
