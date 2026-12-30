"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldInput } from "@/components/Field";
import { DEFAULT_SITE_URL } from "@/lib/brand";
import { renderMovieBattleBlob } from "@/lib/movie-story-card";
import { createClient } from "@/lib/supabase/client";

export interface MovieOptionDraft {
  tmdb_id: number | null;
  title: string;
  year: string | null;
  poster_path: string | null;
}

export interface OwnedMovieGame {
  id: string;
  slug: string;
  title: string;
  status: "active" | "closed";
  created_at: string;
  options: Array<{
    id: string;
    title: string;
    year: string | null;
    poster_path: string | null;
    vote_count: number;
  }>;
}

const emptySubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;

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
  initialGames,
}: {
  userId: string;
  username: string;
  initialGames: OwnedMovieGame[];
}) {
  const origin = useSyncExternalStore(emptySubscribe, getClientOrigin, getServerOrigin);
  const [games, setGames] = useState<OwnedMovieGame[]>(initialGames);
  const [title, setTitle] = useState("Which movie tonight?");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<MovieOptionDraft[]>([]);
  const [tmdbConfigured, setTmdbConfigured] = useState<boolean | null>(null);
  const [searching, setSearching] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [drafts, setDrafts] = useState<MovieOptionDraft[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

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
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search]);

  function addDraft(movie: MovieOptionDraft) {
    setError("");
    if (drafts.length >= 4) {
      setError("Pick up to 4 movies per game.");
      return;
    }
    if (
      drafts.some(
        (d) => d.title.toLowerCase() === movie.title.toLowerCase() && d.year === movie.year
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
    if (!clean) return;
    addDraft({ tmdb_id: null, title: clean.slice(0, 100), year: null, poster_path: null });
    setManualTitle("");
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setStatus("");
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Add a short question for your movie poll.");
      return;
    }
    if (drafts.length < 2) {
      setError("Add at least 2 movies to start a vote.");
      return;
    }

    setCreating(true);
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const { data: createdGame, error: gameErr } = await supabase
        .from("movie_games")
        .insert({
          user_id: userId,
          slug,
          title: cleanTitle.slice(0, 80),
          status: "active",
        })
        .select("id, slug, title, status, created_at")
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
        position: idx,
      }));

      const { data: createdOptions, error: optErr } = await supabase
        .from("movie_game_options")
        .insert(rows)
        .select("id, title, year, poster_path, vote_count");

      if (optErr) {
        await supabase.from("movie_games").delete().eq("id", createdGame.id);
        setError("Could not save movie choices. Please try again.");
        return;
      }

      setGames((prev) => [
        {
          id: createdGame.id,
          slug: createdGame.slug,
          title: createdGame.title,
          status: createdGame.status as "active" | "closed",
          created_at: createdGame.created_at,
          options: createdOptions || [],
        },
        ...prev,
      ]);
      setDrafts([]);
      setTitle("Which movie tonight?");
      setStatus("Movie game created! Share the link or story card below.");
    } finally {
      setCreating(false);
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

  async function handleExportStory(game: OwnedMovieGame) {
    setExportingId(game.id);
    setStatus("");
    try {
      const blob = await renderMovieBattleBlob({
        username,
        title: game.title,
        options: game.options,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `movie-vote-${game.slug}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Story battle card downloaded!");
    } catch {
      setError("Could not export story card.");
    } finally {
      setExportingId(null);
    }
  }

  async function handleToggleStatus(game: OwnedMovieGame) {
    const nextStatus = game.status === "active" ? "closed" : "active";
    const supabase = createClient();
    const { error: upErr } = await supabase
      .from("movie_games")
      .update({ status: nextStatus })
      .eq("id", game.id);
    if (!upErr) {
      setGames((prev) =>
        prev.map((g) => (g.id === game.id ? { ...g, status: nextStatus } : g))
      );
    }
  }

  async function handleDelete(gameId: string) {
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("movie_games")
      .delete()
      .eq("id", gameId);
    if (!delErr) {
      setGames((prev) => prev.filter((g) => g.id !== gameId));
      setStatus("Game deleted.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-section text-ink-primary">Movie Voting</h1>
            <p className="mt-0.5 text-[0.875rem] text-ink-secondary">
              Optional mini-game alongside Q&amp;A. Pick 2–4 movies and post to your story.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="mt-4 flex flex-col gap-3.5" noValidate>
          <FieldInput
            id="game-title"
            label="Poll question"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Which movie tonight?"
          />

          <div>
            <FieldInput
              id="tmdb-search"
              label="Search movies (TMDB)"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (e.target.value.trim().length < 2) setResults([]);
              }}
              placeholder="Search Interstellar, Dune, 3 Idiots…"
            />
            {searching ? (
              <p className="mt-1.5 text-[0.75rem] font-semibold text-ink-muted">
                Searching TMDB…
              </p>
            ) : null}
            {tmdbConfigured === false && search.trim().length >= 2 ? (
              <p className="mt-1.5 rounded-xl bg-surface-soft px-3 py-2 text-[0.75rem] font-semibold text-ink-secondary border border-surface-border">
                Add <code className="font-bold">TMDB_API_KEY</code> in Vercel for live posters—or add movie titles below right now!
              </p>
            ) : null}
            {results.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1.5 rounded-2xl border border-surface-border bg-surface-soft p-2">
                {results.map((movie) => (
                  <li key={`${movie.tmdb_id}-${movie.title}`}>
                    <button
                      type="button"
                      onClick={() => addDraft(movie)}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-xl bg-white p-2 text-left hover:bg-[#f2ecfc] cursor-pointer"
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
                        <span className="inline-flex h-12 w-8 shrink-0 items-center justify-center rounded-md bg-violet-brand/15 text-[0.75rem] font-extrabold text-violet-deep">
                          🎬
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.875rem] font-bold text-ink-primary">
                          {movie.title}
                        </span>
                        {movie.year ? (
                          <span className="text-[0.75rem] text-ink-muted">{movie.year}</span>
                        ) : null}
                      </span>
                      <span className="text-[0.75rem] font-extrabold text-violet-deep">+ Add</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <FieldInput
                id="manual-movie"
                label="Or add title manually"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Type any movie name"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addManualMovie();
                  }
                }}
              />
            </div>
            <Button type="button" variant="secondary" size="md" onClick={addManualMovie}>
              Add
            </Button>
          </div>

          {drafts.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Selected movies">
              {drafts.map((movie, idx) => (
                <li
                  key={`${movie.title}-${idx}`}
                  className="animate-inbox-pop flex items-center gap-2.5 rounded-2xl border border-surface-border bg-surface-soft px-3 py-2"
                >
                  {movie.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                      alt=""
                      width={30}
                      height={44}
                      className="h-11 w-7.5 shrink-0 rounded-md object-cover"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-[0.875rem] font-bold text-ink-primary">
                    {movie.title}
                    {movie.year ? ` (${movie.year})` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Remove ${movie.title}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-danger font-bold hover:bg-danger-bg cursor-pointer"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {error ? (
            <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
              {error}
            </p>
          ) : null}

          {status ? (
            <p role="status" className="animate-pop-badge text-[0.8125rem] font-bold text-success">
              {status}
            </p>
          ) : null}

          <Button type="submit" variant="primary" fullWidth disabled={creating}>
            {creating ? "Creating poll..." : `Create movie vote (${drafts.length}/4)`}
          </Button>
        </form>
      </Card>

      {games.length === 0 ? (
        <Card as="section" padding="md" className="text-center">
          <p className="text-[0.9375rem] font-semibold text-ink-secondary">
            No movie polls yet. Add 2–4 picks above and share it on Instagram!
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-4" aria-label="Your movie games">
          {games.map((game) => {
            const total = game.options.reduce((sum, o) => sum + o.vote_count, 0);
            return (
              <li key={game.id} className="animate-inbox-pop">
                <Card as="article" padding="md">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[0.75rem] font-extrabold text-violet-deep">
                        {game.status === "active" ? "Live poll" : "Closed"} · {total} {total === 1 ? "vote" : "votes"}
                      </p>
                      <h2 className="mt-0.5 text-[1.125rem] font-extrabold text-ink-primary">
                        {game.title}
                      </h2>
                    </div>
                  </div>

                  <ul className="mt-3 space-y-2">
                    {game.options.map((opt) => {
                      const pct = total > 0 ? Math.round((opt.vote_count / total) * 100) : 0;
                      return (
                        <li key={opt.id} className="rounded-xl bg-surface-soft p-2.5">
                          <div className="flex items-center justify-between gap-2 text-[0.875rem] font-bold">
                            <span className="truncate text-ink-primary">{opt.title}</span>
                            <span className="shrink-0 text-violet-deep">{pct}% ({opt.vote_count})</span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white">
                            <div
                              className="vote-bar-fill h-full rounded-full bg-violet-brand"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-4 flex flex-col gap-2">
                    <Button
                      type="button"
                      variant="primary"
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
                      onClick={() => handleExportStory(game)}
                      disabled={exportingId === game.id}
                    >
                      {exportingId === game.id ? "Creating card..." : "Download Story battle card"}
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/g/${game.slug}`}
                        className={buttonClasses({ variant: "secondary", size: "md" })}
                      >
                        Open poll
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        onClick={() => handleToggleStatus(game)}
                      >
                        {game.status === "active" ? "Close poll" : "Reopen"}
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="danger"
                      size="md"
                      fullWidth
                      onClick={() => handleDelete(game.id)}
                    >
                      Delete game
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
