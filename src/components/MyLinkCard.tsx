"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { LinkPendingLabel } from "@/components/LinkPendingLabel";
import type { MovieStoryGameData } from "@/components/MovieStoryCardModal";
import { PromptBadge } from "@/components/PromptBadge";
import { PromptPicker } from "@/components/PromptPicker";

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
  type GameCategoryId,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { type PromptIconId } from "@/lib/prompt-icons";
import {
  pickRandomPrompt,
  PROMPT_MOODS,
  type PromptMood,
} from "@/lib/random-prompts";
import { createClient } from "@/lib/supabase/client";

export interface OwnedQuestion {
  id: string;
  slug: string;
  text: string;
  prompt_icon: string;
  prompt_image_url: string | null;
  is_active: boolean;
  is_primary: boolean;
  created_at: string;
  reply_count?: number;
}

export interface LiveGameRef {
  id: string;
  slug: string;
  title: string;
  mode: "poll" | "battle";
  status: "active" | "closed";
  current_round: number;
  closes_at: string | null;
  round_history: RoundHistoryEntry[];
  winner_option_id: string | null;
  category: GameCategoryId;
  description: string | null;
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

export interface LiveTierRef {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  is_public: boolean;
  is_ranking: boolean;
  movie_count: number;
}

interface MyLinkCardProps {
  userId: string;
  username: string;
  initialPrompt: string;
  paused: boolean;
  initialPromptIcon?: string | null;
  initialPromptImageUrl?: string | null;
  initialQuestions: OwnedQuestion[];
  liveGames: LiveGameRef[];
  liveTierLists: LiveTierRef[];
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

export function MyLinkCard({
  userId,
  username,
  initialPrompt,
  paused,
  initialPromptIcon,
  initialPromptImageUrl,
  initialQuestions,
  liveGames,
  liveTierLists,
}: MyLinkCardProps) {
  const router = useRouter();
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );
  const [questions, setQuestions] = useState<OwnedQuestion[]>(initialQuestions);
  const [draftText, setDraftText] = useState(initialPrompt);
  const [draftIcon, setDraftIcon] = useState<PromptIconId>(
    (initialPromptIcon as PromptIconId) || "spark"
  );
  const [draftImageUrl, setDraftImageUrl] = useState<string | null>(
    initialPromptImageUrl ?? null
  );
  const [activeMood, setActiveMood] = useState<PromptMood | null>(null);
  const [swapTick, setSwapTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [justPosted, setJustPosted] = useState<OwnedQuestion | null>(null);

  const [expandedQId, setExpandedQId] = useState<string | null>(
    initialQuestions[0]?.id ?? null
  );
  const [expandedGameId, setExpandedGameId] = useState<string | null>(null);
  const [expandedTierId, setExpandedTierId] = useState<string | null>(null);

  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [editQText, setEditQText] = useState("");
  const [savingEditQ, setSavingEditQ] = useState(false);

  const [storyTarget, setStoryTarget] = useState<{
    text: string;
    icon?: string | null;
    imageUrl?: string | null;
    shareUrl?: string | null;
    heading?: string | null;
  } | null>(null);
  const [storyGame, setStoryGame] = useState<MovieStoryGameData | null>(null);

  function handleShuffle(mood?: PromptMood) {
    setActiveMood(mood ?? null);
    setDraftText((curr) => pickRandomPrompt(curr, mood));
    setSwapTick((t) => t + 1);
    setError("");
  }

  async function copyText(key: string, value: string, msg: string) {
    setCopiedKey(key);
    setStatus(msg);
    window.setTimeout(
      () => setCopiedKey((curr) => (curr === key ? null : curr)),
      1800
    );
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setStatus(`Copy manually: ${value}`);
    }
  }

  async function handleAddQuestion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setStatus("");
    const cleaned = draftText.trim();
    if (!cleaned) {
      setError("Write or shuffle a question first.");
      return;
    }
    if (cleaned.length > 140) {
      setError("Keep your question under 140 characters.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const { data: created, error: insErr } = await supabase
        .from("questions")
        .insert({
          user_id: userId,
          slug,
          text: cleaned,
          prompt_icon: draftIcon,
          prompt_image_url: draftImageUrl,
          is_active: true,
          is_primary: questions.length === 0,
        })
        .select(
          "id, slug, text, prompt_icon, prompt_image_url, is_active, is_primary, created_at"
        )
        .single();

      if (insErr || !created) {
        setError("Could not create question right now.");
        return;
      }

      if (questions.length === 0) {
        await supabase
          .from("users")
          .update({
            prompt: cleaned,
            prompt_icon: draftIcon,
            prompt_image_url: draftImageUrl,
          })
          .eq("id", userId);
      }

      const fullCreated: OwnedQuestion = { ...created, reply_count: 0 };
      const qUrl = `${origin}/${username}?q=${fullCreated.slug}`;
      setQuestions((prev) => [fullCreated, ...prev]);
      setJustPosted(fullCreated);
      setExpandedQId(fullCreated.id);
      setStatus("Question live! Post your Story card & copy link below.");
      setSwapTick((t) => t + 1);

      // Immediately open Story card modal with Copy link right inside!
      setStoryTarget({
        text: fullCreated.text,
        icon: fullCreated.prompt_icon,
        imageUrl: fullCreated.prompt_image_url,
        shareUrl: qUrl,
        heading: "Question is Live!",
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSetPrimary(q: OwnedQuestion) {
    setError("");
    setStatus("Set as your main question!");
    setQuestions((prev) =>
      prev.map((item) => ({
        ...item,
        is_primary: item.id === q.id,
        is_active: item.id === q.id ? true : item.is_active,
      }))
    );
    const supabase = createClient();
    await supabase
      .from("questions")
      .update({ is_primary: false })
      .eq("user_id", userId);
    const { error: upErr } = await supabase
      .from("questions")
      .update({ is_primary: true, is_active: true })
      .eq("id", q.id);
    if (!upErr) {
      await supabase
        .from("users")
        .update({
          prompt: q.text,
          prompt_icon: q.prompt_icon,
          prompt_image_url: q.prompt_image_url,
        })
        .eq("id", userId);
      router.refresh();
    }
  }

  async function handleToggleActive(q: OwnedQuestion) {
    const prevActive = q.is_active;
    const next = !prevActive;
    setQuestions((prev) =>
      prev.map((item) =>
        item.id === q.id ? { ...item, is_active: next } : item
      )
    );
    const supabase = createClient();
    const { error: upErr } = await supabase
      .from("questions")
      .update({ is_active: next })
      .eq("id", q.id);
    if (upErr) {
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id ? { ...item, is_active: prevActive } : item
        )
      );
      setError("Could not update question status.");
      return;
    }
    router.refresh();
  }

  async function handleDeleteQuestion(q: OwnedQuestion) {
    if (q.is_primary) return;
    setQuestions((prev) => prev.filter((item) => item.id !== q.id));
    if (justPosted?.id === q.id) setJustPosted(null);
    setStatus("Question removed. Old inbox replies stay saved.");
    const supabase = createClient();
    const { error: delErr } = await supabase.from("questions").delete().eq("id", q.id);
    if (delErr) {
      setError("Could not remove question right now.");
      router.refresh();
      return;
    }
    router.refresh();
  }

  async function handleSaveQuestionEdit(q: OwnedQuestion) {
    const cleaned = editQText.trim();
    if (!cleaned) {
      setError("Question cannot be empty.");
      return;
    }
    if (cleaned.length > 140) {
      setError("Keep your question under 140 characters.");
      return;
    }
    setError("");
    setStatus("");
    setSavingEditQ(true);
    try {
      const supabase = createClient();
      const { error: upErr } = await supabase
        .from("questions")
        .update({ text: cleaned })
        .eq("id", q.id);
      if (upErr) {
        setError("Could not update question right now.");
        return;
      }
      if (q.is_primary) {
        await supabase
          .from("users")
          .update({ prompt: cleaned })
          .eq("id", userId);
      }
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id ? { ...item, text: cleaned } : item
        )
      );
      setEditingQId(null);
      setEditQText("");
      setStatus("Question updated!");
      router.refresh();
    } finally {
      setSavingEditQ(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Main Question Generator Card */}
      <Card as="section" padding="lg" className="animate-hero-rise">
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-surface-soft px-3 py-2 text-[0.6875rem] font-extrabold text-ink-secondary">
          <span>1. Post question</span>
          <span aria-hidden="true">→</span>
          <span>2. Share Story + link</span>
          <span aria-hidden="true">→</span>
          <span>3. Read in Inbox</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PromptBadge
              icon={draftIcon}
              imageUrl={draftImageUrl}
              size="sm"
              alt={`@${username}'s icon`}
            />
            <span className="text-[0.8125rem] font-extrabold text-violet-deep">
              @{username}
              {paused ? " · Paused" : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleShuffle()}
            className="press-tactile inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink-primary px-3 text-[0.75rem] font-extrabold text-white hover:opacity-90 cursor-pointer"
          >
            <svg
              key={`spin-${swapTick}`}
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className={swapTick > 0 ? "animate-spin-once" : ""}
            >
              <path
                d="M12 3L14.2 8.8L20 11L14.2 13.2L12 19L9.8 13.2L4 11L9.8 8.8L12 3Z"
                fill="currentColor"
              />
            </svg>
            <span>Change question</span>
          </button>
        </div>

        <h1 className="mt-3 text-section text-ink-primary">Ask a question</h1>
        <p className="mt-1 text-[0.875rem] text-ink-secondary">
          Posting opens your Story card immediately with a one-tap Copy link button.
        </p>

        <form onSubmit={handleAddQuestion} className="mt-3 flex flex-col gap-3" noValidate>
          <div className="relative">
            <textarea
              id="my-question-input"
              key={`qinput-${swapTick}`}
              rows={2}
              maxLength={140}
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                if (error) setError("");
              }}
              placeholder="Ask friends anything..."
              aria-label="New question text"
              className={`w-full resize-none rounded-2xl border border-surface-border-strong bg-white px-3.5 py-2.5 text-[1rem] leading-[1.35] font-bold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none focus:ring-2 focus:ring-violet-brand/25 ${
                swapTick > 0 ? "animate-question-swap" : ""
              }`}
            />
            <span className="absolute right-3 bottom-2 text-[0.6875rem] font-semibold text-ink-muted">
              {draftText.length}/140
            </span>
          </div>

          <details className="rounded-2xl border border-surface-border bg-surface-soft">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-[0.75rem] font-extrabold text-ink-primary">
              <span>Mood &amp; custom icon (optional)</span>
              <span className="text-ink-muted">▾</span>
            </summary>
            <div className="space-y-3 border-t border-surface-border px-3 py-3">
              <div>
                <p className="mb-1.5 text-[0.6875rem] font-bold text-ink-secondary">
                  Shuffle by mood
                </p>
                <div
                  className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 snap-x"
                  role="group"
                  aria-label="Shuffle by mood"
                >
                  {PROMPT_MOODS.map((mood) => (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => handleShuffle(mood.id)}
                      className={`press-tactile inline-flex min-h-10 shrink-0 snap-start items-center rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                        activeMood === mood.id
                          ? "border-violet-brand bg-violet-brand text-white"
                          : "border-surface-border bg-white text-ink-secondary hover:bg-[#eee8f9]"
                      }`}
                    >
                      {mood.label}
                    </button>
                  ))}
                </div>
              </div>

              <PromptPicker
                selectedIcon={draftIcon}
                onSelectIcon={setDraftIcon}
                imageUrl={draftImageUrl}
                onChangeImageUrl={setDraftImageUrl}
                userId={userId}
                disabled={saving}
                compact={true}
              />
            </div>
          </details>

          {error ? (
            <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
              {error}
            </p>
          ) : null}

          {status && !justPosted ? (
            <p
              role="status"
              aria-live="polite"
              className="animate-pop-badge text-[0.8125rem] font-bold text-success"
            >
              {status}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() =>
                setStoryTarget({
                  text: draftText.trim() || initialPrompt,
                  icon: draftIcon,
                  imageUrl: draftImageUrl,
                  shareUrl: `${origin}/${username}`,
                })
              }
            >
              Preview Story
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? "Posting..." : "Post & Share"}
            </Button>
          </div>
        </form>

        {/* Persistent Just Posted card right below form */}
        {justPosted ? (
          <div className="animate-pop-badge mt-3 rounded-2xl border border-success/40 bg-success-bg p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-extrabold text-success">
                  ✓ Just posted live!
                </p>
                <p className="truncate text-[0.875rem] font-extrabold text-ink-primary">
                  {justPosted.text}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss just posted"
                onClick={() => setJustPosted(null)}
                className="text-[0.875rem] font-bold text-ink-muted cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setStoryTarget({
                    text: justPosted.text,
                    icon: justPosted.prompt_icon,
                    imageUrl: justPosted.prompt_image_url,
                    shareUrl: `${origin}/${username}?q=${justPosted.slug}`,
                    heading: "Question is Live!",
                  })
                }
                className="press-tactile min-h-9 rounded-full bg-violet-brand px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
              >
                Story card
              </button>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `jp-${justPosted.id}`,
                    `${origin}/${username}?q=${justPosted.slug}`,
                    "Question link copied!"
                  )
                }
                className="press-tactile min-h-9 rounded-full bg-white px-2 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
              >
                {copiedKey === `jp-${justPosted.id}` ? "Copied!" : "Copy link"}
              </button>
              <Link
                href={`/${username}?q=${justPosted.slug}`}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink-primary px-2 text-[0.8125rem] font-extrabold text-white"
              >
                <LinkPendingLabel>View page</LinkPendingLabel>
              </Link>
            </div>
          </div>
        ) : null}
      </Card>

      {/* All Posted Question Cards (tap any card to expand full actions & details) */}
      <Card as="section" padding="md">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
            Your questions ({questions.length})
          </h2>
          <Link
            href="/inbox"
            className="text-[0.75rem] font-extrabold text-violet-deep underline underline-offset-2"
          >
            Inbox →
          </Link>
        </div>
        <p className="mt-0.5 text-[0.75rem] text-ink-muted">
          Tap any question to view Story card, link, replies, edit &amp; controls.
        </p>

        {questions.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-surface-border-strong bg-surface-soft p-4 text-center">
            <p className="text-[0.9375rem] font-extrabold text-ink-primary">
              No live questions yet
            </p>
            <p className="mt-1 text-[0.8125rem] text-ink-secondary">
              Write or shuffle a prompt above to share your first anonymous Q&amp;A link.
            </p>
            <div className="mt-3">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => document.getElementById("my-question-input")?.focus()}
              >
                Write a question
              </Button>
            </div>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-2.5">
            {questions.map((q) => {
              const qUrl = `${origin}/${username}?q=${q.slug}`;
              const isOpen = expandedQId === q.id || editingQId === q.id;
              return (
                <li
                  key={q.id}
                  className={`rounded-2xl border p-3 transition-colors ${
                    q.is_primary
                      ? "border-violet-brand/45 bg-surface-soft"
                      : "border-surface-border bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedQId((curr) => (curr === q.id ? null : q.id))
                    }
                    className="flex w-full items-start gap-2.5 text-left cursor-pointer"
                  >
                    <PromptBadge
                      icon={q.prompt_icon}
                      imageUrl={q.prompt_image_url}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                        {q.is_primary ? "Main · " : ""}
                        {q.is_active ? "Live" : "Paused"} · {q.reply_count || 0}{" "}
                        {q.reply_count === 1 ? "reply" : "replies"}
                      </p>
                      <p className="mt-0.5 text-[0.9375rem] leading-[1.3] font-extrabold text-ink-primary">
                        {q.text}
                      </p>
                    </div>
                    <span className="mt-1 shrink-0 text-[0.75rem] font-bold text-ink-muted">
                      {isOpen ? "▴" : "▾"}
                    </span>
                  </button>

                  {editingQId === q.id ? (
                    <div className="mt-2.5 flex flex-col gap-2 border-t border-surface-border pt-2.5">
                      <textarea
                        rows={2}
                        maxLength={140}
                        value={editQText}
                        onChange={(e) => setEditQText(e.target.value)}
                        aria-label="Edit question text"
                        className="w-full resize-none rounded-xl border border-violet-brand bg-white px-3 py-2 text-[1rem] leading-[1.35] font-bold text-ink-primary focus:outline-none focus:ring-2 focus:ring-violet-brand/25"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveQuestionEdit(q)}
                          disabled={savingEditQ}
                          className="press-tactile inline-flex min-h-8 items-center rounded-full bg-violet-brand px-3 text-[0.6875rem] font-extrabold text-white disabled:opacity-60 cursor-pointer"
                        >
                          {savingEditQ ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQId(null);
                            setEditQText("");
                          }}
                          disabled={savingEditQ}
                          className="min-h-8 rounded-full bg-surface-soft px-3 text-[0.6875rem] font-bold text-ink-secondary cursor-pointer"
                        >
                          Cancel
                        </button>
                        <span className="ml-auto text-[0.6875rem] font-semibold text-ink-muted">
                          {editQText.length}/140
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {isOpen && editingQId !== q.id ? (
                    <div className="mt-2.5 space-y-2 border-t border-surface-border pt-2.5">
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setStoryTarget({
                              text: q.text,
                              icon: q.prompt_icon,
                              imageUrl: q.prompt_image_url,
                              shareUrl: qUrl,
                            })
                          }
                          className="press-tactile min-h-9 rounded-full bg-violet-brand px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
                        >
                          Story card
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(q.id, qUrl, "Question link copied!")
                          }
                          className="press-tactile min-h-9 rounded-full bg-ink-primary px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
                        >
                          {copiedKey === q.id ? "Copied!" : "Copy link"}
                        </button>
                        <Link
                          href={`/${username}?q=${q.slug}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-full border border-surface-border-strong bg-white px-2 text-[0.8125rem] font-extrabold text-ink-primary"
                        >
                          <LinkPendingLabel>View page</LinkPendingLabel>
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQId(q.id);
                            setEditQText(q.text);
                            setError("");
                          }}
                          className="min-h-8 rounded-full bg-white px-2.5 text-[0.6875rem] font-bold text-ink-primary border border-surface-border cursor-pointer"
                        >
                          Edit
                        </button>
                        {!q.is_primary ? (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(q)}
                            className="min-h-8 rounded-full bg-white px-2.5 text-[0.6875rem] font-bold text-violet-deep border border-surface-border cursor-pointer"
                          >
                            Make main
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleToggleActive(q)}
                          className="min-h-8 rounded-full bg-white px-2.5 text-[0.6875rem] font-bold text-ink-secondary border border-surface-border cursor-pointer"
                        >
                          {q.is_active ? "Pause" : "Resume"}
                        </button>
                        <Link
                          href="/inbox"
                          className="inline-flex min-h-8 items-center rounded-full bg-white px-2.5 text-[0.6875rem] font-bold text-ink-secondary border border-surface-border"
                        >
                          Replies ({q.reply_count || 0})
                        </Link>
                        {!q.is_primary ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q)}
                            className="min-h-8 rounded-full px-2.5 text-[0.6875rem] font-bold text-danger cursor-pointer"
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Live Movies, Battles & Tier/Ranking Lists with FULL details & actions */}
      {liveGames.length > 0 ? (
        <Card as="section" padding="md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              Your Movie Votes &amp; Battles ({liveGames.length})
            </h2>
            <Link
              href="/games"
              className="text-[0.75rem] font-extrabold text-violet-deep underline underline-offset-2"
            >
              Manage →
            </Link>
          </div>
          <p className="mt-0.5 text-[0.75rem] text-ink-muted">
            Tap any poll or battle for live results, Story card &amp; share link.
          </p>

          <ul className="mt-2.5 flex flex-col gap-2">
            {liveGames.map((g) => {
              const isBattle = g.mode === "battle";
              const isOpen = expandedGameId === g.id;
              const totalVotes = g.options.reduce(
                (s, o) => s + (o.eliminated_in_round ? 0 : o.vote_count),
                0
              );
              const maxVotes = Math.max(
                0,
                ...g.options.map((o) =>
                  o.eliminated_in_round ? 0 : o.vote_count
                )
              );
              const leader = g.options.find(
                (o) =>
                  (g.winner_option_id && o.id === g.winner_option_id) ||
                  (!o.eliminated_in_round &&
                    maxVotes > 0 &&
                    o.vote_count === maxVotes)
              );
              const countdown =
                g.status === "active" ? formatCountdown(g.closes_at) : null;

              return (
                <li
                  key={g.id}
                  className="rounded-2xl border border-surface-border bg-surface-soft p-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGameId((curr) => (curr === g.id ? null : g.id))
                    }
                    className="flex w-full items-start justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                        {isBattle ? `⚔️ Battle R${g.current_round}` : "🎬 Movie Vote"} ·{" "}
                        {g.status === "active" ? "Live" : "Closed"} · {totalVotes}{" "}
                        {totalVotes === 1 ? "vote" : "votes"}
                        {countdown ? ` · ${countdown}` : ""}
                      </p>
                      <p className="truncate text-[0.9375rem] font-extrabold text-ink-primary">
                        {g.title}
                      </p>
                      {leader ? (
                        <p className="text-[0.75rem] font-semibold text-ink-secondary">
                          {g.winner_option_id
                            ? `Winner: ${leader.title}`
                            : isBattle
                            ? `Most voted out: ${leader.title}`
                            : `Leading: ${leader.title}`}
                        </p>
                      ) : null}
                    </div>
                    <span className="mt-1 shrink-0 text-[0.75rem] font-bold text-ink-muted">
                      {isOpen ? "▴" : "▾"}
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="mt-2.5 space-y-2 border-t border-surface-border pt-2.5">
                      <ul className="space-y-1">
                        {g.options.slice(0, 6).map((opt) => {
                          const isOut = Boolean(opt.eliminated_in_round);
                          const pct =
                            totalVotes > 0 && !isOut
                              ? Math.round((opt.vote_count / totalVotes) * 100)
                              : 0;
                          const thumb = getPosterDisplayUrl(
                            opt.poster_path,
                            opt.custom_poster_url,
                            "w92"
                          );
                          return (
                            <li
                              key={opt.id}
                              className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5 text-[0.75rem] font-bold"
                            >
                              {thumb ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={thumb}
                                  alt=""
                                  className="h-6 w-4 shrink-0 rounded-sm object-cover"
                                />
                              ) : null}
                              <span
                                className={`min-w-0 flex-1 truncate ${
                                  isOut
                                    ? "line-through text-ink-muted"
                                    : "text-ink-primary"
                                }`}
                              >
                                {opt.title}
                              </span>
                              <span className="shrink-0 text-violet-deep">
                                {isOut
                                  ? `OUT R${opt.eliminated_in_round}`
                                  : `${pct}% (${opt.vote_count})`}
                              </span>
                            </li>
                          );
                        })}
                      </ul>

                      {isBattle && g.round_history.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {g.round_history.map((h) => (
                            <span
                              key={`ml-h-${g.id}-${h.round}`}
                              className="rounded-full bg-white px-2 py-0.5 text-[0.6875rem] font-bold text-ink-secondary"
                            >
                              R{h.round} out: {h.eliminated_title}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setStoryGame({
                              slug: g.slug,
                              title: g.title,
                              description: g.description,
                              category: g.category,
                              mode: g.mode,
                              status: g.status,
                              current_round: g.current_round,
                              winner_option_id: g.winner_option_id,
                              round_history: g.round_history,
                              options: g.options,
                            })
                          }
                          className="press-tactile min-h-9 rounded-full bg-violet-brand px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
                        >
                          {g.status === "closed" ? "Winner card" : "Story card"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              g.id,
                              `${origin}/g/${g.slug}`,
                              "Vote link copied!"
                            )
                          }
                          className="press-tactile min-h-9 rounded-full bg-ink-primary px-2 text-[0.6875rem] font-extrabold text-white cursor-pointer"
                        >
                          {copiedKey === g.id ? "Copied!" : "Copy link"}
                        </button>
                        <Link
                          href={`/g/${g.slug}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-full border border-surface-border-strong bg-white px-2 text-[0.8125rem] font-extrabold text-ink-primary"
                        >
                          <LinkPendingLabel>Open poll</LinkPendingLabel>
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {liveTierLists.length > 0 ? (
        <Card as="section" padding="md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              Your Tier Lists &amp; Rankings ({liveTierLists.length})
            </h2>
            <Link
              href="/tiers"
              className="text-[0.8125rem] font-extrabold text-violet-deep underline underline-offset-2"
            >
              <LinkPendingLabel>Edit →</LinkPendingLabel>
            </Link>
          </div>
          <ul className="mt-2.5 flex flex-col gap-2">
            {liveTierLists.map((t) => {
              const isOpen = expandedTierId === t.id;
              return (
                <li
                  key={t.id}
                  className="rounded-2xl border border-surface-border bg-surface-soft p-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedTierId((curr) => (curr === t.id ? null : t.id))
                    }
                    className="flex w-full items-start justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[0.8125rem] font-extrabold text-violet-deep">
                        {t.is_ranking ? "Ranking List" : "Tier List"} ·{" "}
                        {t.movie_count} movies
                      </p>
                      <p className="truncate text-[0.9375rem] font-extrabold text-ink-primary">
                        {t.title}
                      </p>
                    </div>
                    <span className="mt-1 shrink-0 text-[0.8125rem] font-bold text-ink-muted">
                      {isOpen ? "▴" : "▾"}
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-surface-border pt-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            t.id,
                            `${origin}/t/${t.slug}`,
                            "Share link copied!"
                          )
                        }
                        className="press-tactile min-h-11 rounded-full bg-ink-primary px-2 text-[0.8125rem] font-extrabold text-white cursor-pointer"
                      >
                        {copiedKey === t.id ? "Copied!" : "Copy"}
                      </button>
                      <Link
                        href={`/t/${t.slug}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-surface-border-strong bg-white px-2 text-[0.8125rem] font-extrabold text-ink-primary"
                      >
                        <LinkPendingLabel>View</LinkPendingLabel>
                      </Link>
                      <Link
                        href="/tiers"
                        className="inline-flex min-h-11 items-center justify-center rounded-full bg-violet-brand px-2 text-[0.8125rem] font-extrabold text-white"
                      >
                        <LinkPendingLabel>Edit</LinkPendingLabel>
                      </Link>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {storyTarget ? (
        <StoryCardModal
          open
          kind="share"
          username={username}
          text={storyTarget.text || initialPrompt}
          promptIcon={storyTarget.icon || draftIcon}
          promptImageUrl={storyTarget.imageUrl ?? draftImageUrl}
          shareUrl={storyTarget.shareUrl}
          heading={storyTarget.heading}
          onClose={() => setStoryTarget(null)}
        />
      ) : null}

      {storyGame ? (
        <MovieStoryCardModal
          open
          username={username}
          game={storyGame}
          onClose={() => setStoryGame(null)}
        />
      ) : null}
    </div>
  );
}
