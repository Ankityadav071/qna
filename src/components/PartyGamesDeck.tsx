"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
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
  onPollCreated?: (slug: string, title: string) => void;
}) {
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );

  const [promptIdx, setPromptIdx] = useState(0);
  const [swapTick, setSwapTick] = useState(0);
  const [storyText, setStoryText] = useState<string | null>(null);
  const [postingPrompt, setPostingPrompt] = useState(false);

  const [customA, setCustomA] = useState("");
  const [customB, setCustomB] = useState("");
  const [duelTitle, setDuelTitle] = useState("Which one wins?");
  const [creatingDuel, setCreatingDuel] = useState<string | null>(null);
  const [liveDuelLink, setLiveDuelLink] = useState<string | null>(null);

  const [pool, setPool] = useState<RouletteMovie[]>([]);
  const [spinMovie, setSpinMovie] = useState<RouletteMovie | null>(null);
  const [spinTick, setSpinTick] = useState(0);

  const [status, setStatus] = useState("");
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

  async function postPromptAsQuestion() {
    setPostingPrompt(true);
    setError("");
    setStatus("");
    try {
      const supabase = createClient();
      const { error: insErr } = await supabase.from("questions").insert({
        user_id: userId,
        slug: makeSlug(),
        text: currentPrompt,
        prompt_icon: "spark",
        is_active: true,
        is_primary: false,
      });
      if (insErr) {
        setError("Could not post question right now.");
        return;
      }
      setStatus("Posted live to your Questions hub!");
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
    setCreatingDuel(key);
    setError("");
    setStatus("");
    setLiveDuelLink(null);
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const { data: g, error: gErr } = await supabase
        .from("movie_games")
        .insert({
          user_id: userId,
          slug,
          title: title.trim().slice(0, 120) || "This or That?",
          category: "battle",
          mode: "poll",
          current_round: 1,
          show_results_before_vote: false,
          status: "active",
        })
        .select("id, slug, title")
        .single();

      if (gErr || !g) {
        setError("Could not launch duel right now.");
        return;
      }

      const { error: oErr } = await supabase.from("movie_game_options").insert([
        { game_id: g.id, title: a.slice(0, 100), position: 0 },
        { game_id: g.id, title: b.slice(0, 100), position: 1 },
      ]);
      if (oErr) {
        await supabase.from("movie_games").delete().eq("id", g.id);
        setError("Could not save duel options.");
        return;
      }

      const url = `${origin}/g/${g.slug}`;
      setLiveDuelLink(url);
      setStatus(`Duel live: ${a} vs ${b}!`);
      onPollCreated?.(g.slug, g.title);
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // clipboard may be blocked
      }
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
      {status ? (
        <p role="status" className="rounded-2xl border border-success/40 bg-success-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-success">
          {status}{" "}
          {liveDuelLink ? (
            <a href={liveDuelLink} className="underline underline-offset-2">
              Open poll →
            </a>
          ) : null}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-2xl border border-danger/50 bg-danger-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-danger">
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
            {postingPrompt ? "…" : "Post live"}
          </Button>
        </div>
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
          Tap any pair to launch a live vote link &amp; VS Story card right away.
        </p>

        <ul className="mt-3 grid grid-cols-1 gap-2">
          {THIS_OR_THAT_DECK.map((item) => (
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
                className="press-tactile shrink-0 min-h-9 rounded-full bg-ink-primary px-3 text-[0.6875rem] font-extrabold text-white cursor-pointer"
              >
                {creatingDuel === item.title ? "Creating…" : "Launch"}
              </button>
            </li>
          ))}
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
        onClose={() => setStoryText(null)}
      />
    </div>
  );
}
