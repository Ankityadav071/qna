import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import {
  MyLinkCard,
  type LiveGameRef,
  type LiveTierRef,
  type OwnedQuestion,
} from "@/components/MyLinkCard";
import { QueryErrorCard } from "@/components/QueryErrorCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import {
  MOVIE_GAME_OPTIONS_EMBED,
  type GameCategoryId,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { isRankingList, type TierRow } from "@/lib/tier-list";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Questions — ${BRAND_NAME}`,
  description: "Ask questions, share draggable story cards, and manage everything live.",
};

async function MyLinkLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const [
    { data: profile, error: profileErr },
    { data: messageRefs, error: msgErr },
    { data: questions, error: qErr },
    { data: games, error: gamesErr },
    { data: tierLists, error: tiersErr },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("username, prompt, paused, prompt_icon, prompt_image_url")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("question_id, read")
      .eq("user_id", userId)
      .eq("hidden", false)
      .limit(500),
    supabase
      .from("questions")
      .select("id, slug, text, prompt_icon, prompt_image_url, is_active, is_primary, created_at")
      .eq("user_id", userId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("movie_games")
      .select(
        `id, slug, title, mode, status, current_round, closes_at, round_history, winner_option_id, category, description, ${MOVIE_GAME_OPTIONS_EMBED}`
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("tier_lists")
      .select("id, slug, title, subtitle, is_public, theme, tiers")
      .eq("user_id", userId)
      .eq("is_public", true)
      .order("updated_at", { ascending: false })
      .limit(10),
  ]);

  if (profileErr) {
    console.error("[my-link] failed to load user profile:", profileErr.code, profileErr.message);
    return (
      <>
        <AppTabs active="my-link" />
        <QueryErrorCard
          title="Couldn’t load your questions"
          message="We couldn’t verify your account right now. Please try again."
        />
      </>
    );
  }

  if (!profile) {
    redirect("/signup?mode=login");
  }

  if (msgErr) {
    console.error("[my-link] failed to load message refs:", msgErr.code, msgErr.message);
  }
  if (qErr) {
    console.error("[my-link] failed to load questions:", qErr.code, qErr.message);
  }
  if (gamesErr) {
    console.error("[my-link] failed to load movie_games:", gamesErr.code, gamesErr.message);
  }
  if (tiersErr) {
    console.error("[my-link] failed to load tier_lists:", tiersErr.code, tiersErr.message);
  }

  if (qErr || gamesErr || tiersErr) {
    return (
      <>
        <AppTabs active="my-link" />
        <QueryErrorCard
          title="Couldn’t load everything"
          message="Some of your live questions, polls, or tier lists failed to load. Please retry."
        />
      </>
    );
  }

  const replyCounts = new Map<string, number>();
  let unreadCount = 0;
  for (const m of messageRefs || []) {
    if (!m.read) unreadCount += 1;
    if (m.question_id) {
      replyCounts.set(m.question_id, (replyCounts.get(m.question_id) || 0) + 1);
    }
  }

  const safeQuestions: OwnedQuestion[] = (questions || []).map((q) => ({
    ...q,
    reply_count: replyCounts.get(q.id) || 0,
  }));

  const safeGames: LiveGameRef[] = (games || []).map((g) => ({
    id: g.id,
    slug: g.slug,
    title: g.title,
    mode: ((g.mode as "poll" | "battle") || "poll"),
    status: g.status as "active" | "closed",
    current_round: g.current_round ?? 1,
    closes_at: g.closes_at ?? null,
    round_history: Array.isArray(g.round_history)
      ? (g.round_history as RoundHistoryEntry[])
      : [],
    winner_option_id: g.winner_option_id ?? null,
    category: (g.category as GameCategoryId) || "movie_night",
    description: g.description ?? null,
    options: Array.isArray(g.movie_game_options)
      ? [...g.movie_game_options].sort((a, b) => a.position - b.position)
      : [],
  }));

  const safeTiers: LiveTierRef[] = (tierLists || []).map((t) => {
    const parsedTiers = Array.isArray(t.tiers) ? (t.tiers as TierRow[]) : [];
    const totalMovies = parsedTiers.reduce(
      (sum, row) => sum + (row.items?.length || 0),
      0
    );
    return {
      id: t.id,
      slug: t.slug,
      title: t.title,
      subtitle: t.subtitle ?? null,
      is_public: Boolean(t.is_public),
      is_ranking: isRankingList(parsedTiers),
      movie_count: totalMovies,
    };
  });

  return (
    <>
      <AppTabs active="my-link" unreadCount={unreadCount} />
      <MyLinkCard
        userId={userId}
        username={profile.username}
        initialPrompt={profile.prompt || DEFAULT_PROMPT}
        paused={Boolean(profile.paused)}
        initialPromptIcon={profile.prompt_icon}
        initialPromptImageUrl={profile.prompt_image_url}
        initialQuestions={safeQuestions}
        liveGames={safeGames}
        liveTierLists={safeTiers}
      />
    </>
  );
}

export default function MyLinkPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="my-link" />
              <Card padding="lg" className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 motion-safe:animate-pulse">
                  <div className="h-4 w-28 rounded-full bg-surface-soft" />
                  <div className="h-20 w-full rounded-2xl bg-surface-soft" />
                  <div className="h-12 w-full rounded-full bg-surface-soft" />
                  <div className="h-12 w-full rounded-2xl bg-surface-soft" />
                </div>
                <SlowLoadHint />
              </Card>
            </>
          }
        >
          <MyLinkLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
