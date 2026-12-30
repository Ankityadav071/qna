"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { PromptBadge } from "@/components/PromptBadge";
import { PromptPicker } from "@/components/PromptPicker";
import { StoryCardModal } from "@/components/StoryCardModal";
import { DEFAULT_SITE_URL } from "@/lib/brand";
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
}

interface LiveGameRef {
  id: string;
  slug: string;
  title: string;
  mode: string;
  status: string;
  current_round: number;
}

interface LiveTierRef {
  id: string;
  slug: string;
  title: string;
  is_public: boolean;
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
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [editQText, setEditQText] = useState("");
  const [savingEditQ, setSavingEditQ] = useState(false);
  const [storyTarget, setStoryTarget] = useState<{
    text: string;
    icon?: string | null;
    imageUrl?: string | null;
  } | null>(null);

  const hubUrl = `${origin}/${username}`;
  const displayHub = `${origin.replace(/^https?:\/\//, "")}/${username}`;

  function handleShuffle(mood?: PromptMood) {
    setActiveMood(mood ?? null);
    setDraftText((curr) => pickRandomPrompt(curr, mood));
    setSwapTick((t) => t + 1);
    setError("");
  }

  async function copyText(key: string, value: string, msg: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setStatus(msg);
      window.setTimeout(() => setCopiedKey(null), 2000);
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

      // Sync main users.prompt if this is the first question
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

      setQuestions((prev) => [created, ...prev]);
      setStatus("New question live! Share its link or story card below.");
      setSwapTick((t) => t + 1);
    } finally {
      setSaving(false);
    }
  }

  async function handleSetPrimary(q: OwnedQuestion) {
    setError("");
    setStatus("");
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
      setQuestions((prev) =>
        prev.map((item) => ({
          ...item,
          is_primary: item.id === q.id,
          is_active: item.id === q.id ? true : item.is_active,
        }))
      );
      setStatus("Set as your main question!");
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
    }
  }

  async function handleDeleteQuestion(q: OwnedQuestion) {
    if (q.is_primary) return;
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("questions")
      .delete()
      .eq("id", q.id);
    if (!delErr) {
      setQuestions((prev) => prev.filter((item) => item.id !== q.id));
      setStatus("Question removed. Old inbox replies keep their saved question label.");
    }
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
      setStatus("Question updated! Old inbox replies keep their original question label.");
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
          <span>2. Share link / Story</span>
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

        <h1 className="mt-3 text-section text-ink-primary">
          Ask a question
        </h1>
        <p className="mt-1 text-[0.875rem] text-ink-secondary">
          Write your own or tap <strong>Change question</strong>. Friends reply privately without an account.
        </p>

        <form onSubmit={handleAddQuestion} className="mt-3 flex flex-col gap-3" noValidate>
          <div className="relative">
            <textarea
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
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Shuffle by mood"
                >
                  {PROMPT_MOODS.map((mood) => (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => handleShuffle(mood.id)}
                      className={`press-tactile inline-flex min-h-8 items-center rounded-full border px-2.5 text-[0.75rem] font-extrabold cursor-pointer ${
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

          {status ? (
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
                })
              }
            >
              Story card
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? "Posting..." : "Post question"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Overall Live Hub Link */}
      <Card as="section" padding="md" className="text-center">
        <p className="text-[0.75rem] font-extrabold tracking-[0.02em] text-violet-deep">
          ALL LIVE LINKS HUB
        </p>
        <div className="mt-2 rounded-2xl border border-surface-border-strong bg-surface-soft px-3 py-2.5">
          <code className="break-all text-[0.875rem] font-extrabold text-ink-primary">
            {displayHub}
          </code>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => copyText("hub", hubUrl, "Overall hub link copied!")}
          >
            {copiedKey === "hub" ? "Copied!" : "Copy hub link"}
          </Button>
          <Link
            href={`/${username}`}
            className={buttonClasses({ variant: "secondary", size: "md" })}
          >
            Preview page
          </Link>
        </div>
      </Card>

      {/* Live Questions List */}
      <Card as="section" padding="md">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
            Your questions ({questions.length})
          </h2>
        </div>

        {questions.length === 0 ? (
          <p className="mt-2 text-[0.875rem] text-ink-secondary">
            Post your first question above to get a shareable link.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2.5">
            {questions.map((q) => {
              const qUrl = `${origin}/${username}?q=${q.slug}`;
              return (
                <li
                  key={q.id}
                  className={`rounded-2xl border p-3 ${
                    q.is_primary
                      ? "border-violet-brand/45 bg-surface-soft"
                      : "border-surface-border bg-white"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <PromptBadge
                      icon={q.prompt_icon}
                      imageUrl={q.prompt_image_url}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                        {q.is_primary ? "Main · " : ""}
                        {q.is_active ? "Live" : "Paused"}
                      </p>
                      {editingQId === q.id ? (
                        <div className="mt-1.5 flex flex-col gap-2">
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
                      ) : (
                        <p className="mt-0.5 text-[0.9375rem] leading-[1.3] font-extrabold text-ink-primary">
                          {q.text}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(q.id, qUrl, "Question link copied!")
                      }
                      className="press-tactile inline-flex min-h-8 items-center rounded-full bg-ink-primary px-3 text-[0.6875rem] font-extrabold text-white cursor-pointer"
                    >
                      {copiedKey === q.id ? "Copied!" : "Copy link"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStoryTarget({
                          text: q.text,
                          icon: q.prompt_icon,
                          imageUrl: q.prompt_image_url,
                        })
                      }
                      className="press-tactile inline-flex min-h-8 items-center rounded-full border border-surface-border-strong bg-white px-3 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
                    >
                      Story card
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQId(q.id);
                        setEditQText(q.text);
                        setError("");
                      }}
                      className="min-h-8 rounded-full bg-surface-soft px-2.5 text-[0.6875rem] font-bold text-ink-primary cursor-pointer"
                    >
                      Edit
                    </button>
                    {!q.is_primary ? (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(q)}
                        className="min-h-8 rounded-full bg-surface-soft px-2.5 text-[0.6875rem] font-bold text-violet-deep cursor-pointer"
                      >
                        Make main
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleToggleActive(q)}
                      className="min-h-8 rounded-full bg-surface-soft px-2.5 text-[0.6875rem] font-bold text-ink-secondary cursor-pointer"
                    >
                      {q.is_active ? "Pause" : "Resume"}
                    </button>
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
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Quick links for live Movie Games & Tier Lists */}
      {liveGames.length > 0 || liveTierLists.length > 0 ? (
        <Card as="section" padding="md">
          <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
            Other live links
          </h2>
          <ul className="mt-2.5 flex flex-col gap-2">
            {liveGames.map((g) => (
              <li
                key={g.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface-soft px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                    {g.mode === "battle" ? `Battle R${g.current_round}` : "Movie Vote"}
                  </p>
                  <p className="truncate text-[0.875rem] font-bold text-ink-primary">
                    {g.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyText(g.id, `${origin}/g/${g.slug}`, "Game link copied!")
                  }
                  className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
                >
                  {copiedKey === g.id ? "Copied" : "Copy"}
                </button>
              </li>
            ))}
            {liveTierLists.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface-soft px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                    Tier List
                  </p>
                  <p className="truncate text-[0.875rem] font-bold text-ink-primary">
                    {t.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyText(t.id, `${origin}/t/${t.slug}`, "Tier link copied!")
                  }
                  className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
                >
                  {copiedKey === t.id ? "Copied" : "Copy"}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <StoryCardModal
        open={storyTarget !== null}
        kind="share"
        username={username}
        text={storyTarget?.text || initialPrompt}
        promptIcon={storyTarget?.icon || draftIcon}
        promptImageUrl={storyTarget?.imageUrl ?? draftImageUrl}
        onClose={() => setStoryTarget(null)}
        onExported={() => setStatus("Story card ready!")}
      />
    </div>
  );
}
