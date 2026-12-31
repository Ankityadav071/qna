import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { GamesShell } from "@/components/GamesShell";
import type { OwnedMovieGame } from "@/components/MovieGamesHub";
import { QueryErrorCard } from "@/components/QueryErrorCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME } from "@/lib/brand";
import {
  MOVIE_GAME_OPTIONS_EMBED,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Movies — ${BRAND_NAME}`,
  description: "Create movie votes, elimination battles with timers, custom posters, and Winner story cards.",
};

async function GamesLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const [
    { data: profile, error: profileErr },
    { count: unreadCount, error: unreadErr },
    { data: games, error: gamesErr },
  ] = await Promise.all([
    supabase.from("users").select("username").eq("id", userId).maybeSingle(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("hidden", false)
      .eq("read", false),
    supabase
      .from("movie_games")
      .select(
        `id, slug, title, status, mode, current_round, closes_at, round_duration_minutes, round_history, winner_option_id, category, description, show_results_before_vote, created_at, ${MOVIE_GAME_OPTIONS_EMBED}`
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  if (profileErr) {
    console.error("[games] failed to load user profile:", profileErr.code, profileErr.message);
    return (
      <>
        <AppTabs active="games" />
        <QueryErrorCard
          title="Couldn’t load your movies"
          message="We couldn’t verify your account right now. Please try again."
        />
      </>
    );
  }

  if (unreadErr) {
    console.error("[games] failed to load unread count:", unreadErr.code, unreadErr.message);
  }

  if (!profile) {
    redirect("/signup?mode=login");
  }

  if (gamesErr) {
    console.error("[games] failed to load movie_games:", gamesErr.code, gamesErr.message);
    return (
      <>
        <AppTabs active="games" unreadCount={unreadCount ?? 0} />
        <QueryErrorCard
          title="Couldn’t load your polls"
          message="Your saved polls couldn’t be loaded right now. Please try again."
        />
      </>
    );
  }

  const formatted: OwnedMovieGame[] = (games || []).map((g) => ({
    id: g.id,
    slug: g.slug,
    title: g.title,
    status: g.status as "active" | "closed",
    mode: ((g.mode as "poll" | "battle") || "poll"),
    current_round: g.current_round ?? 1,
    closes_at: g.closes_at ?? null,
    round_duration_minutes: g.round_duration_minutes ?? null,
    round_history: Array.isArray(g.round_history)
      ? (g.round_history as RoundHistoryEntry[])
      : [],
    winner_option_id: g.winner_option_id ?? null,
    category: (g.category as OwnedMovieGame["category"]) || "movie_night",
    description: g.description ?? null,
    show_results_before_vote: Boolean(g.show_results_before_vote),
    created_at: g.created_at,
    options: Array.isArray(g.movie_game_options)
      ? [...g.movie_game_options].sort((a, b) => a.position - b.position)
      : [],
  }));

  return (
    <>
      <AppTabs active="games" unreadCount={unreadCount ?? 0} />
      <GamesShell
        userId={userId}
        username={profile.username}
        initialGames={formatted}
      />
    </>
  );
}

export default function GamesPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="games" />
              <Card padding="lg" className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 motion-safe:animate-pulse">
                  <div className="h-4 w-28 rounded-full bg-surface-soft" />
                  <div className="h-7 w-2/3 rounded-xl bg-surface-soft" />
                  <div className="h-14 w-full rounded-2xl bg-surface-soft" />
                  <div className="h-14 w-full rounded-2xl bg-surface-soft" />
                  <div className="h-14 w-full rounded-2xl bg-surface-soft" />
                </div>
                <SlowLoadHint />
              </Card>
            </>
          }
        >
          <GamesLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
