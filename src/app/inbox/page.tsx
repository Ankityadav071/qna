import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { InboxList, type InboxPollReport, type InboxQuestionRef } from "@/components/InboxList";
import { LegalFooter } from "@/components/LegalFooter";
import { QueryErrorCard } from "@/components/QueryErrorCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME } from "@/lib/brand";
import {
  MOVIE_GAME_OPTIONS_EMBED,
  type GameCategoryId,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Inbox — ${BRAND_NAME}`,
  description: "Read Q&A replies (answered / unanswered), view all live questions, and track Movie Poll & Battle reports.",
};

async function InboxLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const PAGE_SIZE = 40;

  const [
    { data: profile, error: profileErr },
    { data: messages, error: messagesErr },
    { count: unreadTotalCount, error: unreadErr },
    { data: questions, error: questionsErr },
    { data: games, error: gamesErr },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("username, prompt")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, text, read, created_at, question_id, question_text")
      .eq("user_id", userId)
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE + 1),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("hidden", false)
      .eq("read", false),
    supabase
      .from("questions")
      .select("id, slug, text, is_active, is_primary")
      .eq("user_id", userId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("movie_games")
      .select(
        `id, slug, title, status, mode, current_round, closes_at, round_history, winner_option_id, category, description, created_at, ${MOVIE_GAME_OPTIONS_EMBED}`
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  if (profileErr) {
    console.error("[inbox] failed to load user profile:", profileErr.code, profileErr.message);
    return (
      <>
        <AppTabs active="inbox" />
        <QueryErrorCard
          title="Couldn’t load your inbox"
          message="We couldn’t verify your account right now. Please try again."
        />
      </>
    );
  }

  if (!profile) {
    redirect("/signup?mode=login");
  }

  if (messagesErr) {
    console.error("[inbox] failed to load messages:", messagesErr.code, messagesErr.message);
  }
  if (unreadErr) {
    console.error("[inbox] failed to load unread count:", unreadErr.code, unreadErr.message);
  }
  if (questionsErr) {
    console.error("[inbox] failed to load questions:", questionsErr.code, questionsErr.message);
  }
  if (gamesErr) {
    console.error("[inbox] failed to load movie_games:", gamesErr.code, gamesErr.message);
  }

  if (messagesErr || questionsErr || gamesErr) {
    return (
      <>
        <AppTabs active="inbox" />
        <QueryErrorCard
          title="Couldn’t load your inbox"
          message="Your messages or poll reports couldn’t be loaded right now. Please retry."
        />
      </>
    );
  }

  const rawMessages = messages || [];
  const hasMoreMessages = rawMessages.length > PAGE_SIZE;
  const safeMessages = hasMoreMessages ? rawMessages.slice(0, PAGE_SIZE) : rawMessages;
  const safeQuestions: InboxQuestionRef[] = (questions || []).map((q) => ({
    id: q.id,
    slug: q.slug,
    text: q.text,
    is_active: Boolean(q.is_active),
    is_primary: Boolean(q.is_primary),
  }));
  const safePolls: InboxPollReport[] = (games || []).map((g) => ({
    id: g.id,
    slug: g.slug,
    title: g.title,
    status: g.status as "active" | "closed",
    mode: ((g.mode as "poll" | "battle") || "poll"),
    current_round: g.current_round ?? 1,
    closes_at: g.closes_at ?? null,
    round_history: Array.isArray(g.round_history)
      ? (g.round_history as RoundHistoryEntry[])
      : [],
    winner_option_id: g.winner_option_id ?? null,
    category: (g.category as GameCategoryId) || "movie_night",
    description: g.description ?? null,
    created_at: g.created_at,
    options: Array.isArray(g.movie_game_options)
      ? [...g.movie_game_options].sort((a, b) => a.position - b.position)
      : [],
  }));

  const unreadCount = unreadTotalCount ?? safeMessages.filter((m) => !m.read).length;

  return (
    <>
      <AppTabs active="inbox" unreadCount={unreadCount} />
      <InboxList
        username={profile.username}
        userId={userId}
        defaultQuestion={profile.prompt}
        initialMessages={safeMessages}
        initialHasMore={hasMoreMessages}
        allQuestions={safeQuestions}
        initialPolls={safePolls}
      />
    </>
  );
}

export default function InboxPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="inbox" />
              <Card padding="lg" className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 motion-safe:animate-pulse">
                  <div className="h-6 w-1/2 rounded-xl bg-surface-soft" />
                  <div className="h-12 w-full rounded-full bg-surface-soft" />
                  <div className="h-20 w-full rounded-2xl bg-surface-soft" />
                  <div className="h-20 w-full rounded-2xl bg-surface-soft" />
                </div>
                <SlowLoadHint />
              </Card>
            </>
          }
        >
          <InboxLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
