"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldTextarea } from "@/components/Field";
import { PromptBadge } from "@/components/PromptBadge";
import { pickRandomPrompt } from "@/lib/random-prompts";

interface SendMessageCardProps {
  username: string;
  prompt: string;
  paused: boolean;
  promptIcon?: string | null;
  promptImageUrl?: string | null;
  questionId?: string | null;
}

export function SendMessageCard({
  username,
  prompt,
  paused,
  promptIcon,
  promptImageUrl,
  questionId = null,
}: SendMessageCardProps) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [flying, setFlying] = useState(false);
  const [sent, setSent] = useState(false);
  const [spinTick, setSpinTick] = useState(0);
  const [error, setError] = useState("");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (paused) {
    return (
      <Card as="section" padding="lg" className="animate-hero-rise text-center">
        <p className="text-[0.8125rem] font-extrabold tracking-[0.02em] text-violet-deep">
          @{username}
        </p>
        <h1 className="mt-2 text-section text-ink-primary">
          This link is paused
        </h1>
        <p className="mx-auto mt-3 max-w-[26ch] text-[0.9375rem] leading-[1.5] text-ink-secondary">
          @{username} isn’t accepting anonymous messages right now. Check back later!
        </p>
        <div className="mt-6">
          <Link
            href="/signup"
            className={buttonClasses({
              variant: "primary",
              size: "lg",
              fullWidth: true,
            })}
          >
            Get your own link
          </Link>
        </div>
      </Card>
    );
  }

  if (sent) {
    return (
      <Card as="section" padding="lg" className="animate-inbox-pop text-center">
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-bg text-success"
          aria-hidden="true"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 12.5L9.5 17L19 7.5"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h1 className="mt-4 text-section text-ink-primary">Message sent!</h1>
        <p className="mx-auto mt-2 max-w-[26ch] text-[0.9375rem] leading-[1.5] text-ink-secondary">
          Your anonymous note went straight to @{username}’s private inbox.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/signup"
            id="get-own-link-cta"
            className={buttonClasses({
              variant: "primary",
              size: "lg",
              fullWidth: true,
            })}
          >
            Get your own link
          </Link>
          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => {
              setSent(false);
              setFlying(false);
              setText("");
              setError("");
            }}
          >
            Send another message
          </Button>
        </div>
      </Card>
    );
  }

  function handleRandomPrompt() {
    setError("");
    setText(pickRandomPrompt(text));
    setSpinTick((t) => t + 1);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const trimmed = text.trim();
    if (!trimmed) {
      setError("Write a short message before sending.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, text: trimmed, questionId }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.error || "Could not send your message. Please try again.");
        setSubmitting(false);
        return;
      }

      setFlying(true);
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      timerRef.current = window.setTimeout(() => {
        setSent(true);
        setFlying(false);
        setSubmitting(false);
        timerRef.current = null;
      }, reduced ? 180 : 520);
    } catch {
      setError("Network issue. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="-mx-4 -my-8 overflow-x-clip px-4 py-8">
      <Card
        as="section"
        padding="lg"
        className={flying ? "animate-card-fly" : "animate-hero-rise"}
      >
        <div className="flex items-start gap-3.5 text-left">
          <PromptBadge
            icon={promptIcon}
            imageUrl={promptImageUrl}
            size="lg"
            alt={`@${username}'s question icon`}
          />
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-2.5 py-0.5 text-[0.75rem] font-extrabold text-violet-deep">
              <span className="h-2 w-2 rounded-full bg-amber-brand" aria-hidden="true" />
              @{username}
            </p>
            <h1 className="mt-1.5 text-[1.25rem] leading-[1.25] font-extrabold text-ink-primary">
              {prompt}
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5" noValidate>
          <FieldTextarea
            id="anon-message"
            label="Your anonymous message"
            rows={4}
            maxLength={300}
            autoComplete="off"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError("");
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !submitting) {
                e.currentTarget.form?.requestSubmit();
              }
            }}
            currentLength={text.length}
            placeholder="Say something honest, kind, or funny..."
            error={error}
            disabled={submitting}
          />

          <Button
            type="button"
            id="random-prompt-btn"
            variant="secondary"
            size="md"
            fullWidth
            onClick={handleRandomPrompt}
            disabled={submitting}
          >
            <svg
              key={`spin-${spinTick}`}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className={spinTick > 0 ? "animate-spin-once" : ""}
            >
              <path
                d="M12 3L14.2 8.8L20 11L14.2 13.2L12 19L9.8 13.2L4 11L9.8 8.8L12 3Z"
                fill="currentColor"
              />
            </svg>
            <span>Random question</span>
          </Button>

          <Button
            type="submit"
            id="send-message-btn"
            variant="primary"
            size="lg"
            fullWidth
            disabled={submitting}
          >
            {submitting ? "Sending..." : "Send message"}
          </Button>
        </form>

        <p className="mt-4 text-center text-[0.75rem] font-semibold text-ink-muted">
          No account needed · Links and abuse are filtered
        </p>
      </Card>
    </div>
  );
}
