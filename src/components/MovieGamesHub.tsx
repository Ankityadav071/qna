"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldInput } from "@/components/Field";
import { LinkPendingLabel } from "@/components/LinkPendingLabel";
import type { MovieStoryGameData } from "@/components/MovieStoryCardModal";

const MovieStoryCardModal = dynamic(
  () =>
    import("@/components/MovieStoryCardModal").then((m) => m.MovieStoryCardModal),
  { ssr: false }
);
import { DEFAULT_SITE_URL } from "@/lib/brand";
import {
  formatCountdown,
  getGameCategory,
  getPosterDisplayUrl,
  MAX_MOVIE_OPTIONS,
  MIN_MOVIE_OPTIONS,
  pickMovieQuestion,
  resizeMoviePoster,
  TIMER_PRESETS,
  TOPIC_CATEGORIES,
  type GameCategoryId,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { createClient } from "@/lib/supabase/client";

export interface MovieOptionDraft {
  tmdb_id: number | null;
  title: string;
  year: string | null;
  poster_path: string | null;
  custom_poster_url?: string | null;
  rating?: number | null;
}

export interface OwnedMovieGame {
  id: string;
  slug: string;
  title: string;
  status: "active" | "closed";
  mode: "poll" | "battle";
  current_round: number;
  closes_at: string | null;
  round_duration_minutes: number | null;
  round_history: RoundHistoryEntry[];
  winner_option_id: string | null;
  category: GameCategoryId;
  description: string | null;
  show_results_before_vote: boolean;
  created_at: string;
  options: Array<{
    id: string;
    title: string;
    year: string | null;
    poster_path: string | null;
    custom_poster_url?: string | null;
    vote_count: number;
    eliminated_in_round?: number | null;
  }>;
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

export function MovieGamesHub({
  userId,
  username,
  games,
  onGamesChange,
}: {
  userId: string;
  username: string;
  games: OwnedMovieGame[];
  onGamesChange: Dispatch<SetStateAction<OwnedMovieGame[]>>;
}) {
  const router = useRouter();
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );
  const setGames = onGamesChange;
  const [activeView, setActiveView] = useState<"polls" | "create">(
    games.length === 0 ? "create" : "polls"
  );

  // Create form state (3-step flow preserves all typed data across steps)
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [justCreatedGame, setJustCreatedGame] = useState<OwnedMovieGame | null>(null);
  const [mode, setMode] = useState<"poll" | "battle">("poll");
  const [timerMinutes, setTimerMinutes] = useState<number>(0);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [category, setCategory] = useState<GameCategoryId>("movie_night");
  const [title, setTitle] = useState("Which movie tonight?");
  const [description, setDescription] = useState("");
  const [showResultsBeforeVote, setShowResultsBeforeVote] = useState(false);
  const [swapTick, setSwapTick] = useState(0);

  const [trending, setTrending] = useState<MovieOptionDraft[]>([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<MovieOptionDraft[]>([]);
  const [tmdbConfigured, setTmdbConfigured] = useState<boolean | null>(null);
  const [searching, setSearching] = useState(false);

  const [manualTitle, setManualTitle] = useState("");
  const [manualYear, setManualYear] = useState("");
  const [manualPosterUrl, setManualPosterUrl] = useState<string | null>(null);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const manualFileRef = useRef<HTMLInputElement | null>(null);
  const draftFileRef = useRef<HTMLInputElement | null>(null);
  const activeDraftIndexRef = useRef<number | null>(null);

  const [drafts, setDrafts] = useState<MovieOptionDraft[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Live question editing state (movies stay locked once live)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategory, setEditCategory] = useState<GameCategoryId>("movie_night");
  const [editShowResults, setEditShowResults] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete inline confirmation & Story modal
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [storyGame, setStoryGame] = useState<MovieStoryGameData | null>(null);

  // Load cached TMDB trending movies once for quick 1-tap picks
  useEffect(() => {
    let cancelled = false;
    fetch("/api/tmdb/trending")
      .then((res) => res.json())
      .then((data: { configured?: boolean; results?: MovieOptionDraft[] }) => {
        if (cancelled) return;
        setTmdbConfigured(Boolean(data.configured));
        setTrending(data.results || []);
      })
      .catch(() => {
        if (!cancelled) setTrending([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced TMDB search
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(q)}`);
        const data = (await res.json()) as {
          ok?: boolean;
          configured?: boolean;
          results?: MovieOptionDraft[];
        };
        if (cancelled) return;
        setTmdbConfigured(Boolean(data.configured));
        setResults(data.results || []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search]);

  function addDraft(movie: MovieOptionDraft) {
    setError("");
    if (drafts.length >= MAX_MOVIE_OPTIONS) {
      setError(`You can add up to ${MAX_MOVIE_OPTIONS} movies per poll.`);
      return;
    }
    if (
      drafts.some(
        (d) =>
          d.title.toLowerCase() === movie.title.toLowerCase() &&
          (d.year || "") === (movie.year || "")
      )
    ) {
      setError("That movie is already in your poll.");
      return;
    }
    setDrafts((prev) => [...prev, movie]);
    setSearch("");
    setResults([]);
  }

  function addManualMovie() {
    const clean = manualTitle.trim();
    if (!clean) {
      setError("Enter a movie title first.");
      return;
    }
    const cleanYear = manualYear.trim();
    if (cleanYear && !/^[0-9]{4}$/.test(cleanYear)) {
      setError("Year must be 4 digits (e.g. 2024) or left blank.");
      return;
    }
    addDraft({
      tmdb_id: null,
      title: clean.slice(0, 100),
      year: cleanYear || null,
      poster_path: null,
      custom_poster_url: manualPosterUrl,
    });
    setManualTitle("");
    setManualYear("");
    setManualPosterUrl(null);
  }

  async function uploadPosterFile(file: File): Promise<string> {
    const { blob, ext, contentType } = await resizeMoviePoster(file);
    const path = `${userId}/poster-${Date.now()}-${Math.floor(
      Math.random() * 1000
    )}.${ext}`;
    const supabase = createClient();
    const { error: uploadErr } = await supabase.storage
      .from("movie-posters")
      .upload(path, blob, { contentType, upsert: true });

    if (uploadErr) {
      throw new Error("Could not upload poster. Try PNG, JPG, or WebP.");
    }
    const { data: pub } = supabase.storage
      .from("movie-posters")
      .getPublicUrl(path);
    return pub.publicUrl;
  }

  async function handleManualPosterChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploadingTarget("manual");
    try {
      const url = await uploadPosterFile(file);
      setManualPosterUrl(url);
      setStatus("Custom poster ready!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Poster upload failed.");
    } finally {
      setUploadingTarget(null);
      if (manualFileRef.current) manualFileRef.current.value = "";
    }
  }

  async function handleDraftPosterChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    const idx = activeDraftIndexRef.current;
    if (!file || idx === null) return;
    setError("");
    setUploadingTarget(`draft-${idx}`);
    try {
      const url = await uploadPosterFile(file);
      setDrafts((prev) =>
        prev.map((d, i) => (i === idx ? { ...d, custom_poster_url: url } : d))
      );
      setStatus("Custom poster updated!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Poster upload failed.");
    } finally {
      setUploadingTarget(null);
      activeDraftIndexRef.current = null;
      if (draftFileRef.current) draftFileRef.current.value = "";
    }
  }

  function moveDraft(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= drafts.length) return;
    setDrafts((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setStatus("");
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (!cleanTitle) {
      setError("Write a vote question for your movie poll.");
      return;
    }
    if (drafts.length < MIN_MOVIE_OPTIONS) {
      setError(`Add at least ${MIN_MOVIE_OPTIONS} movies to start a vote.`);
      return;
    }

    setCreating(true);
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const closesAtIso =
        timerMinutes > 0
          ? new Date(Date.now() + timerMinutes * 60_000).toISOString()
          : null;
      const { data: createdGame, error: gameErr } = await supabase
        .from("movie_games")
        .insert({
          user_id: userId,
          slug,
          title: cleanTitle.slice(0, 120),
          description: cleanDesc ? cleanDesc.slice(0, 120) : null,
          category,
          mode,
          current_round: 1,
          closes_at: closesAtIso,
          round_duration_minutes: mode === "battle" && timerMinutes > 0 ? timerMinutes : null,
          show_results_before_vote: showResultsBeforeVote,
          status: "active",
        })
        .select(
          "id, slug, title, status, mode, current_round, closes_at, round_duration_minutes, round_history, winner_option_id, category, description, show_results_before_vote, created_at"
        )
        .single();

      if (gameErr || !createdGame) {
        setError("Could not create game right now. Please try again.");
        return;
      }

      const rows = drafts.map((d, idx) => ({
        game_id: createdGame.id,
        tmdb_id: d.tmdb_id,
        title: d.title,
        year: d.year,
        poster_path: d.poster_path,
        custom_poster_url: d.custom_poster_url ?? null,
        position: idx,
      }));

      const { data: createdOptions, error: optErr } = await supabase
        .from("movie_game_options")
        .insert(rows)
        .select("id, title, year, poster_path, custom_poster_url, vote_count, eliminated_in_round");

      if (optErr) {
        await supabase.from("movie_games").delete().eq("id", createdGame.id);
        setError("Could not save movie choices. Please try again.");
        return;
      }

      const ownedCreated: OwnedMovieGame = {
        id: createdGame.id,
        slug: createdGame.slug,
        title: createdGame.title,
        status: createdGame.status as "active" | "closed",
        mode: (createdGame.mode as "poll" | "battle") || "poll",
        current_round: createdGame.current_round ?? 1,
        closes_at: createdGame.closes_at ?? null,
        round_duration_minutes: createdGame.round_duration_minutes ?? null,
        round_history: Array.isArray(createdGame.round_history)
          ? (createdGame.round_history as RoundHistoryEntry[])
          : [],
        winner_option_id: createdGame.winner_option_id ?? null,
        category: (createdGame.category as GameCategoryId) || "movie_night",
        description: createdGame.description ?? null,
        show_results_before_vote: Boolean(createdGame.show_results_before_vote),
        created_at: createdGame.created_at,
        options: createdOptions || [],
      };

      setGames((prev) => [ownedCreated, ...prev]);
      setJustCreatedGame(ownedCreated);
      setStoryGame({
        slug: ownedCreated.slug,
        title: ownedCreated.title,
        description: ownedCreated.description,
        category: ownedCreated.category,
        mode: ownedCreated.mode,
        status: ownedCreated.status,
        current_round: ownedCreated.current_round,
        winner_option_id: ownedCreated.winner_option_id,
        round_history: ownedCreated.round_history,
        options: ownedCreated.options,
      });
      setDrafts([]);
      setDescription("");
      setCreateStep(1);
      setTitle(mode === "battle" ? "Vote OUT the weakest movie!" : getGameCategory(category).defaultTitle);
      setStatus(
        mode === "battle"
          ? "Elimination Battle live! Copy the link or share a Story card below."
          : "Poll created! Copy the link or share a Story card below."
      );
      setActiveView("polls");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  function startEdit(game: OwnedMovieGame) {
    setError("");
    setStatus("");
    setEditingId(game.id);
    setEditTitle(game.title);
    setEditDesc(game.description || "");
    setEditCategory(game.category);
    setEditShowResults(game.show_results_before_vote);
  }

  async function saveEdit(gameId: string) {
    const cleanTitle = editTitle.trim();
    const cleanDesc = editDesc.trim();
    if (!cleanTitle) {
      setError("Poll question cannot be empty.");
      return;
    }
    setSavingEdit(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: upErr } = await supabase
        .from("movie_games")
        .update({
          title: cleanTitle.slice(0, 120),
          description: cleanDesc ? cleanDesc.slice(0, 120) : null,
          category: editCategory,
          show_results_before_vote: editShowResults,
        })
        .eq("id", gameId);

      if (upErr) {
        setError("Could not update poll question right now.");
        return;
      }

      setGames((prev) =>
        prev.map((g) =>
          g.id === gameId
            ? {
                ...g,
                title: cleanTitle.slice(0, 120),
                description: cleanDesc ? cleanDesc.slice(0, 120) : null,
                category: editCategory,
                show_results_before_vote: editShowResults,
              }
            : g
        )
      );
      setEditingId(null);
      setStatus("Live question updated! (Movies stay locked.)");
      router.refresh();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCopyGame(slug: string) {
    try {
      await navigator.clipboard.writeText(`${origin}/g/${slug}`);
      setCopiedSlug(slug);
      setStatus("Vote link copied!");
      window.setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      setStatus(`Copy manually: ${origin}/g/${slug}`);
    }
  }

  async function handleAdvanceGame(game: OwnedMovieGame) {
    setAdvancingId(game.id);
    setError("");
    setStatus("");
    try {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("advance_movie_game", {
        p_game_id: game.id,
      });
      const res = data as {
        ok?: boolean;
        game?: {
          status: "active" | "closed";
          mode: "poll" | "battle";
          current_round: number;
          closes_at: string | null;
          round_history: RoundHistoryEntry[];
          winner_option_id: string | null;
        };
        options?: OwnedMovieGame["options"];
      } | null;

      if (rpcErr || !res?.ok || !res.game) {
        setError("Could not update this game right now.");
        return;
      }

      const updatedGame: OwnedMovieGame = {
        ...game,
        status: res.game.status,
        current_round: res.game.current_round,
        closes_at: res.game.closes_at,
        round_history: res.game.round_history || [],
        winner_option_id: res.game.winner_option_id,
        options: res.options || game.options,
      };

      setGames((prev) => prev.map((g) => (g.id === game.id ? updatedGame : g)));
      setStatus(
        updatedGame.status === "closed"
          ? "Winner crowned! Share your Winner Story Card."
          : `Round ${updatedGame.current_round - 1} done! Share the next-round Story Card.`
      );
      setStoryGame({
        slug: updatedGame.slug,
        title: updatedGame.title,
        description: updatedGame.description,
        category: updatedGame.category,
        mode: updatedGame.mode,
        status: updatedGame.status,
        current_round: updatedGame.current_round,
        winner_option_id: updatedGame.winner_option_id,
        round_history: updatedGame.round_history,
        options: updatedGame.options,
        defaultLayout: updatedGame.status === "closed" ? "winner" : "round",
      });
      router.refresh();
    } finally {
      setAdvancingId(null);
    }
  }

  async function handleToggleStatus(game: OwnedMovieGame) {
    const prevStatus = game.status;
    const nextStatus = game.status === "active" ? "closed" : "active";
    setGames((prev) =>
      prev.map((g) => (g.id === game.id ? { ...g, status: nextStatus } : g))
    );
    setStatus(nextStatus === "closed" ? "Poll paused." : "Poll reopened!");
    const supabase = createClient();
    const { error: upErr } = await supabase
      .from("movie_games")
      .update({ status: nextStatus })
      .eq("id", game.id);
    if (upErr) {
      setGames((prev) =>
        prev.map((g) => (g.id === game.id ? { ...g, status: prevStatus } : g))
      );
      setStatus("");
      setError("Could not update poll status.");
      return;
    }
    router.refresh();
  }

  async function handleDelete(gameId: string) {
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("movie_games")
      .delete()
      .eq("id", gameId);
    if (delErr) {
      setError("Could not delete this game right now.");
      return;
    }
    setGames((prev) => prev.filter((g) => g.id !== gameId));
    setConfirmDeleteId(null);
    setStatus("Game deleted.");
    router.refresh();
  }

  const liveCount = games.filter((g) => g.status === "active").length;
  const totalAllVotes = games.reduce(
    (sum, g) =>
      sum + g.options.reduce((s, o) => s + (o.eliminated_in_round ? 0 : o.vote_count), 0),
    0
  );
  const winnersCount = games.filter((g) => g.status === "closed").length;

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={draftFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleDraftPosterChange}
        className="sr-only"
        aria-label="Upload custom poster for selected movie"
      />

      {/* Simple 2-view switcher so Movies page stays clean */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-full bg-white/95 p-1 shadow-[var(--shadow-note)]"
        role="tablist"
        aria-label="Movie polls view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeView === "polls"}
          onClick={() => setActiveView("polls")}
          className={`press-tactile min-h-11 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            activeView === "polls"
              ? "bg-ink-primary text-white shadow-sm"
              : "text-ink-secondary hover:text-ink-primary"
          }`}
        >
          My Polls ({games.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === "create"}
          onClick={() => setActiveView("create")}
          className={`press-tactile min-h-11 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            activeView === "create"
              ? "bg-violet-brand text-white shadow-sm"
              : "text-ink-secondary hover:text-ink-primary"
          }`}
        >
          + Create New
        </button>
      </div>

      {/* Immediate post-create share banner */}
      {justCreatedGame && activeView === "polls" ? (
        <Card
          as="section"
          padding="md"
          className="animate-pop-badge border border-violet-brand/40 bg-surface-soft"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[0.8125rem] font-extrabold text-success">
                {justCreatedGame.mode === "battle"
                  ? "Battle is live!"
                  : "Poll is live!"}
              </p>
              <h2 className="mt-0.5 truncate text-[1.0625rem] font-extrabold text-ink-primary">
                {justCreatedGame.title}
              </h2>
              <p className="mt-0.5 text-[0.8125rem] text-ink-secondary">
                {justCreatedGame.options.length} movies ready for votes.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss new poll banner"
              onClick={() => setJustCreatedGame(null)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[1.125rem] font-bold text-ink-secondary cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() =>
                setStoryGame({
                  slug: justCreatedGame.slug,
                  title: justCreatedGame.title,
                  description: justCreatedGame.description,
                  category: justCreatedGame.category,
                  mode: justCreatedGame.mode,
                  status: justCreatedGame.status,
                  current_round: justCreatedGame.current_round,
                  winner_option_id: justCreatedGame.winner_option_id,
                  round_history: justCreatedGame.round_history,
                  options: justCreatedGame.options,
                })
              }
            >
              Share story
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => handleCopyGame(justCreatedGame.slug)}
            >
              {copiedSlug === justCreatedGame.slug ? "Copied!" : "Copy link"}
            </Button>
          </div>
        </Card>
      ) : null}

      {games.length > 0 && activeView === "polls" ? (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/92 px-3 py-2 text-center shadow-[var(--shadow-note)]">
            <p className="text-[1.125rem] leading-none font-extrabold text-violet-deep">
              {liveCount}
            </p>
            <p className="mt-1 text-[0.8125rem] font-bold text-ink-muted">Live</p>
          </div>
          <div className="rounded-2xl bg-white/92 px-3 py-2 text-center shadow-[var(--shadow-note)]">
            <p className="text-[1.125rem] leading-none font-extrabold text-ink-primary">
              {totalAllVotes}
            </p>
            <p className="mt-1 text-[0.8125rem] font-bold text-ink-muted">Votes</p>
          </div>
          <div className="rounded-2xl bg-white/92 px-3 py-2 text-center shadow-[var(--shadow-note)]">
            <p className="text-[1.125rem] leading-none font-extrabold text-[#B45309]">
              {winnersCount}
            </p>
            <p className="mt-1 text-[0.8125rem] font-bold text-ink-muted">Done</p>
          </div>
        </div>
      ) : null}

      {status && activeView === "polls" && !justCreatedGame ? (
        <p
          role="status"
          className="rounded-2xl border border-success/40 bg-success-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-success"
        >
          {status}
        </p>
      ) : null}

      {activeView === "create" ? (
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-section text-ink-primary">Create Movie Poll</h1>
            <p className="mt-0.5 text-[0.875rem] text-ink-secondary">
              Step {createStep} of 3 · your progress stays saved as you switch steps.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-surface-soft px-3 py-1 text-[0.8125rem] font-extrabold text-violet-deep">
            {drafts.length}/{MAX_MOVIE_OPTIONS}
          </span>
        </div>

        {/* 3-step indicator */}
        <div
          className="mt-3 grid grid-cols-3 gap-1.5"
          role="navigation"
          aria-label="Poll creation steps"
        >
          {(
            [
              { id: 1, label: "1. Question" },
              { id: 2, label: "2. Movies" },
              { id: 3, label: "3. Options" },
            ] as const
          ).map((step) => {
            const active = createStep === step.id;
            const done = createStep > step.id;
            return (
              <button
                key={step.id}
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  setError("");
                  setCreateStep(step.id);
                }}
                className={`press-tactile min-h-11 rounded-xl border px-2 text-[0.8125rem] font-extrabold cursor-pointer ${
                  active
                    ? "border-violet-brand bg-violet-brand text-white"
                    : done
                    ? "border-violet-brand/35 bg-surface-soft text-violet-deep"
                    : "border-surface-border bg-white text-ink-secondary"
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCreate} className="mt-4 flex flex-col gap-4" noValidate>
          {createStep === 1 ? (
            <>
              <div>
                <span className="mb-1.5 block text-[0.875rem] font-extrabold text-ink-primary">
                  Pick format
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-soft p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("poll");
                      if (title === "Vote OUT the weakest movie!") {
                        setTitle(getGameCategory(category).defaultTitle);
                      }
                    }}
                    className={`press-tactile min-h-11 rounded-xl px-2 text-[0.8125rem] font-extrabold cursor-pointer ${
                      mode === "poll"
                        ? "bg-ink-primary text-white shadow-sm"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    Classic Vote
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("battle");
                      if (title === getGameCategory(category).defaultTitle) {
                        setTitle("Vote OUT the weakest movie!");
                      }
                      setSwapTick((t) => t + 1);
                    }}
                    className={`press-tactile min-h-11 rounded-xl px-2 text-[0.8125rem] font-extrabold cursor-pointer ${
                      mode === "battle"
                        ? "bg-danger text-white shadow-sm"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    Battle Mode
                  </button>
                </div>
                <p className="mt-1.5 text-[0.8125rem] text-ink-secondary">
                  {mode === "battle"
                    ? "Most-voted movie is eliminated each round until 1 winner stays."
                    : "Most-voted movie wins when you close the poll or timer ends."}
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="game-title"
                    className="text-[0.875rem] font-extrabold text-ink-primary"
                  >
                    Vote question
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setTitle((curr) => pickMovieQuestion(curr));
                      setSwapTick((t) => t + 1);
                    }}
                    className="press-tactile inline-flex min-h-11 items-center gap-1 rounded-full bg-surface-soft px-3.5 text-[0.8125rem] font-extrabold text-violet-deep hover:bg-[#eee8f9] cursor-pointer"
                  >
                    <span aria-hidden="true">↻</span>
                    <span>Shuffle</span>
                  </button>
                </div>
                <input
                  id="game-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Write any custom poll question..."
                  className={`min-h-12 w-full rounded-2xl border border-surface-border-strong bg-white px-3.5 py-2.5 text-[1rem] font-bold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none focus:ring-2 focus:ring-violet-brand/25 ${
                    swapTick > 0 ? "animate-question-swap" : ""
                  }`}
                  key={`gt-${swapTick}`}
                />
              </div>

              {error ? (
                <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
                  {error}
                </p>
              ) : null}

              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => {
                  if (!title.trim()) {
                    setError("Write a vote question first.");
                    return;
                  }
                  setError("");
                  setCreateStep(2);
                }}
              >
                Next: Add movies
              </Button>
            </>
          ) : null}

          {createStep === 2 ? (
            <>
              <p className="text-[0.875rem] font-extrabold text-ink-primary">
                Add {MIN_MOVIE_OPTIONS}–{MAX_MOVIE_OPTIONS} movies
              </p>

              {/* TMDB Trending quick-add strip */}
              {trending.length > 0 ? (
                <div>
                  <span className="mb-1.5 block text-[0.8125rem] font-extrabold text-ink-secondary">
                    Trending this week · tap to add
                  </span>
                  <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1.5 snap-x">
                    {trending.map((movie) => {
                      const alreadyAdded = drafts.some(
                        (d) =>
                          d.title.toLowerCase() === movie.title.toLowerCase() &&
                          (d.year || "") === (movie.year || "")
                      );
                      return (
                        <button
                          key={`trend-${movie.tmdb_id}`}
                          type="button"
                          disabled={alreadyAdded || drafts.length >= MAX_MOVIE_OPTIONS}
                          onClick={() => addDraft(movie)}
                          className={`press-tactile flex w-[76px] shrink-0 flex-col gap-1 text-left ${
                            alreadyAdded ? "opacity-45 cursor-default" : "cursor-pointer"
                          }`}
                        >
                          <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-surface-border bg-surface-soft">
                            {movie.poster_path ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                            {movie.rating ? (
                              <span className="absolute top-1 left-1 rounded-full bg-black/75 px-1.5 py-0.5 text-[0.6875rem] font-extrabold text-amber-brand">
                                ★ {movie.rating}
                              </span>
                            ) : null}
                          </div>
                          <span className="line-clamp-1 text-[0.8125rem] font-bold text-ink-primary">
                            {movie.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* TMDB live search */}
              <div>
                <FieldInput
                  id="tmdb-search"
                  label="Search TMDB movies"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (e.target.value.trim().length < 2) setResults([]);
                  }}
                  placeholder="Interstellar, Dune, 3 Idiots, RRR…"
                />
                {searching ? (
                  <p className="mt-1.5 text-[0.8125rem] font-semibold text-ink-muted">
                    Searching TMDB…
                  </p>
                ) : null}
                {tmdbConfigured === false && search.trim().length >= 2 ? (
                  <p className="mt-1.5 rounded-xl border border-surface-border bg-surface-soft px-3 py-2 text-[0.8125rem] font-semibold text-ink-secondary">
                    TMDB search is unavailable — add custom movies below.
                  </p>
                ) : null}
                {results.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-1.5 rounded-2xl border border-surface-border bg-surface-soft p-2">
                    {results.map((movie) => (
                      <li key={`${movie.tmdb_id}-${movie.title}`}>
                        <button
                          type="button"
                          onClick={() => addDraft(movie)}
                          className="flex min-h-12 w-full items-center gap-2.5 rounded-xl bg-white p-2 text-left hover:bg-[#f2ecfc] cursor-pointer"
                        >
                          {movie.poster_path ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                              alt=""
                              width={34}
                              height={50}
                              className="h-12 w-8 shrink-0 rounded-md object-cover"
                            />
                          ) : (
                            <span className="inline-flex h-12 w-8 shrink-0 items-center justify-center rounded-md bg-violet-brand/15 text-[0.8125rem] font-extrabold text-violet-deep">
                              +
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.875rem] font-bold text-ink-primary">
                              {movie.title}
                            </span>
                            {movie.year ? (
                              <span className="text-[0.8125rem] text-ink-muted">
                                {movie.year}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-[0.8125rem] font-extrabold text-violet-deep">
                            + Add
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {/* Custom movie + custom poster upload */}
              <details className="rounded-2xl border border-surface-border bg-surface-soft">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3.5 py-2 text-[0.8125rem] font-extrabold text-ink-primary">
                  <span>+ Add custom movie / upload poster</span>
                  <span className="text-ink-muted" aria-hidden="true">▾</span>
                </summary>
                <div className="border-t border-surface-border p-3">
                  <div className="grid grid-cols-[1fr_84px] gap-2">
                    <input
                      id="manual-movie"
                      type="text"
                      maxLength={100}
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="Any movie title"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addManualMovie();
                        }
                      }}
                      className="min-h-11 w-full rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none"
                    />
                    <input
                      id="manual-movie-year"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={manualYear}
                      onChange={(e) =>
                        setManualYear(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))
                      }
                      placeholder="Year"
                      aria-label="Movie release year (optional)"
                      className="min-h-11 w-full rounded-xl border border-surface-border-strong bg-white px-2.5 py-2 text-[1rem] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none"
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <input
                      ref={manualFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleManualPosterChange}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => manualFileRef.current?.click()}
                      disabled={uploadingTarget === "manual"}
                      className="press-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full border border-surface-border-strong bg-white px-3.5 text-[0.8125rem] font-extrabold text-violet-deep hover:bg-[#eee8f9] cursor-pointer"
                    >
                      {manualPosterUrl ? "✓ Poster attached" : "+ Upload poster"}
                      {uploadingTarget === "manual" ? "…" : ""}
                    </button>
                    {manualPosterUrl ? (
                      <button
                        type="button"
                        onClick={() => setManualPosterUrl(null)}
                        className="min-h-11 px-3 text-[0.8125rem] font-bold text-danger cursor-pointer"
                      >
                        Clear
                      </button>
                    ) : null}
                    <div className="flex-1" />
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={addManualMovie}
                    >
                      Add movie
                    </Button>
                  </div>
                </div>
              </details>

              {/* Selected movies list */}
              {drafts.length > 0 ? (
                <ul className="flex flex-col gap-2" aria-label="Selected movies">
                  {drafts.map((movie, idx) => {
                    const thumb = getPosterDisplayUrl(
                      movie.poster_path,
                      movie.custom_poster_url,
                      "w92"
                    );
                    return (
                      <li
                        key={`${movie.title}-${idx}`}
                        className="animate-inbox-pop flex items-center gap-2 rounded-2xl border border-surface-border bg-surface-soft px-2.5 py-2"
                      >
                        <button
                          type="button"
                          title="Upload custom poster"
                          aria-label={`Change poster for ${movie.title}`}
                          onClick={() => {
                            activeDraftIndexRef.current = idx;
                            draftFileRef.current?.click();
                          }}
                          className="relative h-12 w-11 shrink-0 overflow-hidden rounded-md border border-black/10 bg-violet-brand/15 cursor-pointer"
                        >
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[0.8125rem] font-extrabold text-violet-deep">
                              +
                            </span>
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.875rem] font-bold text-ink-primary">
                            {movie.title}
                          </p>
                          <p className="text-[0.8125rem] font-medium text-ink-muted">
                            {movie.year || "No year"}
                            {movie.custom_poster_url ? " · Custom poster" : ""}
                            {uploadingTarget === `draft-${idx}` ? " · Uploading…" : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveDraft(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Move ${movie.title} up`}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[1rem] font-bold text-ink-secondary disabled:opacity-30 cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveDraft(idx, 1)}
                            disabled={idx === drafts.length - 1}
                            aria-label={`Move ${movie.title} down`}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[1rem] font-bold text-ink-secondary disabled:opacity-30 cursor-pointer"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDrafts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${movie.title}`}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-danger-bg text-[1.125rem] font-bold text-danger cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-2xl border border-dashed border-surface-border-strong bg-surface-soft p-4 text-center text-[0.8125rem] font-semibold text-ink-secondary">
                  Tap a trending movie or search above to add at least {MIN_MOVIE_OPTIONS}.
                </p>
              )}

              {error ? (
                <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
                  {error}
                </p>
              ) : null}

              <div className="grid grid-cols-[auto_1fr] gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    setError("");
                    setCreateStep(1);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={() => {
                    if (drafts.length < MIN_MOVIE_OPTIONS) {
                      setError(`Add at least ${MIN_MOVIE_OPTIONS} movies to continue.`);
                      return;
                    }
                    setError("");
                    setCreateStep(3);
                  }}
                >
                  Next: Options ({drafts.length})
                </Button>
              </div>
            </>
          ) : null}

          {createStep === 3 ? (
            <>
              <div className="rounded-2xl bg-surface-soft p-3.5">
                <p className="text-[0.8125rem] font-extrabold text-violet-deep">
                  {mode === "battle" ? "Battle Mode" : "Classic Vote"} · {drafts.length} movies
                </p>
                <p className="mt-0.5 text-[1rem] font-extrabold text-ink-primary">
                  {title.trim() || "Untitled poll"}
                </p>
              </div>

              <div>
                <span className="mb-1.5 block text-[0.8125rem] font-extrabold text-ink-primary">
                  {mode === "battle" ? "Auto-advance each round" : "Close voting"}
                </span>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 snap-x">
                  {TIMER_PRESETS.map((preset) => {
                    const active = timerMinutes === preset.minutes;
                    return (
                      <button
                        key={preset.minutes}
                        type="button"
                        onClick={() => setTimerMinutes(preset.minutes)}
                        className={`press-tactile shrink-0 min-h-11 rounded-full border px-3.5 text-[0.8125rem] font-extrabold snap-start cursor-pointer ${
                          active
                            ? "border-violet-brand bg-violet-brand text-white"
                            : "border-surface-border bg-white text-ink-secondary hover:bg-[#eee8f9]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[0.8125rem] font-extrabold text-ink-primary">
                  Topic tag (optional)
                </span>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 snap-x">
                  {TOPIC_CATEGORIES.map((cat) => {
                    const selected = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`press-tactile inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-3.5 text-[0.8125rem] font-extrabold cursor-pointer ${
                          selected
                            ? "border-ink-primary bg-ink-primary text-white"
                            : "border-surface-border bg-white text-ink-secondary hover:bg-[#eee8f9]"
                        }`}
                      >
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <FieldInput
                id="game-desc"
                label="Short note (optional)"
                maxLength={120}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Friday night watch party — vote fast!"
              />

              <label className="flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-xl border border-surface-border bg-white px-3.5 py-2">
                <span className="text-[0.875rem] font-bold text-ink-primary">
                  Show live results before voting
                </span>
                <input
                  type="checkbox"
                  checked={showResultsBeforeVote}
                  onChange={(e) => setShowResultsBeforeVote(e.target.checked)}
                  className="h-5 w-5 accent-violet-brand"
                />
              </label>

              {error ? (
                <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
                  {error}
                </p>
              ) : null}

              <div className="grid grid-cols-[auto_1fr] gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    setError("");
                    setCreateStep(2);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={creating}
                >
                  {creating
                    ? "Creating…"
                    : `Create poll (${drafts.length})`}
                </Button>
              </div>
            </>
          ) : null}
        </form>
      </Card>
      ) : null}

      {activeView === "polls" ? (games.length === 0 ? (
        <Card as="section" padding="lg" className="text-center">
          <p className="text-[1rem] font-extrabold text-ink-primary">
            No movie polls yet
          </p>
          <p className="mt-1 text-[0.875rem] text-ink-secondary">
            Pick 2–{MAX_MOVIE_OPTIONS} movies, share your link, and watch votes roll in live!
          </p>
          <div className="mt-4">
            <Button
              type="button"
              variant="primary"
              size="md"
              fullWidth
              onClick={() => setActiveView("create")}
            >
              + Create your first poll
            </Button>
          </div>
        </Card>
      ) : (
        <ul className="flex flex-col gap-4" aria-label="Your movie games">
          {games.map((game) => {
            const isBattle = game.mode === "battle";
            const total = game.options.reduce(
              (sum, o) => sum + (o.eliminated_in_round ? 0 : o.vote_count),
              0
            );
            const maxVotes = Math.max(
              0,
              ...game.options.map((o) => (o.eliminated_in_round ? 0 : o.vote_count))
            );
            const cat = getGameCategory(game.category);
            const isEditing = editingId === game.id;
            const countdownLabel =
              game.status === "active" ? formatCountdown(game.closes_at) : null;
            const aliveCount = game.options.filter(
              (o) => !o.eliminated_in_round
            ).length;

            return (
              <li key={game.id} className="animate-inbox-pop">
                <Card as="article" padding="md">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[0.75rem] font-extrabold text-violet-deep">
                          {isBattle
                            ? `⚔️ Battle R${game.current_round}`
                            : `${cat.emoji} ${cat.label}`}{" "}
                          · {game.status === "active" ? "Live" : "Closed"} · {total}{" "}
                          {total === 1 ? "vote" : "votes"}
                          {isBattle ? ` · ${aliveCount} left` : ` · ${game.options.length} movies`}
                        </p>
                        {countdownLabel ? (
                          <span className="rounded-full bg-danger-bg px-2 py-0.5 text-[0.6875rem] font-extrabold text-danger">
                            ⏱ {countdownLabel}
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
                        {game.title}
                      </h2>
                      <p className="mt-0.5 text-[0.75rem] font-bold text-ink-secondary">
                        {(() => {
                          const winner = game.options.find(
                            (o) => game.winner_option_id && o.id === game.winner_option_id
                          );
                          const leader =
                            winner ||
                            game.options.find(
                              (o) =>
                                !o.eliminated_in_round &&
                                maxVotes > 0 &&
                                o.vote_count === maxVotes
                            );
                          if (!leader) return "Report: waiting for first vote";
                          if (winner) return `🏆 Winner: ${winner.title} (${winner.vote_count})`;
                          return isBattle
                            ? `⚠️ Most voted out: ${leader.title} (${leader.vote_count})`
                            : `★ Leading: ${leader.title} (${leader.vote_count})`;
                        })()}
                      </p>
                      {game.description ? (
                        <p className="mt-0.5 text-[0.8125rem] text-ink-secondary">
                          {game.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Live question editor (movies stay locked!) */}
                  {isEditing ? (
                    <div className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-violet-brand/35 bg-surface-soft p-3">
                      <p className="text-[0.75rem] font-extrabold text-violet-deep">
                        Edit live question · movies stay locked
                      </p>
                      <input
                        type="text"
                        maxLength={120}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Edit poll question"
                        className="w-full rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-bold text-ink-primary focus:border-violet-brand focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={120}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        placeholder="Optional short note"
                        aria-label="Edit poll description"
                        className="w-full rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-medium text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none"
                      />
                      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 snap-x">
                        {TOPIC_CATEGORIES.map((c) => (
                          <button
                            key={`edit-cat-${c.id}`}
                            type="button"
                            onClick={() => setEditCategory(c.id)}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[0.6875rem] font-extrabold cursor-pointer ${
                              editCategory === c.id
                                ? "border-ink-primary bg-ink-primary text-white"
                                : "border-surface-border bg-white text-ink-secondary"
                            }`}
                          >
                            {c.emoji} {c.label}
                          </button>
                        ))}
                      </div>
                      <label className="flex cursor-pointer items-center justify-between gap-2 text-[0.8125rem] font-bold text-ink-primary">
                        <span>Show live results before voting</span>
                        <input
                          type="checkbox"
                          checked={editShowResults}
                          onChange={(e) => setEditShowResults(e.target.checked)}
                          className="h-4.5 w-4.5 accent-violet-brand"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          onClick={() => setEditingId(null)}
                          disabled={savingEdit}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          onClick={() => saveEdit(game.id)}
                          disabled={savingEdit}
                        >
                          {savingEdit ? "Saving..." : "Save"}
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <ul className="mt-3 space-y-1.5">
                    {game.options.map((opt) => {
                      const isOut = Boolean(opt.eliminated_in_round);
                      const pct =
                        total > 0 && !isOut
                          ? Math.round((opt.vote_count / total) * 100)
                          : 0;
                      const isLeader =
                        !isOut && maxVotes > 0 && opt.vote_count === maxVotes;
                      const isWinner = game.winner_option_id === opt.id;
                      const thumb = getPosterDisplayUrl(
                        opt.poster_path,
                        opt.custom_poster_url,
                        "w92"
                      );
                      return (
                        <li
                          key={opt.id}
                          className={`rounded-xl p-2 ${
                            isOut
                              ? "bg-surface-soft/60 opacity-60"
                              : isWinner
                              ? "border border-amber-brand bg-surface-tint"
                              : isLeader && isBattle
                              ? "bg-danger-bg"
                              : isLeader
                              ? "bg-surface-tint"
                              : "bg-surface-soft"
                          }`}
                        >
                          <div className="flex items-center gap-2 text-[0.875rem] font-bold">
                            {thumb ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={thumb}
                                alt=""
                                loading="lazy"
                                className="h-8 w-5.5 shrink-0 rounded-sm object-cover"
                              />
                            ) : null}
                            <span
                              className={`min-w-0 flex-1 truncate ${
                                isOut
                                  ? "text-ink-muted line-through"
                                  : "text-ink-primary"
                              }`}
                            >
                              {isWinner ? "🏆 " : isLeader && !isBattle ? "★ " : ""}
                              {opt.title}
                            </span>
                            {isOut ? (
                              <span className="shrink-0 text-[0.6875rem] font-extrabold text-danger">
                                OUT R{opt.eliminated_in_round}
                              </span>
                            ) : (
                              <span className="shrink-0 text-violet-deep">
                                {pct}% ({opt.vote_count})
                              </span>
                            )}
                          </div>
                          {!isOut ? (
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                              <div
                                className={`vote-bar-fill h-full rounded-full ${
                                  isBattle && isLeader
                                    ? "bg-danger"
                                    : isWinner || isLeader
                                    ? "bg-coral-brand"
                                    : "bg-violet-brand"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>

                  {isBattle && game.round_history.length > 0 ? (
                    <div className="mt-2.5 rounded-xl bg-surface-soft px-3 py-2">
                      <p className="text-[0.6875rem] font-extrabold text-ink-secondary">
                        Voted out history
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {game.round_history.map((h) => (
                          <span
                            key={`hist-${game.id}-${h.round}`}
                            className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[0.6875rem] font-bold text-ink-primary shadow-2xs"
                          >
                            R{h.round}: {h.eliminated_title} ({h.votes})
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-col gap-2">
                    {game.status === "active" ? (
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        fullWidth
                        onClick={() => handleAdvanceGame(game)}
                        disabled={advancingId === game.id}
                      >
                        {advancingId === game.id
                          ? "Updating..."
                          : isBattle
                          ? `Eliminate top movie & start R${game.current_round + 1}`
                          : "Close & crown Winner"}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant={game.status === "active" ? "secondary" : "primary"}
                      size="md"
                      fullWidth
                      onClick={() => handleCopyGame(game.slug)}
                    >
                      {copiedSlug === game.slug ? "Copied!" : "Copy vote link"}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      fullWidth
                      onClick={() =>
                        setStoryGame({
                          slug: game.slug,
                          title: game.title,
                          description: game.description,
                          category: game.category,
                          mode: game.mode,
                          status: game.status,
                          current_round: game.current_round,
                          winner_option_id: game.winner_option_id,
                          round_history: game.round_history,
                          options: game.options,
                        })
                      }
                    >
                      {game.status === "closed"
                        ? "🏆 Winner Story card"
                        : isBattle
                        ? "Share Round Story card"
                        : "Share Story card"}
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/g/${game.slug}`}
                        className={buttonClasses({
                          variant: "secondary",
                          size: "md",
                        })}
                      >
                        <LinkPendingLabel>Open poll</LinkPendingLabel>
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        onClick={() => startEdit(game)}
                      >
                        Edit question
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {!isBattle ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="md"
                          onClick={() => handleToggleStatus(game)}
                        >
                          {game.status === "active" ? "Pause poll" : "Reopen"}
                        </Button>
                      ) : (
                        <Link
                          href={`/g/${game.slug}`}
                          className={buttonClasses({ variant: "ghost", size: "md" })}
                        >
                          <LinkPendingLabel>View bracket</LinkPendingLabel>
                        </Link>
                      )}
                      {confirmDeleteId === game.id ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="md"
                          onClick={() => handleDelete(game.id)}
                        >
                          Confirm delete
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="danger"
                          size="md"
                          onClick={() => setConfirmDeleteId(game.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )) : null}

      {storyGame ? (
        <MovieStoryCardModal
          open
          username={username}
          game={storyGame}
          onClose={() => setStoryGame(null)}
          onExported={() => setStatus("Story card ready for Instagram!")}
        />
      ) : null}
    </div>
  );
}
