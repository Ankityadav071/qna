"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldTextarea } from "@/components/Field";
import { PromptBadge } from "@/components/PromptBadge";
import { PromptPicker } from "@/components/PromptPicker";
import { type PromptIconId } from "@/lib/prompt-icons";
import { pickRandomPrompt } from "@/lib/random-prompts";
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
  const router = useRouter();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [promptIcon, setPromptIcon] = useState<PromptIconId>(
    (initialPromptIcon as PromptIconId) || "spark"
  );
  const [promptImageUrl, setPromptImageUrl] = useState<string | null>(
    initialPromptImageUrl ?? null
  );
  const [swapTick, setSwapTick] = useState(0);
  const [badgeTick, setBadgeTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function handleRandomize() {
    setPrompt((curr) => pickRandomPrompt(curr));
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
      setError("Write a short question before continuing.");
      return;
    }
    if (cleaned.length > 140) {
      setError("Keep your question under 140 characters.");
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
        setError("Could not save your question right now. Please try again.");
        setSaving(false);
        return;
      }

      router.push("/my-link");
      router.refresh();
    } catch {
      setError("Network issue. Please try again.");
      setSaving(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="animate-hero-rise">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[0.75rem] font-extrabold text-violet-deep">
          Step 2 of 2 · @{username}
        </p>
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-soft" aria-hidden="true">
          <div className="h-full w-full rounded-full bg-coral-brand" />
        </div>
      </div>

      <div className="text-center">
        <h1 className="text-section text-ink-primary">
          Set your question & icon
        </h1>
        <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
          Add your own prompt and upload a custom image or pick an icon.
        </p>
      </div>

      {/* Live preview with swap and icon-pop micro-interactions */}
      <div className="hover-lift mt-5 flex items-start gap-3 rounded-2xl border border-surface-border-strong/50 bg-surface-soft/85 p-3.5 text-left">
        <div key={`badge-${badgeTick}`} className={badgeTick > 0 ? "animate-vote-pop" : ""}>
          <PromptBadge
            icon={promptIcon}
            imageUrl={promptImageUrl}
            size="lg"
            alt="Preview of your question icon"
          />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="text-[0.75rem] font-extrabold text-violet-deep">
            @{username}
          </p>
          <p
            key={`q-${swapTick}`}
            className={`mt-0.5 text-[1rem] leading-[1.3] font-extrabold text-ink-primary ${
              swapTick > 0 ? "animate-question-swap" : ""
            }`}
          >
            {prompt.trim() || "Your question shows up right here."}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="mt-5 flex flex-col gap-4" noValidate>
        <FieldTextarea
          id="setup-prompt"
          label="Your custom question"
          rows={2}
          maxLength={140}
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (error) setError("");
          }}
          currentLength={prompt.length}
          placeholder="Ask friends anything..."
          error={error}
          disabled={saving}
        />

        <Button
          type="button"
          id="setup-random-btn"
          variant="secondary"
          size="md"
          fullWidth
          onClick={handleRandomize}
          disabled={saving}
        >
          <svg
            key={`spin-${swapTick}`}
            width="16"
            height="16"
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
        </Button>

        <PromptPicker
          selectedIcon={promptIcon}
          onSelectIcon={handleIconChange}
          imageUrl={promptImageUrl}
          onChangeImageUrl={handleImageChange}
          userId={userId}
          disabled={saving}
        />

        <div className="mt-1 flex flex-col gap-2">
          <Button type="submit" variant="primary" size="lg" fullWidth disabled={saving}>
            {saving ? "Saving..." : "Save & go to my link"}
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
