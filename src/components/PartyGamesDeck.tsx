"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LinkPendingLabel } from "@/components/LinkPendingLabel";
import type { OwnedMovieGame } from "@/components/MovieGamesHub";
import {
  MovieStoryCardModal,
  type MovieStoryGameData,
} from "@/components/MovieStoryCardModal";
import { StoryCardModal } from "@/components/StoryCardModal";
import { DEFAULT_SITE_URL } from "@/lib/brand";
import { createClient } from "@/lib/supabase/client";

const NEW_YEAR_PROMPTS = [
  "My 2026 plot twist in 3 words?",
  "Song that defined my 2026?",
  "Honest rating of my 2026 out of 10?",
  "One habit I should leave in 2026?",
  "Best memory we made this year?",
  "What’s your 2027 prediction for me?",
  "First thing you noticed when we met?",
  "Drop a 2027 dare for me!",
] as const;

const THIS_OR_THAT_DECK = [
  { title: "Chai or Coffee?", a: "Chai ☕", b: "Coffee 🫘" },
  { title: "Night Owl or Early Bird?", a: "Night Owl 🦉", b: "Early Bird 🌅" },
  { title: "Cinema Hall or OTT?", a: "Cinema Hall 🎬", b: "Home OTT 🛋️" },
  { title: "Texting or Calling?", a: "Texting 💬", b: "Calling 📞" },
  { title: "Solo Trip or Group Trip?", a: "Solo Trip 🎒", b: "Group Trip 🚐" },
  { title: "Plot Twist or Happy Ending?", a: "Plot Twist 🤯", b: "Happy Ending 🥹" },
] as const;

interface RouletteMovie {
  tmdb_id: number;
  title: string;
  year: string | null;
  poster_path: string | null;
  rating?: number | null;
}

interface LaunchedDuel {
  slug: string;
  title: string;
  a: string;
  b: string;
  url: string;
  storyData: MovieStoryGameData;
}

interface PostedPrompt {
  slug: string;
  text: string;
  url: string;
}

const emptySubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;

function makeSlug(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function PartyGamesDeck({
  userId,
  username,
  onPollCreated,
}: {
  userId: string;
  username: string;
  onPollCreated?: (game: OwnedMovieGame) => void;
}) {
  const router = useRouter();
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );

  const [promptIdx, setPromptIdx] = useState(0);
  const [swapTick, setSwapTick] = useState(0);
  const [storyText, setStoryText] = useState<string | null>(null);
  const [postingPrompt, setPostingPrompt] = useState(false);
  const [postedPrompt, setPostedPrompt] = useState<PostedPrompt | null>(null);

  const [customA, setCustomA] = useState("");
  const [customB, setCustomB] = useState("");
  const [duelTitle, setDuelTitle] = useState("Which one wins?");
  const [creatingDuel, setCreatingDuel] = useState<string | null>(null);
  const [launchedDuel, setLaunchedDuel] = useState<LaunchedDuel | null>(null);
  const [duelStoryGame, setDuelStoryGame] = useState<MovieStoryGameData | null>(null);

  const [pool, setPool] = useState<RouletteMovie[]>([]);
  const [spinMovie, setSpinMovie] = useState<RouletteMovie | null>(null);
  const [spinTick, setSpinTick] = useState(0);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/tmdb/trending?list=popular")
      .then((r) => r.json())
      .then((d: { results?: RouletteMovie[] }) => {
        if (!cancelled && d.results?.length) {
          setPool(d.results);
          setSpinMovie(d.results[0]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const currentPrompt = NEW_YEAR_PROMPTS[promptIdx];

  function shufflePrompt() {
    setPromptIdx((i) => (i + 1) % NEW_YEAR_PROMPTS.length);
    setSwapTick((t) => t + 1);
  }

  async function copyQuick(key: string, value: string) {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be blocked in some browsers
    }
  }

  async function postPromptAsQuestion() {
    if (postingPrompt) return;
    setPostingPrompt(true);
    setError("");
    const textToPost = currentPrompt;
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const { error: insErr } = await supabase.from("questions").insert({
        user_id: userId,
        slug,
        text: textToPost,
        prompt_icon: "spark",
        is_active: true,
        is_primary: false,
      });
      if (insErr) {
        setError("Could not post question right now. Please try again.");
        return;
      }
      setPostedPrompt({
        slug,
        text: textToPost,
        url: `${origin}/${username}?q=${slug}`,
      });
      router.refresh();
    } finally {
      setPostingPrompt(false);
    }
  }

  async function launchDuel(title: string, optA: string, optB: string, key: string) {
    const a = optA.trim();
    const b = optB.trim();
    if (!a || !b) {
      setError("Enter both options to start a duel.");
      return;
    }
    if (creatingDuel !== null) return;
    setCreatingDuel(key);
    setError("");
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const cleanTitle = title.trim().slice(0, 120) || "This or That?";
      const { data: g, error: gErr } = await supabase
        .from("movie_games")
        .insert({
          user_id: userId,
          slug,
          title: cleanTitle,
          category: "custom",
          mode: "poll",
          current_round: 1,
          show_results_before_vote: false,
          status: "active",
        })
        .select("id, slug, title, created_at")
        .single();

      if (gErr || !g) {
        setError("Could not launch duel right now. Please try again.");
        return;
      }

      const { data: insertedOpts, error: oErr } = await supabase
        .from("movie_game_options")
        .insert([
          { game_id: g.id, title: a.slice(0, 100), position: 0 },
          { game_id: g.id, title: b.slice(0, 100), position: 1 },
        ])
        .select("id, title, year, poster_path, custom_poster_url, vote_count, eliminated_in_round");

      if (oErr) {
        await supabase.from("movie_games").delete().eq("id", g.id);
        setError("Could not save duel options.");
        return;
      }

      const formattedOptions = (insertedOpts || []).map((o) => ({
        id: o.id,
        title: o.title,
        year: o.year ?? null,
        poster_path: o.poster_path ?? null,
        custom_poster_url: o.custom_poster_url ?? null,
        vote_count: o.vote_count ?? 0,
        eliminated_in_round: o.eliminated_in_round ?? null,
      }));

      const url = `${origin}/g/${g.slug}`;
      const storyData: MovieStoryGameData = {
        slug: g.slug,
        title: g.title,
        description: `${a} vs ${b}`,
        category: "custom",
        mode: "poll",
        status: "active",
        current_round: 1,
        options: formattedOptions,
      };

      const ownedGame: OwnedMovieGame = {
        id: g.id,
        slug: g.slug,
        title: g.title,
        status: "active",
        mode: "poll",
        current_round: 1,
        closes_at: null,
        round_duration_minutes: null,
        round_history: [],
        winner_option_id: null,
        category: "custom",
        description: null,
        show_results_before_vote: false,
        created_at: g.created_at,
        options: formattedOptions,
      };

      setLaunchedDuel({ slug: g.slug, title: g.title, a, b, url, storyData });
      setDuelStoryGame(storyData);
      setCustomA("");
      setCustomB("");
      onPollCreated?.(ownedGame);
      router.refresh();
      void copyQuick(`duel-${g.slug}`, url);
    } finally {
      setCreatingDuel(null);
    }
  }

  function spinRoulette() {
    if (pool.length === 0) return;
    const candidates = pool.filter((m) => m.tmdb_id !== spinMovie?.tmdb_id);
    const source = candidates.length > 0 ? candidates : pool;
    const pick = source[Math.floor(Math.random() * source.length)];
    setSpinMovie(pick);
    setSpinTick((t) => t + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/50 bg-danger-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-danger"
        >
          {error}
        </p>
      ) : null}

      {/* Game 1: New Year 2027 Icebreaker Deck */}
      <Card as="section" padding="md" className="animate-hero-rise">
        <p className="text-[0.75rem] font-extrabold text-violet-deep">
          ✨ NEW YEAR 2027 DECK
        </p>
        <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
          Rapid-fire Q&amp;A Icebreakers
        </h2>

        <div
          className="mt-3 rounded-2xl p-4 text-center shadow-[var(--shadow-note)]"
          style={{
            background: "linear-gradient(145deg, #090814 0%, #1E1B4B 58%, #92400E 100%)",
          }}
        >
          <p
            key={`ny-${swapTick}`}
            className="animate-question-swap text-[1.0625rem] leading-[1.35] font-extrabold text-[#FEF3C7]"
          >
            “{currentPrompt}”
          </p>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <Button type="button" variant="secondary" size="md" onClick={shufflePrompt}>
            ↻ Shuffle
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => setStoryText(currentPrompt)}
          >
            Story card
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={postingPrompt}
            onClick={postPromptAsQuestion}
          >
            {postingPrompt ? "Posting…" : "Ask live"}
          </Button>
        </div>

        {postedPrompt ? (
          <div className="animate-pop-badge mt-3 rounded-2xl border border-success/40 bg-success-bg p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-extrabold text-success">
                  ✓ Question live in your Inbox &amp; Questions!
                </p>
                <p className="truncate text-[0.8125rem] font-bold text-ink-primary">
                  {postedPrompt.text}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss posted question"
                onClick={() => setPostedPrompt(null)}
                className="text-[0.875rem] font-bold text-ink-muted cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setStoryText(postedPrompt.text)}
                className="press-tactile min-h-9 rounded-full bg-ink-primary px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
              >
                Story card
              </button>
              <button
                type="button"
                onClick={() => copyQuick(`q-${postedPrompt.slug}`, postedPrompt.url)}
                className="press-tactile min-h-9 rounded-full bg-white px-2 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
              >
                {copiedKey === `q-${postedPrompt.slug}` ? "Copied!" : "Copy link"}
              </button>
              <Link
                href="/my-link"
                className="inline-flex min-h-9 items-center justify-center rounded-full bg-white px-2 text-[0.6875rem] font-extrabold text-violet-deep"
              >
                Questions →
              </Link>
            </div>
          </div>
        ) : null}
      </Card>

      {/* Game 2: This or That Instant Duels */}
      <Card as="section" padding="md">
        <p className="text-[0.75rem] font-extrabold text-coral-brand">
          ⚡ 1-TAP SOCIAL DUELS
        </p>
        <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
          This or That
        </h2>
        <p className="mt-0.5 text-[0.8125rem] text-ink-secondary">
          Tap any pair to create a live poll link, VS Story card &amp; Inbox report.
        </p>

        {/* Persistent Just Launched Duel card (never overwritten by icebreaker!) */}
        {launchedDuel ? (
          <div className="animate-pop-badge mt-3 rounded-2xl border border-violet-brand/40 bg-surface-soft p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                  ✓ Duel is live! Track votes in Inbox → Polls
                </p>
                <p className="text-[0.9375rem] font-extrabold text-ink-primary">
                  {launchedDuel.a} vs {launchedDuel.b}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss launched duel"
                onClick={() => setLaunchedDuel(null)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[1.125rem] font-bold text-ink-muted cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDuelStoryGame(launchedDuel.storyData)}
                className="press-tactile min-h-11 rounded-full bg-violet-brand px-2 text-[0.8125rem] font-extrabold text-white cursor-pointer"
              >
                Story
              </button>
              <button
                type="button"
                onClick={() => copyQuick(`duel-${launchedDuel.slug}`, launchedDuel.url)}
                className="press-tactile min-h-11 rounded-full bg-white px-2 text-[0.8125rem] font-extrabold text-ink-primary cursor-pointer"
              >
                {copiedKey === `duel-${launchedDuel.slug}` ? "Copied!" : "Copy"}
              </button>
              <Link
                href={`/g/${launchedDuel.slug}`}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink-primary px-2 text-[0.8125rem] font-extrabold text-white"
              >
                <LinkPendingLabel>Open</LinkPendingLabel>
              </Link>
            </div>
          </div>
        ) : null}

        <ul className="mt-3 grid grid-cols-1 gap-2">
          {THIS_OR_THAT_DECK.map((item) => {
            const isBusy = creatingDuel === item.title;
            return (
              <li
                key={item.title}
                className="flex items-center justify-between gap-2 rounded-2xl border border-surface-border bg-surface-soft px-3 py-2"
              >
                <span className="text-[0.8125rem] font-extrabold text-ink-primary">
                  {item.a} <span className="text-ink-muted">vs</span> {item.b}
                </span>
                <button
                  type="button"
                  disabled={creatingDuel !== null}
                  onClick={() => launchDuel(item.title, item.a, item.b, item.title)}
                  className="press-tactile shrink-0 min-h-9 rounded-full bg-ink-primary px-3 text-[0.6875rem] font-extrabold text-white disabled:opacity-60 cursor-pointer"
                >
                  {isBusy ? "Creating…" : "Launch"}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Custom This or That */}
        <div className="mt-3 rounded-2xl border border-surface-border bg-surface-soft p-2.5">
          <input
            type="text"
            maxLength={80}
            value={duelTitle}
            onChange={(e) => setDuelTitle(e.target.value)}
            placeholder="Custom duel question"
            className="w-full rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-bold text-ink-primary"
          />
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <input
              type="text"
              maxLength={60}
              value={customA}
              onChange={(e) => setCustomA(e.target.value)}
              placeholder="Option A"
              className="rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-semibold text-ink-primary"
            />
            <input
              type="text"
              maxLength={60}
              value={customB}
              onChange={(e) => setCustomB(e.target.value)}
              placeholder="Option B"
              className="rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-semibold text-ink-primary"
            />
          </div>
          <Button
            type="button"
            variant="primary"
            size="md"
            fullWidth
            className="mt-2"
            disabled={creatingDuel !== null}
            onClick={() => launchDuel(duelTitle, customA, customB, "custom")}
          >
            {creatingDuel === "custom" ? "Launching..." : "Launch custom duel"}
          </Button>
        </div>
      </Card>

      {/* Game 3: Movie Watchlist Roulette */}
      <Card as="section" padding="md">
        <p className="text-[0.75rem] font-extrabold text-violet-deep">
          🎲 MOVIE ROULETTE
        </p>
        <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
          What should I watch tonight?
        </h2>

        {spinMovie ? (
          <div
            key={`spin-${spinTick}`}
            className="animate-inbox-pop mt-3 flex items-center gap-3 rounded-2xl border border-surface-border bg-surface-soft p-3"
          >
            {spinMovie.poster_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`https://image.tmdb.org/t/p/w185${spinMovie.poster_path}`}
                alt=""
                className="h-[88px] w-[58px] shrink-0 rounded-xl object-cover shadow-sm"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-[1rem] leading-[1.2] font-extrabold text-ink-primary">
                {spinMovie.title}
              </p>
              <p className="mt-0.5 text-[0.8125rem] font-semibold text-ink-muted">
                {spinMovie.year || "Popular pick"}
                {spinMovie.rating ? ` · ★ ${spinMovie.rating}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={spinRoulette}
                  className="press-tactile min-h-9 rounded-full bg-ink-primary px-3 text-[0.75rem] font-extrabold text-white cursor-pointer"
                >
                  🎲 Spin again
                </button>
                <Link
                  href="/tiers"
                  className={buttonClasses({ variant: "secondary", size: "md" })}
                >
                  Rank in Tiers
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-[0.875rem] text-ink-muted">
            Loading popular movies…
          </p>
        )}
      </Card>

      <StoryCardModal
        open={storyText !== null}
        kind="share"
        username={username}
        text={storyText || currentPrompt}
        shareUrl={
          postedPrompt && postedPrompt.text === storyText
            ? postedPrompt.url
            : `${origin}/${username}`
        }
        heading={
          postedPrompt && postedPrompt.text === storyText
            ? "Question is Live!"
            : null
        }
        onClose={() => setStoryText(null)}
      />

      <MovieStoryCardModal
        open={duelStoryGame !== null}
        username={username}
        game={duelStoryGame}
        onClose={() => setDuelStoryGame(null)}
      />
    </div>
  );
}
