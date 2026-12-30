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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
      <div className="text-center">
        <p className="inline-flex items-center rounded-full bg-surface-soft px-3 py-1 text-[0.75rem] font-extrabold text-violet-deep">
          Step 2 of 2 · @{username}
        </p>
        <h1 className="mt-2.5 text-section text-ink-primary">
          Set your question & icon
        </h1>
        <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
          Add your own prompt and upload a custom image or pick an icon.
        </p>
      </div>

      {/* Live preview of how friends see the header on /username */}
      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-surface-border bg-surface-soft/80 p-3.5 text-left">
        <PromptBadge
          icon={promptIcon}
          imageUrl={promptImageUrl}
          size="lg"
          alt="Preview of your question icon"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] font-extrabold text-violet-deep">
            @{username}
          </p>
          <p className="mt-0.5 text-[1rem] leading-[1.3] font-extrabold text-ink-primary">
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
          variant="secondary"
          size="md"
          fullWidth
          onClick={() => {
            setPrompt(pickRandomPrompt(prompt));
            setError("");
          }}
          disabled={saving}
        >
          Try a random question
        </Button>

        <PromptPicker
          selectedIcon={promptIcon}
          onSelectIcon={setPromptIcon}
          imageUrl={promptImageUrl}
          onChangeImageUrl={setPromptImageUrl}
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
