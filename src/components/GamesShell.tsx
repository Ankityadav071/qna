"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Card } from "@/components/Card";
import {
  MovieGamesHub,
  type OwnedMovieGame,
} from "@/components/MovieGamesHub";

const PartyGamesDeck = dynamic(
  () => import("@/components/PartyGamesDeck").then((m) => m.PartyGamesDeck),
  {
    ssr: false,
    loading: () => (
      <Card padding="lg" className="flex flex-col gap-3">
        <div className="h-5 w-1/2 rounded-xl bg-surface-soft" />
        <div className="h-28 w-full rounded-2xl bg-surface-soft" />
        <div className="h-12 w-full rounded-full bg-surface-soft" />
      </Card>
    ),
  }
);

export function GamesShell({
  userId,
  username,
  initialGames,
}: {
  userId: string;
  username: string;
  initialGames: OwnedMovieGame[];
}) {
  const [section, setSection] = useState<"movies" | "party">("movies");
  const [games, setGames] = useState<OwnedMovieGame[]>(initialGames);
  const [prevInitial, setPrevInitial] = useState<OwnedMovieGame[]>(initialGames);

  // Sync with fresh server payloads after router.refresh() while keeping
  // section switches client-side so newly created polls never disappear.
  if (initialGames !== prevInitial) {
    setPrevInitial(initialGames);
    setGames(initialGames);
  }

  function handlePollCreated(newGame: OwnedMovieGame) {
    setGames((prev) =>
      prev.some((g) => g.id === newGame.id) ? prev : [newGame, ...prev]
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className="grid grid-cols-2 gap-1 rounded-full bg-ink-primary/30 p-1 border border-white/25"
        role="tablist"
        aria-label="Games section"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === "movies"}
          onClick={() => setSection("movies")}
          className={`press-tactile min-h-11 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            section === "movies"
              ? "bg-white text-ink-primary shadow-sm"
              : "text-white hover:bg-white/20"
          }`}
        >
          🎬 Movie Votes &amp; Battles
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === "party"}
          onClick={() => setSection("party")}
          className={`press-tactile inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            section === "party"
              ? "bg-white text-ink-primary shadow-sm"
              : "text-white hover:bg-white/20"
          }`}
        >
          <span>🎉 Party Games</span>
          <span
            className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[0.6875rem] font-extrabold leading-none ${
              section === "party"
                ? "bg-coral-brand/20 text-ink-primary"
                : "bg-white/20 text-white"
            }`}
          >
            6
          </span>
        </button>
      </div>

      {section === "movies" ? (
        <MovieGamesHub
          userId={userId}
          username={username}
          games={games}
          onGamesChange={setGames}
        />
      ) : (
        <PartyGamesDeck
          userId={userId}
          username={username}
          onPollCreated={handlePollCreated}
        />
      )}
    </div>
  );
}
