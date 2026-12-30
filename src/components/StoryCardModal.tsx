"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { PromptBadge } from "@/components/PromptBadge";
import { BRAND_NAME } from "@/lib/brand";
import {
  getStoryTheme,
  renderStoryCardBlob,
  STORY_THEMES,
  type StoryThemeId,
} from "@/lib/story-card";

interface StoryCardModalProps {
  open: boolean;
  kind: "share" | "reply";
  username: string;
  text: string;
  promptIcon?: string | null;
  promptImageUrl?: string | null;
  onClose: () => void;
  onExported?: () => void;
}

export function StoryCardModal({
  open,
  kind,
  username,
  text,
  promptIcon,
  promptImageUrl,
  onClose,
  onExported,
}: StoryCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [theme, setTheme] = useState<StoryThemeId>("sunset");
  const [includeReplyBox, setIncludeReplyBox] = useState(kind === "reply");
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const activeTheme = getStoryTheme(theme);
  const activeReply = kind === "reply" && includeReplyBox ? replyText.trim() : "";

  const filename =
    kind === "share"
      ? `story-card-${username}.png`
      : `reply-story-${username}.png`;

  async function handleDownload() {
    setBusy(true);
    setFeedback("");
    try {
      const blob = await renderStoryCardBlob({
        kind,
        username,
        text,
        replyText: activeReply,
        theme,
        promptImageUrl,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback("PNG downloaded!");
      onExported?.();
    } catch {
      setFeedback("Could not export image in this browser.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    setFeedback("");
    try {
      const blob = await renderStoryCardBlob({
        kind,
        username,
        text,
        replyText: activeReply,
        theme,
        promptImageUrl,
      });
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: kind === "share" ? "My story card" : "Story reply",
        });
        setFeedback("Shared!");
        onExported?.();
      } else {
        await handleDownload();
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setFeedback("Sharing unavailable here—tap Download PNG instead.");
      }
    } finally {
      setBusy(false);
    }
  }

  const canTryShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="story-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        setFeedback("");
        onClose();
      }}
    >
      {open ? (
        <Card padding="md" className="max-h-[90dvh] overflow-y-auto text-center">
          <div className="flex items-center justify-between gap-2">
            <h1
              id="story-modal-title"
              className="text-[1.125rem] font-extrabold text-ink-primary"
            >
              {kind === "share" ? "Your story card" : "Reply story card"}
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story card preview"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary hover:bg-[#eee8f9] cursor-pointer"
            >
              ×
            </button>
          </div>

          {/* Instant zero-lag HTML/CSS preview; 1080x1920 PNG is rendered only on export */}
          <div
            className="mx-auto mt-3 flex aspect-[9/16] w-[198px] flex-col items-center justify-between rounded-[20px] px-3 py-4 shadow-[var(--shadow-note)] border border-surface-border"
            style={{ background: activeTheme.previewCss }}
            aria-label="Live preview of 1080 by 1920 story card"
          >
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.625rem] font-extrabold text-ink-primary shadow-sm">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: activeTheme.badgeColor }}
                aria-hidden="true"
              />
              <span>{BRAND_NAME}</span>
            </div>

            <div className="flex w-full flex-col items-center gap-1.5">
              <div className="flex w-full flex-col items-center gap-1.5 rounded-2xl bg-white px-3 py-3 text-center shadow-sm">
                {kind === "share" ? (
                  <PromptBadge
                    icon={promptIcon}
                    imageUrl={promptImageUrl}
                    size="sm"
                  />
                ) : null}
                <p
                  className="text-[0.5625rem] font-extrabold"
                  style={{ color: activeTheme.badgeColor }}
                >
                  {kind === "share" ? `@${username}` : `anon for @${username}`}
                </p>
                <p className="line-clamp-4 text-[0.6875rem] leading-[1.3] font-extrabold text-ink-primary">
                  {text}
                </p>
              </div>

              {kind === "reply" && includeReplyBox && activeReply ? (
                <>
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: activeTheme.replyBg }}
                    aria-hidden="true"
                  />
                  <div
                    className="w-full rounded-2xl px-3 py-2.5 text-center shadow-sm"
                    style={{
                      backgroundColor: activeTheme.replyBg,
                      color: activeTheme.replyInk,
                    }}
                  >
                    <p
                      className="text-[0.5rem] font-extrabold"
                      style={{
                        color:
                          activeTheme.id === "midnight"
                            ? activeTheme.badgeColor
                            : "#FFB443",
                      }}
                    >
                      @{username} replies
                    </p>
                    <p className="mt-0.5 line-clamp-4 text-[0.625rem] leading-[1.3] font-bold">
                      {activeReply}
                    </p>
                  </div>
                </>
              ) : null}
            </div>

            <div className="w-full space-y-1.5 text-center">
              {kind === "share" ? (
                <div
                  className="mx-auto w-[86%] rounded-full border border-dashed px-2 py-1 text-[0.5rem] font-extrabold"
                  style={{
                    backgroundColor: activeTheme.guideBg,
                    borderColor: activeTheme.guideBorder,
                    color: activeTheme.id === "midnight" ? "#FFFFFF" : "#181126",
                  }}
                >
                  Link sticker here
                </div>
              ) : !activeReply ? (
                <p
                  className="text-[0.5rem] font-extrabold"
                  style={{ color: activeTheme.footerInk }}
                >
                  Reply right below
                </p>
              ) : null}
              <p
                className="text-[0.5rem] font-bold"
                style={{ color: activeTheme.footerInk }}
              >
                18+ · {BRAND_NAME}
              </p>
            </div>
          </div>

          {kind === "reply" ? (
            <div className="mt-3 rounded-2xl border border-surface-border bg-surface-soft p-3 text-left">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="text-[0.8125rem] font-extrabold text-ink-primary">
                  Add my reply box
                </span>
                <input
                  type="checkbox"
                  checked={includeReplyBox}
                  onChange={(e) => {
                    setIncludeReplyBox(e.target.checked);
                    setFeedback("");
                  }}
                  className="h-4.5 w-4.5 accent-violet-brand"
                />
              </label>

              {includeReplyBox ? (
                <div className="mt-2">
                  <textarea
                    rows={2}
                    maxLength={180}
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      setFeedback("");
                    }}
                    placeholder="Write your answer right onto the card..."
                    aria-label="Your reply to show on the story card"
                    className="w-full resize-none rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] leading-[1.35] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none focus:ring-2 focus:ring-violet-brand/25"
                  />
                  <p className="mt-1 text-right text-[0.6875rem] font-semibold text-ink-muted">
                    {replyText.length}/180
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div
            className="mt-3 flex flex-wrap items-center justify-center gap-1.5"
            role="radiogroup"
            aria-label="Story card theme"
          >
            {STORY_THEMES.map((item) => {
              const selected = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setTheme(item.id);
                    setFeedback("");
                  }}
                  className={`press-tactile inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ${
                    selected
                      ? "border-ink-primary bg-ink-primary text-white"
                      : "border-surface-border-strong bg-surface-soft text-ink-primary"
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white/70"
                    style={{ background: item.previewCss }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {canTryShare ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                fullWidth
                onClick={handleShare}
                disabled={busy}
              >
                {busy ? "Preparing..." : "Share to Story"}
              </Button>
            ) : null}
            <Button
              type="button"
              variant={canTryShare ? "secondary" : "primary"}
              size="md"
              fullWidth
              onClick={handleDownload}
              disabled={busy}
            >
              {busy ? "Exporting..." : "Download PNG (1080×1920)"}
            </Button>
          </div>

          {feedback ? (
            <p
              role="status"
              aria-live="polite"
              className="animate-pop-badge mt-2.5 text-[0.8125rem] font-bold text-success"
            >
              {feedback}
            </p>
          ) : null}
        </Card>
      ) : null}
    </dialog>
  );
}
