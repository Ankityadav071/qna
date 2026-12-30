"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldTextarea } from "@/components/Field";
import { PromptBadge } from "@/components/PromptBadge";
import { PromptPicker } from "@/components/PromptPicker";
import { StoryCardModal } from "@/components/StoryCardModal";
import { DEFAULT_PROMPT, DEFAULT_SITE_URL } from "@/lib/brand";
import { type PromptIconId } from "@/lib/prompt-icons";
import { pickRandomPrompt } from "@/lib/random-prompts";
import { createClient } from "@/lib/supabase/client";

interface MyLinkCardProps {
  userId: string;
  username: string;
  initialPrompt: string;
  paused: boolean;
  initialPromptIcon?: string | null;
  initialPromptImageUrl?: string | null;
}

const emptySubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;

export function MyLinkCard({
  userId,
  username,
  initialPrompt,
  paused,
  initialPromptIcon,
  initialPromptImageUrl,
}: MyLinkCardProps) {
  const router = useRouter();
  const origin = useSyncExternalStore(emptySubscribe, getClientOrigin, getServerOrigin);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [promptIcon, setPromptIcon] = useState<PromptIconId>(
    (initialPromptIcon as PromptIconId) || "spark"
  );
  const [promptImageUrl, setPromptImageUrl] = useState<string | null>(
    initialPromptImageUrl ?? null
  );
  const [swapTick, setSwapTick] = useState(0);
  const [setupOpen, setSetupOpen] = useState(false);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [setupStatus, setSetupStatus] = useState("");

  const [copied, setCopied] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  const shareUrl = `${origin}/${username}`;
  const displayUrl = `${origin.replace(/^https?:\/\//, "")}/${username}`;

  async function handleCopy() {
    setStatusNote("");
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setStatusNote("Link copied to your clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusNote("Select the link above and copy it manually.");
    }
  }

  async function handleSaveCustomPrompt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSetupError("");
    setSetupStatus("");
    const cleaned = prompt.trim();
    if (!cleaned) {
      setSetupError("Write a short question first.");
      return;
    }
    if (cleaned.length > 140) {
      setSetupError("Keep your question under 140 characters.");
      return;
    }
    setSavingPrompt(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("users")
        .update({
          prompt: cleaned,
          prompt_icon: promptIcon,
          prompt_image_url: promptImageUrl,
        })
        .eq("id", userId);
      if (error) {
        setSetupError("Could not save your question right now.");
        return;
      }
      setPrompt(cleaned);
      setSetupStatus("Saved! Your link now shows this question and icon.");
      setSetupOpen(false);
    } finally {
      setSavingPrompt(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" padding="lg" className="animate-hero-rise text-center">
        <div className="flex items-center justify-center gap-2.5">
          <PromptBadge
            icon={promptIcon}
            imageUrl={promptImageUrl}
            size="sm"
            alt={`@${username}'s question icon`}
          />
          <p className="text-[0.875rem] font-extrabold tracking-[0.01em] text-violet-deep">
            @{username}
            {paused ? " · Link paused" : ""}
          </p>
        </div>

        <h1 className="mt-2 text-section text-ink-primary">Your personal link</h1>
        <p
          key={`mylink-q-${swapTick}`}
          className={`mt-1.5 text-[0.9375rem] font-medium text-ink-secondary ${
            swapTick > 0 ? "animate-question-swap" : ""
          }`}
        >
          “{prompt}”
        </p>

        <div className="mt-4 rounded-2xl border border-surface-border-strong bg-surface-soft px-4 py-3 text-center">
          <code
            id="personal-link-text"
            className="text-[0.9375rem] font-extrabold text-ink-primary break-all"
          >
            {displayUrl}
          </code>
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <Button
            type="button"
            id="copy-link-btn"
            variant="primary"
            fullWidth
            onClick={handleCopy}
          >
            {copied ? "Copied!" : "Copy my link"}
          </Button>
          <Button
            type="button"
            id="download-story-btn"
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => setStoryOpen(true)}
          >
            Customize & export story card
          </Button>
        </div>

        {statusNote ? (
          <p
            role="status"
            aria-live="polite"
            className="animate-pop-badge mt-3 text-[0.8125rem] font-bold text-success"
          >
            {statusNote}
          </p>
        ) : null}
      </Card>

      <Card as="section" aria-labelledby="setup-prompt-heading" padding="md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="setup-prompt-heading" className="text-[1.0625rem] font-extrabold text-ink-primary">
              {prompt === DEFAULT_PROMPT ? "Set your custom question" : "Question & icon"}
            </h2>
            <p className="text-[0.8125rem] text-ink-muted">
              Shown with your icon on your link page and story card.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={() => {
              setSetupOpen((v) => !v);
              setSetupStatus("");
              setSetupError("");
            }}
          >
            {setupOpen ? "Hide" : "Edit"}
          </Button>
        </div>

        {setupStatus ? (
          <p role="status" className="animate-pop-badge mt-2 text-[0.8125rem] font-bold text-success">
            {setupStatus}
          </p>
        ) : null}

        {setupOpen ? (
          <form onSubmit={handleSaveCustomPrompt} className="mt-4 flex flex-col gap-4" noValidate>
            <FieldTextarea
              id="mylink-prompt"
              label="Your custom question"
              rows={2}
              maxLength={140}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (setupError) setSetupError("");
              }}
              currentLength={prompt.length}
              placeholder="Ask friends anything..."
              error={setupError}
            />

            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => {
                setPrompt((curr) => pickRandomPrompt(curr));
                setSwapTick((t) => t + 1);
                setSetupError("");
              }}
              disabled={savingPrompt}
            >
              <svg
                key={`mylink-spin-${swapTick}`}
                width="15"
                height="15"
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
              onSelectIcon={setPromptIcon}
              imageUrl={promptImageUrl}
              onChangeImageUrl={setPromptImageUrl}
              userId={userId}
              disabled={savingPrompt}
              compact={true}
            />

            <Button type="submit" variant="primary" size="md" fullWidth disabled={savingPrompt}>
              {savingPrompt ? "Saving..." : "Save question & icon"}
            </Button>
          </form>
        ) : null}
      </Card>

      <Card as="section" aria-labelledby="share-steps-heading" padding="md">
        <h2 id="share-steps-heading" className="text-[1.0625rem] font-extrabold text-ink-primary">
          How to share on Instagram
        </h2>
        <ol className="mt-3 flex flex-col gap-2.5 text-[0.9375rem] text-ink-secondary">
          <li className="flex items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-brand text-[0.75rem] font-extrabold text-white"
              aria-hidden="true"
            >
              1
            </span>
            <span>
              Tap <strong className="text-ink-primary">Copy my link</strong> and export your story card.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-coral-brand text-[0.75rem] font-extrabold text-ink-primary"
              aria-hidden="true"
            >
              2
            </span>
            <span>Open Instagram, create a Story, and select the exported card image.</span>
          </li>
          <li className="flex items-start gap-3">
            <span
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-brand text-[0.75rem] font-extrabold text-ink-primary"
              aria-hidden="true"
            >
              3
            </span>
            <span>
              Tap Stickers → <strong className="text-ink-primary">Link</strong>, paste your link, and drop it in the box.
            </span>
          </li>
        </ol>
      </Card>

      <Card as="section" padding="md" className="text-center">
        <div className="flex flex-col gap-2">
          <Link
            href={`/${username}`}
            className={buttonClasses({
              variant: "secondary",
              size: "md",
              fullWidth: true,
            })}
          >
            Preview /{username}
          </Link>
          <Link
            href="/inbox"
            className={buttonClasses({
              variant: "primary",
              size: "md",
              fullWidth: true,
            })}
          >
            Open my inbox
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </Card>

      <StoryCardModal
        open={storyOpen}
        kind="share"
        username={username}
        text={prompt}
        promptIcon={promptIcon}
        promptImageUrl={promptImageUrl}
        onClose={() => setStoryOpen(false)}
        onExported={() => setStatusNote("Story card ready for Instagram!")}
      />
    </div>
  );
}
