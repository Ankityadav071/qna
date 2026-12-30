"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { PromptBadge } from "@/components/PromptBadge";
import { PromptPicker } from "@/components/PromptPicker";
import { type PromptIconId } from "@/lib/prompt-icons";
import {
  pickRandomPrompt,
  PROMPT_MOODS,
  type PromptMood,
} from "@/lib/random-prompts";
import { createClient } from "@/lib/supabase/client";

interface SetupCardProps {
  userId: string;
  username: string;
  initialPrompt: string;
  initialPromptIcon?: string | null;
  initialPromptImageUrl?: string | null;
}

export function SetupCard({
  userId,
  username,
  initialPrompt,
  initialPromptIcon,
  initialPromptImageUrl,
}: SetupCardProps) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [promptIcon, setPromptIcon] = useState<PromptIconId>(
    (initialPromptIcon as PromptIconId) || "spark"
  );
  const [promptImageUrl, setPromptImageUrl] = useState<string | null>(
    initialPromptImageUrl ?? null
  );
  const [activeMood, setActiveMood] = useState<PromptMood | null>(null);
  const [swapTick, setSwapTick] = useState(0);
  const [badgeTick, setBadgeTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function handleRandomize(mood?: PromptMood) {
    setActiveMood(mood ?? null);
    setPrompt((curr) => pickRandomPrompt(curr, mood));
    setSwapTick((t) => t + 1);
    setError("");
  }

  function handleIconChange(icon: PromptIconId) {
    setPromptIcon(icon);
    setBadgeTick((t) => t + 1);
  }

  function handleImageChange(url: string | null) {
    setPromptImageUrl(url);
    setBadgeTick((t) => t + 1);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const cleaned = prompt.trim();
    if (!cleaned) {
      setError("Pick or type a question before saving.");
      return;
    }
    if (cleaned.length > 140) {
      setError("Keep it under 140 characters.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: dbError } = await supabase
        .from("users")
        .update({
          prompt: cleaned,
          prompt_icon: promptIcon,
          prompt_image_url: promptImageUrl,
        })
        .eq("id", userId);

      if (dbError) {
        setError("Could not save right now. Please try again.");
        setSaving(false);
        return;
      }

      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/my-link");
    } catch {
      setError("Network issue. Please try again.");
      setSaving(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="animate-hero-rise">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-2.5 py-1 text-[0.75rem] font-extrabold text-violet-deep">
          <span className="h-1.5 w-1.5 rounded-full bg-coral-brand" aria-hidden="true" />
          Step 2 · Quick setup
        </span>
        <span className="text-[0.75rem] font-bold text-ink-muted">@{username}</span>
      </div>

      <h1 className="text-section text-ink-primary">Pick your vibe</h1>
      <p className="mt-1 text-[0.9375rem] text-ink-secondary">
        Shuffle a question or write your own. Takes 5 seconds.
      </p>

      {/* Clean story-style live preview with built-in Change question shuffle */}
      <div
        className="hover-lift mt-4 rounded-[22px] p-[1.5px] shadow-[var(--shadow-note)]"
        style={{
          background:
            "linear-gradient(135deg, #7C3AED 0%, #FF5E7E 55%, #FFB443 100%)",
        }}
      >
        <div className="rounded-[20.5px] bg-white p-4">
          <div className="flex items-start gap-3">
            <div
              key={`badge-${badgeTick}`}
              className={badgeTick > 0 ? "animate-vote-pop" : ""}
            >
              <PromptBadge
                icon={promptIcon}
                imageUrl={promptImageUrl}
                size="lg"
                alt="Preview of your question icon"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[0.75rem] font-extrabold text-violet-deep">
                  @{username}
                </span>
                <button
                  type="button"
                  id="setup-random-btn"
                  onClick={() => handleRandomize()}
                  disabled={saving}
                  className="press-tactile inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink-primary px-3 text-[0.75rem] font-extrabold text-white hover:opacity-90 cursor-pointer"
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
              <p
                key={`q-${swapTick}`}
                className={`mt-1.5 min-h-[2.6rem] text-[1.0625rem] leading-[1.3] font-extrabold text-ink-primary ${
                  swapTick > 0 ? "animate-question-swap" : ""
                }`}
              >
                {prompt.trim() || "Your question shows up right here."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick mood chips for effortless one-tap random questions */}
      <div
        className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 snap-x"
        role="group"
        aria-label="Shuffle question by mood"
      >
        {PROMPT_MOODS.map((mood) => {
          const selected = activeMood === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              onClick={() => handleRandomize(mood.id)}
              disabled={saving}
              className={`press-tactile inline-flex min-h-10 shrink-0 snap-start items-center rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                selected
                  ? "border-violet-brand bg-violet-brand text-white"
                  : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
              }`}
            >
              {mood.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="mt-4 flex flex-col gap-4" noValidate>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="setup-prompt"
              className="text-[0.875rem] font-bold text-ink-primary"
            >
              Edit question
            </label>
            <span className="text-[0.75rem] font-semibold text-ink-muted">
              {prompt.length}/140
            </span>
          </div>
          <textarea
            id="setup-prompt"
            rows={2}
            maxLength={140}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (activeMood) setActiveMood(null);
              if (error) setError("");
            }}
            placeholder="Ask friends anything..."
            disabled={saving}
            className="w-full resize-none rounded-2xl border border-surface-border-strong bg-white px-3.5 py-2.5 text-[1rem] leading-[1.4] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none focus:ring-2 focus:ring-violet-brand/25"
          />
          {error ? (
            <p role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger">
              {error}
            </p>
          ) : null}
        </div>

        <PromptPicker
          selectedIcon={promptIcon}
          onSelectIcon={handleIconChange}
          imageUrl={promptImageUrl}
          onChangeImageUrl={handleImageChange}
          userId={userId}
          disabled={saving}
          compact={true}
        />

        <div className="mt-1 flex flex-col gap-1.5">
          <Button type="submit" variant="primary" size="lg" fullWidth disabled={saving}>
            {saving ? "Saving..." : "Save & get my link"}
          </Button>
          <Link
            href="/my-link"
            className={buttonClasses({
              variant: "ghost",
              size: "md",
              fullWidth: true,
            })}
          >
            Skip for now
          </Link>
        </div>
      </form>
    </Card>
  );
}
