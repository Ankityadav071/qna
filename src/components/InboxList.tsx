"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import type { MovieStoryGameData } from "@/components/MovieStoryCardModal";

const StoryCardModal = dynamic(
  () => import("@/components/StoryCardModal").then((m) => m.StoryCardModal),
  { ssr: false }
);
const MovieStoryCardModal = dynamic(
  () =>
    import("@/components/MovieStoryCardModal").then((m) => m.MovieStoryCardModal),
  { ssr: false }
);
import { DEFAULT_SITE_URL } from "@/lib/brand";
import {
  formatCountdown,
  getPosterDisplayUrl,
  MOVIE_GAME_OPTIONS_EMBED,
  type GameCategoryId,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { createClient } from "@/lib/supabase/client";

export interface InboxMessage {
  id: string;
  text: string;
  read: boolean;
  created_at: string;
  question_id?: string | null;
  question_text?: string | null;
}

export interface InboxQuestionRef {
  id: string;
  slug: string;
  text: string;
  is_active: boolean;
  is_primary: boolean;
}

export interface InboxPollReport {
  id: string;
  slug: string;
  title: string;
  status: "active" | "closed";
  mode: "poll" | "battle";
  current_round: number;
  closes_at: string | null;
  round_history: RoundHistoryEntry[];
  winner_option_id: string | null;
  category: GameCategoryId;
  description: string | null;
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

type DialogAction =
  | { type: "delete"; message: InboxMessage }
  | { type: "report"; message: InboxMessage }
  | { type: "block"; message: InboxMessage };

const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "threats", label: "Threats or violence" },
  { value: "hate", label: "Hate speech" },
  { value: "spam", label: "Spam or scam" },
  { value: "self_harm", label: "Self-harm concern" },
  { value: "other", label: "Other issue" },
] as const;

const emptySubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface InboxListProps {
  username: string;
  userId: string;
  defaultQuestion?: string;
  initialMessages: InboxMessage[];
  initialHasMore?: boolean;
  allQuestions?: InboxQuestionRef[];
  initialPolls?: InboxPollReport[];
}

const INBOX_PAGE_SIZE = 40;

export function InboxList({
  username,
  userId,
  defaultQuestion = "Ask me anything!",
  initialMessages,
  initialHasMore = false,
  allQuestions = [],
  initialPolls = [],
}: InboxListProps) {
  const router = useRouter();
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );

  const [tab, setTab] = useState<"qa" | "polls">("qa");
  const [messages, setMessages] = useState<InboxMessage[]>(initialMessages);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [liveNewCount, setLiveNewCount] = useState(0);
  const [polls, setPolls] = useState<InboxPollReport[]>(initialPolls);
  const [answerFilter, setAnswerFilter] = useState<"all" | "unanswered" | "answered">("all");
  const [selectedQuestion, setSelectedQuestion] = useState<string>("__all__");
  const [searchQuery, setSearchQuery] = useState("");

  const [refreshing, setRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [errorNote, setErrorNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [dialogAction, setDialogAction] = useState<DialogAction | null>(null);
  const [reportReason, setReportReason] = useState<string>("harassment");
  const [storyMessage, setStoryMessage] = useState<InboxMessage | null>(null);
  const [storyPoll, setStoryPoll] = useState<MovieStoryGameData | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dialogAction && !dialog.open) {
      dialog.showModal();
    } else if (!dialogAction && dialog.open) {
      dialog.close();
    }
  }, [dialogAction]);

  // Listen for new anonymous replies in real time (owner-scoped via RLS).
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`inbox-messages-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          setLiveNewCount((n) => n + 1);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  // Include ALL live questions (even with 0 replies yet) + any historical question labels
  const questionGroups = useMemo(() => {
    const map = new Map<
      string,
      { label: string; count: number; unanswered: number; isLive: boolean; slug?: string }
    >();
    for (const q of allQuestions) {
      const label = q.text.trim();
      if (!label) continue;
      if (!map.has(label)) {
        map.set(label, {
          label,
          count: 0,
          unanswered: 0,
          isLive: q.is_active,
          slug: q.slug,
        });
      }
    }
    for (const m of messages) {
      const label = (m.question_text || defaultQuestion).trim();
      const existing = map.get(label);
      if (existing) {
        existing.count += 1;
        if (!m.read) existing.unanswered += 1;
      } else {
        map.set(label, {
          label,
          count: 1,
          unanswered: m.read ? 0 : 1,
          isLive: false,
        });
      }
    }
    return Array.from(map.values());
  }, [allQuestions, messages, defaultQuestion]);

  const unansweredCount = messages.filter((m) => !m.read).length;
  const answeredCount = messages.length - unansweredCount;

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (answerFilter === "unanswered" && m.read) return false;
      if (answerFilter === "answered" && !m.read) return false;
      const label = (m.question_text || defaultQuestion).trim();
      if (selectedQuestion !== "__all__" && label !== selectedQuestion) {
        return false;
      }
      if (
        q &&
        !m.text.toLowerCase().includes(q) &&
        !label.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [messages, answerFilter, selectedQuestion, searchQuery, defaultQuestion]);

  const totalPollVotes = useMemo(
    () =>
      polls.reduce(
        (sum, g) =>
          sum +
          g.options.reduce(
            (s, o) => s + (o.eliminated_in_round ? 0 : o.vote_count),
            0
          ),
        0
      ),
    [polls]
  );

  async function copyQuick(key: string, value: string, note: string) {
    setCopiedKey(key);
    setStatusNote(note);
    window.setTimeout(
      () => setCopiedKey((curr) => (curr === key ? null : curr)),
      1800
    );
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be blocked
    }
  }

  function openActionDialog(action: DialogAction) {
    setErrorNote("");
    setStatusNote("");
    if (action.type === "report") {
      setReportReason("harassment");
    }
    setDialogAction(action);
  }

  function closeDialog() {
    setDialogAction(null);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setErrorNote("");
    setStatusNote("");
    try {
      const supabase = createClient();
      const [
        { data: msgs, error: mErr },
        { data: gamesData, error: gErr },
      ] = await Promise.all([
        supabase
          .from("messages")
          .select("id, text, read, created_at, question_id, question_text")
          .eq("user_id", userId)
          .eq("hidden", false)
          .order("created_at", { ascending: false })
          .limit(INBOX_PAGE_SIZE + 1),
        supabase
          .from("movie_games")
          .select(
            `id, slug, title, status, mode, current_round, closes_at, round_history, winner_option_id, category, description, created_at, ${MOVIE_GAME_OPTIONS_EMBED}`
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

      if (mErr || gErr) {
        if (mErr) console.error("[inbox] refresh messages error:", mErr.code, mErr.message);
        if (gErr) console.error("[inbox] refresh movie_games error:", gErr.code, gErr.message);
        setErrorNote(
          mErr
            ? "Could not refresh your inbox right now."
            : "Could not refresh your polls right now."
        );
        return;
      }
      const raw = msgs || [];
      setHasMore(raw.length > INBOX_PAGE_SIZE);
      setMessages(raw.length > INBOX_PAGE_SIZE ? raw.slice(0, INBOX_PAGE_SIZE) : raw);
      setLiveNewCount(0);
      if (gamesData) {
        setPolls(
          gamesData.map((g) => ({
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
          }))
        );
      }
      setStatusNote("Refreshed!");
      router.refresh();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleLoadMore() {
    const oldest = messages[messages.length - 1];
    if (!oldest || loadingMore) return;
    setLoadingMore(true);
    setErrorNote("");
    try {
      const supabase = createClient();
      const { data: older, error } = await supabase
        .from("messages")
        .select("id, text, read, created_at, question_id, question_text")
        .eq("user_id", userId)
        .eq("hidden", false)
        .lt("created_at", oldest.created_at)
        .order("created_at", { ascending: false })
        .limit(INBOX_PAGE_SIZE + 1);

      if (error) {
        console.error("[inbox] load older error:", error.code, error.message);
        setErrorNote("Could not load older replies right now.");
        return;
      }
      const raw = older || [];
      setHasMore(raw.length > INBOX_PAGE_SIZE);
      const batch = raw.length > INBOX_PAGE_SIZE ? raw.slice(0, INBOX_PAGE_SIZE) : raw;
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...batch.filter((m) => !seen.has(m.id))];
      });
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleMarkAllAnswered() {
    if (markingAll || unansweredCount === 0) return;
    setMarkingAll(true);
    setErrorNote("");
    setStatusNote("");
    const snapshot = messages;
    setMessages((prev) => prev.map((m) => (m.read ? m : { ...m, read: true })));
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("messages")
        .update({ read: true })
        .eq("user_id", userId)
        .eq("hidden", false)
        .eq("read", false);
      if (error) {
        console.error("[inbox] mark all read error:", error.code, error.message);
        setMessages(snapshot);
        setErrorNote("Could not mark all replies as answered.");
        return;
      }
      setStatusNote("All replies marked as answered ✓");
      router.refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  // Optimistic instant toggle so button responds immediately with zero lag
  async function handleToggleAnswered(message: InboxMessage) {
    setErrorNote("");
    const nextAnswered = !message.read;
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, read: nextAnswered } : m))
    );
    setStatusNote(nextAnswered ? "Marked as answered ✓" : "Moved back to unanswered");

    const supabase = createClient();
    const { error } = await supabase
      .from("messages")
      .update({ read: nextAnswered })
      .eq("id", message.id);

    if (error) {
      // Revert only if server failed
      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, read: !nextAnswered } : m))
      );
      setStatusNote("");
      setErrorNote("Could not update message status.");
      return;
    }
    router.refresh();
  }

  function handleReplyAsStory(message: InboxMessage) {
    setErrorNote("");
    setStatusNote("");
    setStoryMessage(message);
  }

  async function handleStoryExported() {
    if (!storyMessage) return;
    setStatusNote("Reply story card ready — marked as answered ✓");
    if (!storyMessage.read) {
      const targetId = storyMessage.id;
      setMessages((prev) =>
        prev.map((m) => (m.id === targetId ? { ...m, read: true } : m))
      );
      const supabase = createClient();
      await supabase.from("messages").update({ read: true }).eq("id", targetId);
      router.refresh();
    }
  }

  async function confirmDialogAction() {
    if (!dialogAction) return;
    const { type, message } = dialogAction;
    setBusyId(message.id);
    setErrorNote("");
    setStatusNote("");

    try {
      const supabase = createClient();

      if (type === "delete") {
        const { error } = await supabase
          .from("messages")
          .delete()
          .eq("id", message.id);
        if (error) {
          setErrorNote("Could not delete that message.");
          return;
        }
        setMessages((prev) => prev.filter((m) => m.id !== message.id));
        setStatusNote("Message deleted.");
      } else if (type === "report") {
        const { error: reportErr } = await supabase.from("reports").insert({
          message_id: message.id,
          reporter_id: userId,
          reason: reportReason,
        });
        if (
          reportErr &&
          !reportErr.message.toLowerCase().includes("duplicate")
        ) {
          setErrorNote("Could not submit that report right now.");
          return;
        }
        await supabase
          .from("messages")
          .update({ hidden: true })
          .eq("id", message.id);
        setMessages((prev) => prev.filter((m) => m.id !== message.id));
        setStatusNote("Report submitted and message hidden.");
      } else if (type === "block") {
        const { data, error } = await supabase.rpc("block_message_sender", {
          p_message_id: message.id,
        });
        const res = data as { ok?: boolean } | null;
        if (error || !res?.ok) {
          setErrorNote("Could not block this sender right now.");
          return;
        }
        setMessages((prev) => prev.filter((m) => m.id !== message.id));
        setStatusNote("Sender blocked from sending you future messages.");
      }

      closeDialog();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-section text-ink-primary">Inbox &amp; Reports</h1>
            <p className="text-[0.8125rem] font-medium text-ink-secondary">
              {tab === "qa"
                ? `${unansweredCount} unanswered · ${answeredCount} answered`
                : `${polls.length} polls · ${totalPollVotes} votes`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label={refreshing ? "Refreshing inbox" : "Refresh inbox"}
            className="press-tactile inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-surface-border-strong bg-surface-soft px-3.5 text-[0.8125rem] font-extrabold text-ink-primary hover:bg-[#eee8f9] disabled:opacity-60 cursor-pointer"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={refreshing ? "motion-safe:animate-spin" : ""}
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            <span>{refreshing ? "Syncing" : "Refresh"}</span>
          </button>
        </div>

        {/* Clean 2-tab switcher inside Inbox */}
        <div
          className="mt-3 grid grid-cols-2 gap-1.5 rounded-full bg-surface-soft p-1"
          role="tablist"
          aria-label="Inbox sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "qa"}
            onClick={() => setTab("qa")}
            className={`press-tactile min-h-9 rounded-full text-[0.75rem] font-extrabold cursor-pointer ${
              tab === "qa"
                ? "bg-ink-primary text-white shadow-sm"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Q&amp;A Replies ({messages.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "polls"}
            onClick={() => setTab("polls")}
            className={`press-tactile min-h-9 rounded-full text-[0.75rem] font-extrabold cursor-pointer ${
              tab === "polls"
                ? "bg-violet-brand text-white shadow-sm"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Polls &amp; Battles ({polls.length})
          </button>
        </div>

        {liveNewCount > 0 ? (
          <button
            type="button"
            onClick={handleRefresh}
            className="animate-pop-badge press-tactile mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-violet-brand px-4 text-[0.8125rem] font-extrabold text-white shadow-sm hover:bg-violet-deep cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-amber-brand" aria-hidden="true" />
            <span>
              {liveNewCount === 1
                ? "1 new reply · Tap to show"
                : `${liveNewCount} new replies · Tap to show`}
            </span>
          </button>
        ) : null}

        {tab === "qa" ? (
          <>
            {/* Search replies */}
            {messages.length > 0 ? (
              <div className="relative mt-3">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search replies or questions…"
                  aria-label="Search replies or questions"
                  className="w-full rounded-full border border-surface-border bg-surface-soft py-2 pr-9 pl-3.5 text-[0.875rem] font-medium text-ink-primary placeholder:text-ink-muted/80 focus:border-violet-brand focus:bg-white focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute inset-y-0 right-1 my-auto inline-flex h-8 w-8 items-center justify-center rounded-full text-[1rem] font-bold text-ink-secondary hover:bg-[#eee8f9] cursor-pointer"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Answered / Unanswered filter + Mark all answered */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by answer status">
              {(
                [
                  { id: "all", label: `All (${messages.length})` },
                  { id: "unanswered", label: `Unanswered (${unansweredCount})` },
                  { id: "answered", label: `Answered (${answeredCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={answerFilter === f.id}
                  onClick={() => setAnswerFilter(f.id)}
                  className={`press-tactile min-h-8 rounded-full border px-2.5 text-[0.6875rem] font-extrabold cursor-pointer ${
                    answerFilter === f.id
                      ? "border-violet-brand bg-violet-brand text-white shadow-xs"
                      : "border-surface-border bg-white text-ink-secondary hover:bg-[#eee8f9]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
              {unansweredCount > 0 ? (
                <button
                  type="button"
                  onClick={handleMarkAllAnswered}
                  disabled={markingAll}
                  className="press-tactile ml-auto min-h-8 rounded-full border border-success/40 bg-success-bg px-2.5 text-[0.6875rem] font-extrabold text-success hover:bg-[#daf6f1] disabled:opacity-60 cursor-pointer"
                >
                  {markingAll ? "Marking…" : "Mark all answered"}
                </button>
              ) : null}
            </div>

            {/* ALL questions filter strip (includes 0-reply live questions!) */}
            {questionGroups.length > 0 ? (
              <div
                className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1 snap-x"
                role="group"
                aria-label="Filter inbox by question"
              >
                <button
                  type="button"
                  aria-pressed={selectedQuestion === "__all__"}
                  onClick={() => setSelectedQuestion("__all__")}
                  className={`press-tactile inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[0.6875rem] font-extrabold snap-start cursor-pointer ${
                    selectedQuestion === "__all__"
                      ? "border-ink-primary bg-ink-primary text-white"
                      : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                  }`}
                >
                  All questions ({questionGroups.length})
                </button>
                {questionGroups.map((group) => {
                  const active = selectedQuestion === group.label;
                  return (
                    <button
                      key={group.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedQuestion(group.label)}
                      className={`press-tactile inline-flex min-h-8 max-w-[190px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[0.6875rem] font-extrabold snap-start cursor-pointer ${
                        active
                          ? "border-violet-brand bg-violet-brand text-white"
                          : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                      }`}
                    >
                      <span className="truncate">{group.label}</span>
                      <span className="shrink-0 opacity-85">({group.count})</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </>
        ) : null}

        {statusNote ? (
          <p
            role="status"
            aria-live="polite"
            className="animate-pop-badge mt-3 rounded-2xl border border-success/40 bg-success-bg px-3.5 py-2 text-[0.8125rem] font-bold text-success"
          >
            {statusNote}
          </p>
        ) : null}

        {errorNote ? (
          <p
            role="alert"
            className="animate-pop-badge mt-3 rounded-2xl border border-danger/50 bg-danger-bg px-3.5 py-2 text-[0.8125rem] font-bold text-danger"
          >
            {errorNote}
          </p>
        ) : null}
      </Card>

      {tab === "qa" ? (
        visibleMessages.length === 0 ? (
          <Card as="section" padding="lg" className="animate-hero-rise text-center">
            <h2 className="text-[1.125rem] font-extrabold text-ink-primary">
              {messages.length === 0
                ? "No replies yet"
                : searchQuery.trim()
                ? "No matching replies"
                : selectedQuestion !== "__all__"
                ? "No replies for this question yet"
                : `No ${answerFilter} replies`}
            </h2>
            <p className="mx-auto mt-1.5 max-w-[28ch] text-[0.875rem] text-ink-secondary">
              Share your question link or Story card to start collecting anonymous replies.
            </p>
            <div className="mt-4">
              <Link
                href="/my-link"
                className={buttonClasses({
                  variant: "primary",
                  size: "md",
                  fullWidth: true,
                })}
              >
                Open Questions
              </Link>
            </div>
          </Card>
        ) : (
          <>
            <ul className="flex flex-col gap-3.5" aria-label="Anonymous messages">
              {visibleMessages.map((message) => {
              const qLabel = (message.question_text || defaultQuestion).trim();
              return (
                <li key={message.id} className="animate-inbox-pop">
                  <Card
                    as="article"
                    padding="md"
                    className={message.read ? "" : "ring-2 ring-violet-brand/35"}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-extrabold ${
                          message.read
                            ? "bg-success-bg text-success"
                            : "bg-surface-tint text-violet-deep"
                        }`}
                      >
                        {message.read ? (
                          <>
                            <svg
                              width="11"
                              height="11"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            <span>Answered</span>
                          </>
                        ) : (
                          <>
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-violet-brand"
                              aria-hidden="true"
                            />
                            <span>Unanswered</span>
                          </>
                        )}
                      </span>
                      <time
                        dateTime={message.created_at}
                        className="text-[0.75rem] font-semibold text-ink-muted"
                      >
                        {formatRelativeTime(message.created_at)}
                      </time>
                    </div>

                    {/* Clean question label showing which question this reply belongs to */}
                    <div className="mt-2.5 overflow-hidden rounded-2xl border border-surface-border">
                      <div className="bg-surface-soft px-3.5 py-2 text-[0.75rem] font-extrabold text-violet-deep">
                        Q: {qLabel}
                      </div>
                      <p className="bg-white px-3.5 py-3 text-[1rem] leading-[1.45] font-bold text-ink-primary">
                        {message.text}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        fullWidth
                        onClick={() => handleReplyAsStory(message)}
                        disabled={busyId === message.id}
                      >
                        Reply as story card
                      </Button>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          onClick={() => handleToggleAnswered(message)}
                          disabled={busyId === message.id}
                        >
                          {message.read ? "Mark unanswered" : "Mark answered ✓"}
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="md"
                          onClick={() =>
                            openActionDialog({ type: "delete", message })
                          }
                          disabled={busyId === message.id}
                        >
                          Delete
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="md"
                          onClick={() =>
                            openActionDialog({ type: "report", message })
                          }
                          disabled={busyId === message.id}
                        >
                          Report
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="md"
                          onClick={() =>
                            openActionDialog({ type: "block", message })
                          }
                          disabled={busyId === message.id}
                        >
                          Block sender
                        </Button>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
            </ul>
            {hasMore ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? "Loading older replies…" : "Load older replies"}
              </Button>
            ) : null}
          </>
        )
      ) : (
        /* Polls, Battles & This-or-That Tracking Report */
        polls.length === 0 ? (
          <Card as="section" padding="lg" className="text-center">
            <h2 className="text-[1.125rem] font-extrabold text-ink-primary">
              No polls or battles yet
            </h2>
            <p className="mt-1.5 text-[0.875rem] text-ink-secondary">
              Launch a Movie Vote, Elimination Battle, or Chai vs Coffee duel to see live results here.
            </p>
            <div className="mt-4">
              <Link
                href="/games"
                className={buttonClasses({
                  variant: "primary",
                  size: "md",
                  fullWidth: true,
                })}
              >
                Open Movies &amp; Party Games
              </Link>
            </div>
          </Card>
        ) : (
          <ul className="flex flex-col gap-3.5" aria-label="Poll and battle reports">
            {polls.map((game) => {
              const isBattle = game.mode === "battle";
              const total = game.options.reduce(
                (sum, o) => sum + (o.eliminated_in_round ? 0 : o.vote_count),
                0
              );
              const maxVotes = Math.max(
                0,
                ...game.options.map((o) =>
                  o.eliminated_in_round ? 0 : o.vote_count
                )
              );
              const countdown =
                game.status === "active" ? formatCountdown(game.closes_at) : null;
              const leader = game.options.find(
                (o) =>
                  (game.winner_option_id && o.id === game.winner_option_id) ||
                  (!o.eliminated_in_round && maxVotes > 0 && o.vote_count === maxVotes)
              );

              return (
                <li key={game.id} className="animate-inbox-pop">
                  <Card as="article" padding="md">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-extrabold ${
                          game.status === "active"
                            ? "bg-surface-tint text-violet-deep"
                            : "bg-success-bg text-success"
                        }`}
                      >
                        {isBattle ? `⚔️ Battle R${game.current_round}` : "📊 Vote"} ·{" "}
                        {game.status === "active" ? "Live" : "Closed"}
                      </span>
                      <span className="text-[0.75rem] font-extrabold text-ink-primary">
                        {total} {total === 1 ? "vote" : "votes"}
                      </span>
                    </div>

                    <h2 className="mt-2 text-[1.0625rem] font-extrabold text-ink-primary">
                      {game.title}
                    </h2>
                    <p className="mt-0.5 text-[0.75rem] font-semibold text-ink-secondary">
                      {leader
                        ? `${game.winner_option_id ? "Winner" : isBattle ? "Most voted out" : "Leading"}: ${leader.title} (${leader.vote_count})`
                        : "Waiting for first vote"}
                      {countdown ? ` · ⏱ ${countdown}` : ""}
                    </p>

                    <ul className="mt-2.5 space-y-1.5">
                      {game.options.map((opt) => {
                        const isOut = Boolean(opt.eliminated_in_round);
                        const pct =
                          total > 0 && !isOut
                            ? Math.round((opt.vote_count / total) * 100)
                            : 0;
                        const thumb = getPosterDisplayUrl(
                          opt.poster_path,
                          opt.custom_poster_url,
                          "w92"
                        );
                        return (
                          <li
                            key={opt.id}
                            className={`rounded-xl px-2.5 py-2 ${
                              isOut ? "bg-surface-soft/60 opacity-60" : "bg-surface-soft"
                            }`}
                          >
                            <div className="flex items-center gap-2 text-[0.8125rem] font-bold">
                              {thumb ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={thumb}
                                  alt=""
                                  loading="lazy"
                                  className="h-7 w-5 shrink-0 rounded-sm object-cover"
                                />
                              ) : null}
                              <span
                                className={`min-w-0 flex-1 truncate ${
                                  isOut ? "line-through text-ink-muted" : "text-ink-primary"
                                }`}
                              >
                                {opt.title}
                              </span>
                              <span className="shrink-0 text-[0.75rem] font-extrabold text-violet-deep">
                                {isOut ? `OUT R${opt.eliminated_in_round}` : `${pct}% (${opt.vote_count})`}
                              </span>
                            </div>
                            {!isOut ? (
                              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white">
                                <div
                                  className="vote-bar-fill h-full rounded-full bg-violet-brand"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>

                    {isBattle && game.round_history.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {game.round_history.map((h) => (
                          <span
                            key={`ih-${game.id}-${h.round}`}
                            className="rounded-full bg-surface-soft px-2 py-0.5 text-[0.6875rem] font-bold text-ink-secondary"
                          >
                            R{h.round} out: {h.eliminated_title} ({h.votes})
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setStoryPoll({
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
                        className="press-tactile min-h-9 rounded-full bg-violet-brand px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
                      >
                        {game.status === "closed" ? "Winner card" : "Story card"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyQuick(
                            game.slug,
                            `${origin}/g/${game.slug}`,
                            "Vote link copied!"
                          )
                        }
                        className="press-tactile min-h-9 rounded-full bg-surface-soft px-2 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
                      >
                        {copiedKey === game.slug ? "Copied!" : "Copy link"}
                      </button>
                      <Link
                        href="/games"
                        className="inline-flex min-h-9 items-center justify-center rounded-full bg-ink-primary px-2 text-[0.6875rem] font-extrabold text-white"
                      >
                        Manage
                      </Link>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="inbox-dialog-title"
        onClose={() => {
          if (dialogRef.current) dialogRef.current.returnValue = "";
          setDialogAction(null);
        }}
      >
        {dialogAction ? (
          <Card padding="lg" className="text-left">
            <h1
              id="inbox-dialog-title"
              className="text-[1.25rem] font-extrabold text-ink-primary"
            >
              {dialogAction.type === "delete"
                ? "Delete this message?"
                : dialogAction.type === "report"
                ? "Report this message"
                : "Block this sender?"}
            </h1>

            <p className="mt-2 text-[0.9375rem] leading-[1.5] text-ink-secondary">
              {dialogAction.type === "delete"
                ? "This removes the message from your inbox permanently."
                : dialogAction.type === "report"
                ? "Choose a reason. Reporting also hides this message from your inbox."
                : "Future anonymous notes from this sender will be blocked silently. Nobody’s identity is revealed."}
            </p>

            {dialogAction.type === "report" ? (
              <fieldset className="mt-4 flex flex-col gap-2">
                <legend className="sr-only">Report reason</legend>
                {REPORT_REASONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2"
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={opt.value}
                      checked={reportReason === opt.value}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="h-4.5 w-4.5 accent-violet-brand"
                    />
                    <span className="text-[0.875rem] font-semibold text-ink-primary">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : null}

            <div className="mt-5 flex flex-col gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                autoFocus
                onClick={closeDialog}
                disabled={busyId !== null}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={dialogAction.type === "delete" ? "danger" : "primary"}
                size="md"
                fullWidth
                onClick={confirmDialogAction}
                disabled={busyId !== null}
              >
                {busyId !== null
                  ? "Working..."
                  : dialogAction.type === "delete"
                  ? "Delete message"
                  : dialogAction.type === "report"
                  ? "Submit report"
                  : "Block sender"}
              </Button>
            </div>
          </Card>
        ) : null}
      </dialog>

      {storyMessage ? (
        <StoryCardModal
          open
          kind="reply"
          username={username}
          text={storyMessage.text}
          questionText={(storyMessage.question_text || defaultQuestion).trim()}
          onClose={() => setStoryMessage(null)}
          onExported={handleStoryExported}
        />
      ) : null}

      {storyPoll ? (
        <MovieStoryCardModal
          open
          username={username}
          game={storyPoll}
          onClose={() => setStoryPoll(null)}
        />
      ) : null}
    </div>
  );
}
