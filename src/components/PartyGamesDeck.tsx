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

type GameFilter = "all" | "flags" | "hottakes" | "duels" | "qa" | "roulette";
type DuelTag = "all" | "vibes" | "movies" | "spicy";
type VibeMode = "confessions" | "rateme" | "wyr";

const GAME_FILTERS: ReadonlyArray<{ id: GameFilter; label: string }> = [
  { id: "all", label: "All (6)" },
  { id: "flags", label: "🚩 Flags" },
  { id: "hottakes", label: "🔥 Hot Takes" },
  { id: "duels", label: "⚡ Duels" },
  { id: "qa", label: "✨ Q&A" },
  { id: "roulette", label: "🎲 Roulette" },
];

const NEW_YEAR_PROMPTS = [
  "My 2026 plot twist in 3 words?",
  "Song that defined my 2026?",
  "Honest rating of my 2026 out of 10?",
  "One habit I should leave in 2026?",
  "Best memory we made this year?",
  "What’s your 2027 prediction for me?",
  "First thing you noticed when we met?",
  "Drop a 2027 dare for me!",
  "Movie that describes my 2026 energy?",
  "What should I definitely try in 2027?",
  "One green flag I showed this year?",
  "Most unexpected text I sent you?",
] as const;

const RED_GREEN_FLAGS = [
  "Texting back in 0.2 seconds",
  "Talking during a movie plot twist",
  "Making custom playlists for friends",
  "Saying 'on my way' while still in bed",
  "Rewatching the same comfort show 10 times",
  "Leaving voice notes longer than 3 minutes",
  "Skipping the movie intro every time",
  "Splitting the bill without making it awkward",
  "Spoiling a show after 'no spoilers!'",
  "Always remembering your coffee or chai order",
] as const;

const HOT_TAKES_DECK = [
  "Rewatching old favorites beats starting a new show.",
  "A great movie ending matters more than the whole plot.",
  "Chai at 11 PM hits better than morning coffee.",
  "Group trips are way better with a max of 4 people.",
  "Sequels are almost never better than the original.",
  "Calling is 10x faster and better than 40 texts.",
  "Overhyped movies are usually more fun with friends.",
  "Late-night drives solve 90% of bad moods.",
  "Watching movies with subtitles makes them better.",
  "First impressions are right more often than not.",
] as const;

const VIBE_DECKS: Record<VibeMode, { label: string; emoji: string; items: readonly string[] }> = {
  confessions: {
    label: "Confessions",
    emoji: "🤫",
    items: [
      "Tell me something you’ve never told me directly.",
      "What’s a secret talent you think I have?",
      "Be honest — when did you first think I was cool?",
      "Drop your most harmless confession right now.",
      "What’s something everyone assumes about you that’s wrong?",
    ],
  },
  rateme: {
    label: "Rate Me",
    emoji: "⭐",
    items: [
      "Rate my music taste out of 10 (be brutal!).",
      "Rate my movie taste out of 10.",
      "Rate my texting reply speed out of 10.",
      "Rate my humor out of 10 and explain why.",
      "Rate my 2026 character development out of 10.",
    ],
  },
  wyr: {
    label: "Would You Rather",
    emoji: "🤷",
    items: [
      "Would you rather only rewatch old movies or only watch new ones?",
      "Would you rather lose your playlist or lose your camera roll?",
      "Would you rather travel back to 2016 or jump to 2036?",
      "Would you rather live without chai/coffee or without music?",
      "Would you rather know every plot twist early or never read reviews?",
    ],
  },
};

const THIS_OR_THAT_DECK: ReadonlyArray<{
  title: string;
  a: string;
  b: string;
  tag: Exclude<DuelTag, "all">;
}> = [
  { title: "Chai or Coffee?", a: "Chai ☕", b: "Coffee 🫘", tag: "vibes" },
  { title: "Night Owl or Early Bird?", a: "Night Owl 🦉", b: "Early Bird 🌅", tag: "vibes" },
  { title: "Cinema Hall or OTT?", a: "Cinema Hall 🎬", b: "Home OTT 🛋️", tag: "movies" },
  { title: "Texting or Calling?", a: "Texting 💬", b: "Calling 📞", tag: "vibes" },
  { title: "Solo Trip or Group Trip?", a: "Solo Trip 🎒", b: "Group Trip 🚐", tag: "vibes" },
  { title: "Plot Twist or Happy Ending?", a: "Plot Twist 🤯", b: "Happy Ending 🥹", tag: "movies" },
  { title: "Subtitles ON or OFF?", a: "Subtitles ON 📝", b: "No Subtitles 👀", tag: "movies" },
  { title: "Sci-Fi or Thriller?", a: "Sci-Fi 🚀", b: "Thriller 🕵️", tag: "movies" },
  { title: "Horror Alone or Comedy Crew?", a: "Horror Alone 👻", b: "Comedy Crew 😂", tag: "movies" },
  { title: "Mountains or Beach?", a: "Mountains ⛰️", b: "Beach 🏖️", tag: "vibes" },
  { title: "Late Drive or Stay In?", a: "Late Drive 🌙", b: "Stay In 🛋️", tag: "vibes" },
  { title: "Honest Truth or Sweet Lie?", a: "Honest Truth 💯", b: "Sweet Lie 🍬", tag: "spicy" },
  { title: "Text First or Wait?", a: "Text First 📩", b: "Wait for Them ⏳", tag: "spicy" },
  { title: "Ghost or Clear Closure?", a: "Clear Closure ✌️", b: "Fade Out 👻", tag: "spicy" },
];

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

  const [filter, setFilter] = useState<GameFilter>("all");
  const [duelTag, setDuelTag] = useState<DuelTag>("all");

  // Deck indices & swap animations
  const [promptIdx, setPromptIdx] = useState(0);
  const [swapTick, setSwapTick] = useState(0);
  const [flagIdx, setFlagIdx] = useState(0);
  const [flagTick, setFlagTick] = useState(0);
  const [hotTakeIdx, setHotTakeIdx] = useState(0);
  const [hotTakeTick, setHotTakeTick] = useState(0);
  const [vibeMode, setVibeMode] = useState<VibeMode>("confessions");
  const [vibeIdx, setVibeIdx] = useState(0);
  const [vibeTick, setVibeTick] = useState(0);

  const [storyText, setStoryText] = useState<string | null>(null);
  const [postingPromptKey, setPostingPromptKey] = useState<string | null>(null);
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
  const currentFlag = RED_GREEN_FLAGS[flagIdx];
  const currentHotTake = HOT_TAKES_DECK[hotTakeIdx];
  const activeVibeDeck = VIBE_DECKS[vibeMode];
  const currentVibePrompt = activeVibeDeck.items[vibeIdx % activeVibeDeck.items.length];

  const visibleDuels =
    duelTag === "all"
      ? THIS_OR_THAT_DECK
      : THIS_OR_THAT_DECK.filter((d) => d.tag === duelTag);

  const show = (section: Exclude<GameFilter, "all">) =>
    filter === "all" || filter === section;

  async function copyQuick(key: string, value: string) {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be blocked in some browsers
    }
  }

  async function postPromptAsQuestion(textToPost: string, key: string) {
    if (postingPromptKey !== null) return;
    setPostingPromptKey(key);
    setError("");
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
      setPostingPromptKey(null);
    }
  }

  async function launchDuel(
    title: string,
    optA: string,
    optB: string,
    key: string,
    optionsMeta?: {
      description?: string;
      posterPathA?: string | null;
      yearA?: string | null;
    }
  ) {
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
      const cleanDesc = optionsMeta?.description?.trim().slice(0, 120) || null;
      const { data: g, error: gErr } = await supabase
        .from("movie_games")
        .insert({
          user_id: userId,
          slug,
          title: cleanTitle,
          description: cleanDesc,
          category: "custom",
          mode: "poll",
          current_round: 1,
          show_results_before_vote: false,
          status: "active",
        })
        .select("id, slug, title, description, created_at")
        .single();

      if (gErr || !g) {
        setError("Could not launch poll right now. Please try again.");
        return;
      }

      const { data: insertedOpts, error: oErr } = await supabase
        .from("movie_game_options")
        .insert([
          {
            game_id: g.id,
            title: a.slice(0, 100),
            position: 0,
            poster_path: optionsMeta?.posterPathA ?? null,
            year: optionsMeta?.yearA ?? null,
          },
          {
            game_id: g.id,
            title: b.slice(0, 100),
            position: 1,
          },
        ])
        .select("id, title, year, poster_path, custom_poster_url, vote_count, eliminated_in_round");

      if (oErr) {
        await supabase.from("movie_games").delete().eq("id", g.id);
        setError("Could not save poll options.");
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
        description: g.description ?? `${a} vs ${b}`,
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
        description: g.description ?? null,
        show_results_before_vote: false,
        created_at: g.created_at,
        options: formattedOptions,
      };

      setLaunchedDuel({ slug: g.slug, title: g.title, a, b, url, storyData });
      setDuelStoryGame(storyData);
      if (key === "custom") {
        setCustomA("");
        setCustomB("");
      }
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
    <div className="flex flex-col gap-3.5">
      {/* Quick jump filter pills */}
      <div
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 snap-x"
        role="group"
        aria-label="Filter party games"
      >
        {GAME_FILTERS.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(item.id)}
              className={`press-tactile inline-flex min-h-10 shrink-0 snap-start items-center rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                active
                  ? "border-ink-primary bg-ink-primary text-white shadow-xs"
                  : "border-white/40 bg-white/90 text-ink-primary hover:bg-white"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/50 bg-danger-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-danger"
        >
          {error}
        </p>
      ) : null}

      {/* Shared persistent feedback banners for latest posted question / launched poll */}
      {postedPrompt ? (
        <div className="animate-pop-badge rounded-2xl border border-success/40 bg-success-bg p-3 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[0.75rem] font-extrabold text-success">
                ✓ Question live in your Inbox &amp; Questions!
              </p>
              <p className="mt-0.5 truncate text-[0.875rem] font-extrabold text-ink-primary">
                {postedPrompt.text}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss posted question"
              onClick={() => setPostedPrompt(null)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[1.125rem] font-bold text-ink-muted cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setStoryText(postedPrompt.text)}
              className="press-tactile min-h-11 rounded-full bg-ink-primary px-2 text-[0.8125rem] font-extrabold text-white cursor-pointer"
            >
              Story card
            </button>
            <button
              type="button"
              onClick={() => copyQuick(`q-${postedPrompt.slug}`, postedPrompt.url)}
              className="press-tactile min-h-11 rounded-full bg-white px-2 text-[0.8125rem] font-extrabold text-ink-primary cursor-pointer"
            >
              {copiedKey === `q-${postedPrompt.slug}` ? "Copied!" : "Copy link"}
            </button>
            <Link
              href="/my-link"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-2 text-[0.8125rem] font-extrabold text-violet-deep"
            >
              <LinkPendingLabel>Questions</LinkPendingLabel>
            </Link>
          </div>
        </div>
      ) : null}

      {launchedDuel ? (
        <div className="animate-pop-badge rounded-2xl border border-violet-brand/40 bg-white p-3 shadow-[var(--shadow-note)]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[0.75rem] font-extrabold text-violet-deep">
                ✓ Live poll ready! Track votes in Inbox → Polls
              </p>
              <p className="mt-0.5 text-[0.9375rem] font-extrabold text-ink-primary">
                {launchedDuel.title}
              </p>
              <p className="text-[0.8125rem] font-semibold text-ink-secondary">
                {launchedDuel.a} vs {launchedDuel.b}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss launched poll"
              onClick={() => setLaunchedDuel(null)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-muted cursor-pointer"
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
              className="press-tactile min-h-11 rounded-full bg-surface-soft px-2 text-[0.8125rem] font-extrabold text-ink-primary cursor-pointer"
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

      {/* Game 1: Red Flag or Green Flag? */}
      {show("flags") ? (
        <Card as="section" padding="md" className="animate-hero-rise">
          <p className="text-[0.75rem] font-extrabold text-danger">
            🚩 RED FLAG OR GREEN FLAG?
          </p>
          <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
            Let friends judge it
          </h2>

          <div
            className="mt-3 rounded-2xl p-4 text-center shadow-[var(--shadow-note)]"
            style={{
              background: "linear-gradient(135deg, #064E3B 0%, #0F766E 48%, #B91C1C 100%)",
            }}
          >
            <p
              key={`flag-${flagTick}`}
              className="animate-question-swap text-[1.0625rem] leading-[1.35] font-extrabold text-white"
            >
              “{currentFlag}”
            </p>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setFlagIdx((i) => (i + 1) % RED_GREEN_FLAGS.length);
                setFlagTick((t) => t + 1);
              }}
            >
              ↻ Next
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setStoryText(`Red or Green Flag: ${currentFlag}`)}
            >
              Story card
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={creatingDuel !== null}
              onClick={() =>
                launchDuel(
                  "Red Flag or Green Flag?",
                  "Green Flag 🟢",
                  "Red Flag 🚩",
                  `flag-${flagIdx}`,
                  { description: currentFlag }
                )
              }
            >
              {creatingDuel === `flag-${flagIdx}` ? "Creating…" : "Poll it"}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Game 2: Hot Takes (Agree vs Disagree) */}
      {show("hottakes") ? (
        <Card as="section" padding="md">
          <p className="text-[0.75rem] font-extrabold text-coral-brand">
            🔥 HOT TAKES
          </p>
          <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
            Agree or Disagree?
          </h2>

          <div
            className="mt-3 rounded-2xl p-4 text-center shadow-[var(--shadow-note)]"
            style={{
              background: "linear-gradient(135deg, #450A0A 0%, #DC2626 55%, #F97316 100%)",
            }}
          >
            <p
              key={`ht-${hotTakeTick}`}
              className="animate-question-swap text-[1.0625rem] leading-[1.35] font-extrabold text-white"
            >
              “{currentHotTake}”
            </p>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setHotTakeIdx((i) => (i + 1) % HOT_TAKES_DECK.length);
                setHotTakeTick((t) => t + 1);
              }}
            >
              ↻ Next
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={postingPromptKey !== null}
              onClick={() => postPromptAsQuestion(`Hot take: ${currentHotTake} — thoughts?`, "hottake-q")}
            >
              {postingPromptKey === "hottake-q" ? "Posting…" : "Ask live"}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={creatingDuel !== null}
              onClick={() =>
                launchDuel(
                  "Agree or Disagree?",
                  "Agree 👍",
                  "Disagree 👎",
                  `ht-${hotTakeIdx}`,
                  { description: currentHotTake }
                )
              }
            >
              {creatingDuel === `ht-${hotTakeIdx}` ? "Creating…" : "Poll it"}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Game 3: New Year 2027 Icebreaker Deck */}
      {show("qa") ? (
        <Card as="section" padding="md">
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
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setPromptIdx((i) => (i + 1) % NEW_YEAR_PROMPTS.length);
                setSwapTick((t) => t + 1);
              }}
            >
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
              disabled={postingPromptKey !== null}
              onClick={() => postPromptAsQuestion(currentPrompt, "ny-q")}
            >
              {postingPromptKey === "ny-q" ? "Posting…" : "Ask live"}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Game 4: Vibe Modes (Confessions / Rate Me / Would You Rather) */}
      {show("qa") ? (
        <Card as="section" padding="md">
          <p className="text-[0.75rem] font-extrabold text-violet-deep">
            {activeVibeDeck.emoji} STORY Q&amp;A MODES
          </p>
          <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
            Confessions, Rate Me &amp; WYR
          </h2>

          <div
            className="mt-2.5 grid grid-cols-3 gap-1 rounded-full bg-surface-soft p-1 border border-surface-border"
            role="tablist"
            aria-label="Q&A deck mode"
          >
            {(Object.keys(VIBE_DECKS) as VibeMode[]).map((mode) => {
              const active = vibeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setVibeMode(mode);
                    setVibeIdx(0);
                    setVibeTick((t) => t + 1);
                  }}
                  className={`press-tactile min-h-10 rounded-full px-2 text-[0.75rem] font-extrabold cursor-pointer ${
                    active
                      ? "bg-ink-primary text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {VIBE_DECKS[mode].label}
                </button>
              );
            })}
          </div>

          <div
            className="mt-3 rounded-2xl p-4 text-center shadow-[var(--shadow-note)]"
            style={{
              background: "linear-gradient(135deg, #090518 0%, #DB2777 54%, #06B6D4 100%)",
            }}
          >
            <p
              key={`vibe-${vibeMode}-${vibeTick}`}
              className="animate-question-swap text-[1.0625rem] leading-[1.35] font-extrabold text-white"
            >
              “{currentVibePrompt}”
            </p>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setVibeIdx((i) => (i + 1) % activeVibeDeck.items.length);
                setVibeTick((t) => t + 1);
              }}
            >
              ↻ Shuffle
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setStoryText(currentVibePrompt)}
            >
              Story card
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={postingPromptKey !== null}
              onClick={() => postPromptAsQuestion(currentVibePrompt, "vibe-q")}
            >
              {postingPromptKey === "vibe-q" ? "Posting…" : "Ask live"}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Game 5: This or That Instant Duels */}
      {show("duels") ? (
        <Card as="section" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[0.75rem] font-extrabold text-coral-brand">
                ⚡ 1-TAP SOCIAL DUELS
              </p>
              <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
                This or That
              </h2>
            </div>
            <span className="rounded-full bg-surface-soft px-2.5 py-1 text-[0.6875rem] font-extrabold text-ink-secondary border border-surface-border">
              {visibleDuels.length} pairs
            </span>
          </div>

          <div
            className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="group"
            aria-label="Duel category"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "vibes", label: "Vibes" },
                { id: "movies", label: "Movies" },
                { id: "spicy", label: "Spicy" },
              ] as const
            ).map((t) => {
              const active = duelTag === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDuelTag(t.id)}
                  className={`press-tactile min-h-9 shrink-0 rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                    active
                      ? "border-ink-primary bg-ink-primary text-white"
                      : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <ul className="mt-3 grid grid-cols-1 gap-2">
            {visibleDuels.map((item) => {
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
                    className="press-tactile shrink-0 min-h-10 rounded-full bg-ink-primary px-3.5 text-[0.75rem] font-extrabold text-white disabled:opacity-60 cursor-pointer"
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
              {creatingDuel === "custom" ? "Launching…" : "Launch custom duel"}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Game 6: Movie Watchlist Roulette */}
      {show("roulette") ? (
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
              className="animate-inbox-pop mt-3 flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface-soft p-3"
            >
              <div className="flex items-center gap-3">
                {spinMovie.poster_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w185${spinMovie.poster_path}`}
                    alt=""
                    className="h-[92px] w-[62px] shrink-0 rounded-xl object-cover shadow-sm"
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
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={spinRoulette}
                  className="press-tactile min-h-11 rounded-full bg-ink-primary px-2 text-[0.75rem] font-extrabold text-white cursor-pointer"
                >
                  🎲 Spin
                </button>
                <button
                  type="button"
                  disabled={creatingDuel !== null}
                  onClick={() =>
                    launchDuel(
                      `Should I watch ${spinMovie.title}?`,
                      "Watch it! 🍿",
                      "Skip it 👋",
                      `roulette-${spinMovie.tmdb_id}`,
                      {
                        description: spinMovie.year
                          ? `${spinMovie.title} (${spinMovie.year})`
                          : spinMovie.title,
                        posterPathA: spinMovie.poster_path,
                        yearA: spinMovie.year,
                      }
                    )
                  }
                  className="press-tactile min-h-11 rounded-full bg-violet-brand px-2 text-[0.75rem] font-extrabold text-white disabled:opacity-60 cursor-pointer"
                >
                  {creatingDuel === `roulette-${spinMovie.tmdb_id}`
                    ? "Creating…"
                    : "Watch or Skip"}
                </button>
                <Link
                  href="/tiers"
                  className={buttonClasses({ variant: "secondary", size: "md" })}
                >
                  <LinkPendingLabel>Tiers</LinkPendingLabel>
                </Link>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-[0.875rem] text-ink-muted">
              Loading popular movies…
            </p>
          )}
        </Card>
      ) : null}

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
