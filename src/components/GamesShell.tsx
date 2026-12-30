"use client";

import { useState } from "react";
import {
  MovieGamesHub,
  type OwnedMovieGame,
} from "@/components/MovieGamesHub";
import { PartyGamesDeck } from "@/components/PartyGamesDeck";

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

  return (
    <div className="flex flex-col gap-3">
      <div
        className="grid grid-cols-2 gap-1 rounded-full bg-white/25 p-1 border border-white/25"
        role="tablist"
        aria-label="Games section"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === "movies"}
          onClick={() => setSection("movies")}
          className={`press-tactile min-h-10 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            section === "movies"
              ? "bg-white text-ink-primary shadow-sm"
              : "text-white hover:bg-white/15"
          }`}
        >
          🎬 Movie Votes &amp; Battles
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === "party"}
          onClick={() => setSection("party")}
          className={`press-tactile min-h-10 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            section === "party"
              ? "bg-white text-ink-primary shadow-sm"
              : "text-white hover:bg-white/15"
          }`}
        >
          🎉 Party Games
        </button>
      </div>

      {section === "movies" ? (
        <MovieGamesHub
          userId={userId}
          username={username}
          initialGames={initialGames}
        />
      ) : (
        <PartyGamesDeck userId={userId} username={username} />
      )}
    </div>
  );
}
