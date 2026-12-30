# QNA

Mobile-first anonymous Q&A web app built with **Next.js 16**, **Tailwind CSS v4**, **Supabase** (Auth + Postgres with RLS + Storage), and **Vercel**.

- **Live app (Vercel):** https://qna-rho-azure.vercel.app
- **GitHub repo:** https://github.com/Ankityadav071/qna
- **GitHub Pages (redirect):** https://ankityadav071.github.io/qna/

## Screens & routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page (single primary CTA: **Get my link**) |
| `/signup` | Sign up (18+ gate, live username check), Sign in, and email password reset |
| `/auth/callback` | PKCE callback with open-redirect guard |
| `/reset-password` | Set a new password after email reset |
| `/my-link` | Protected link hub, copy button, question cards, story card export |
| `/[username]` | Public anonymous send page (300-char limit, random question, fly-away Sent confirmation) |
| `/inbox` | Protected private inbox (answered/unanswered filters, reply-as-story modal, poll reports, delete, report, block) |
| `/games` | Protected Movie Votes, Elimination Battles, and Party Games hub |
| `/g/[slug]` | Public movie poll / elimination battle voting page |
| `/tiers` | Protected Tier Lists & Movie Rankings maker with live sync and Story cards |
| `/t/[slug]` | Public shareable Tier List / Ranking view |
| `/settings` | Protected settings (edit prompt, pause/resume link, confirm-by-username account delete) |
| `/reports` | Protected owner reports review (lists reports submitted on your own messages) |
| `/privacy` | Plain-English privacy policy |
| `/terms` | Terms of use |
| `/contact` | Complaints, safety reporting, and support contact |
| `/design` | Design tokens, WCAG contrast pairings, and motion demos |
| `POST /api/messages` | Server-only submission endpoint (Zod, abuse/link filter, salted hash, rate limit) |
| `POST /api/games/vote` | Server-only movie poll/battle voting endpoint |
| `GET /api/tmdb/*` | Optional TMDB movie search, trending, and poster proxy routes |

## Local setup

1. Copy `.env.example` to `.env.local` and fill in your values:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally)
   - `MESSAGE_API_SECRET` (must match `app_private.runtime_config` row `message_api_secret`)
   - `SENDER_HASH_SALT` (64-char random hex string; never prefix with `NEXT_PUBLIC_`)
   - `TMDB_API_KEY` (optional; enables live TMDB movie search and trending strips)
2. Apply migrations in order:
   1. `supabase/migrations/0001_step2_users.sql`
   2. `supabase/migrations/0002_step3_messages.sql`
   3. `supabase/migrations/0003_step4_reports_blocks.sql`
   4. `supabase/migrations/0004_step5_account_deletion.sql`
   5. `supabase/migrations/0005_dots_prompt_icons.sql`
   6. `supabase/migrations/0006_movie_games.sql`
   7. `supabase/migrations/0007_movie_games_upgrade.sql`
   8. `supabase/migrations/0008_battles_timers_tiers.sql`
   9. `supabase/migrations/0009_question_cards_inbox_group.sql`
   10. `supabase/migrations/0010_add_story_themes.sql`
   11. `supabase/migrations/0011_perf_indexes_and_grants.sql`
   12. `supabase/migrations/0012_add_transparent_theme.sql`
3. Run:

```bash
npm install
npm run dev
```

## Security & privacy highlights

- **Row-Level Security** on `users`, `messages`, `reports`, and `blocks`. `anon` cannot read any table; `authenticated` users can only access their own records.
- **No direct browser inserts** into `messages`; all submissions go through `POST /api/messages` and a server-secret-gated RPC.
- **No raw IP storage**: sender rate limiting and blocking use HMAC-SHA256 (`SENDER_HASH_SALT`), and `sender_hash` is never selectable by client roles.
- **Silent blocking**: blocked senders receive `{ ok: true }` with no row saved so they cannot detect and evade blocks.
- **HTTP security headers** configured in `next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- **Session safety**: Next.js 16 `src/proxy.ts` verifies tokens via `supabase.auth.getClaims()` and forwards cache headers on refreshed cookies.

## Pre-launch checklist (Vercel + Supabase)

1. Update `CONTACT_EMAIL` in `src/lib/brand.ts` to your real complaints email.
2. Rotate `MESSAGE_API_SECRET` (generate with `openssl rand -hex 32`) in **both** Postgres (`app_private.runtime_config`) and Vercel Environment Variables, and set a fresh `SENDER_HASH_SALT`.
3. Add all environment variables from `.env.example` in Vercel (set `NEXT_PUBLIC_SITE_URL` to your production domain).
4. In **Supabase Dashboard → Authentication → URL Configuration**, set **Site URL** to your production domain and add `https://your-domain.com/auth/callback` (and `http://localhost:3000/auth/callback` for dev) to **Redirect URLs**.
5. Expand the word/phrase list in `src/lib/message-filter.ts` for your target languages/communities before public launch.
6. Confirm **no test/seed accounts** remain in `auth.users` or `public.users`.
