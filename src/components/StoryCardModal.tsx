"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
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
  /** Main text: prompt for share, anonymous message for reply */
  text: string;
  /** Original question shown at top of the two-tone card when replying */
  questionText?: string;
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
  questionText,
  promptImageUrl,
  onClose,
  onExported,
}: StoryCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{ active: boolean; offsetX: number; offsetY: number }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });

  const [theme, setTheme] = useState<StoryThemeId>("sunset");
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [bgDim, setBgDim] = useState(0.18);
  const [transparentBg, setTransparentBg] = useState(false);

  const [posX, setPosX] = useState(0.5);
  const [posY, setPosY] = useState(0.36);
  const [cardScale, setCardScale] = useState(0.96);

  const [includeReplyBox, setIncludeReplyBox] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [questionOverride, setQuestionOverride] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  const editableQuestion = questionOverride ?? (questionText || text);
  const setEditableQuestion = (val: string) => setQuestionOverride(val);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Clean up object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (customBgUrl && customBgUrl.startsWith("blob:")) {
        URL.revokeObjectURL(customBgUrl);
      }
    };
  }, [customBgUrl]);

  const activeTheme = getStoryTheme(theme);
  const activeReply = kind === "reply" && includeReplyBox ? replyText.trim() : "";
  const shownQuestion =
    kind === "reply"
      ? editableQuestion.trim() || "Ask me anything!"
      : text.trim();
  const shownBottom =
    kind === "reply" ? text.trim() : "Tap the link to send an anon note ✨";

  const filename =
    transparentBg
      ? `qna-sticker-${username}.png`
      : kind === "share"
      ? `qna-story-${username}.png`
      : `qna-reply-${username}.png`;

  function handleBgFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customBgUrl && customBgUrl.startsWith("blob:")) {
      URL.revokeObjectURL(customBgUrl);
    }
    const url = URL.createObjectURL(file);
    setCustomBgUrl(url);
    setTransparentBg(false);
    setFeedback("");
    if (bgFileRef.current) bgFileRef.current.value = "";
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const box = previewRef.current?.getBoundingClientRect();
    if (!box) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const px = (e.clientX - box.left) / box.width;
    const py = (e.clientY - box.top) / box.height;
    dragStateRef.current = {
      active: true,
      offsetX: posX - px,
      offsetY: posY - py,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStateRef.current.active) return;
    const box = previewRef.current?.getBoundingClientRect();
    if (!box) return;
    const nextX = (e.clientX - box.left) / box.width + dragStateRef.current.offsetX;
    const nextY = (e.clientY - box.top) / box.height + dragStateRef.current.offsetY;
    setPosX(Math.max(0.18, Math.min(0.82, nextX)));
    setPosY(Math.max(0.18, Math.min(0.82, nextY)));
  }

  function handlePointerUp() {
    dragStateRef.current.active = false;
  }

  async function buildBlob() {
    return renderStoryCardBlob({
      kind,
      username,
      text,
      questionText: shownQuestion,
      replyText: activeReply,
      theme,
      promptImageUrl,
      backgroundImageUrl: customBgUrl,
      backgroundDim: bgDim,
      transparentBg,
      posX,
      posY,
      cardScale,
    });
  }

  async function handleDownload() {
    setBusy(true);
    setFeedback("");
    try {
      const blob = await buildBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback(transparentBg ? "Transparent sticker PNG saved!" : "Story PNG downloaded!");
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
      const blob = await buildBlob();
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: kind === "share" ? "My Q&A story card" : "Q&A reply story",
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
        setQuestionOverride(null);
        setFeedback("");
        onClose();
      }}
    >
      {open ? (
        <Card padding="md" className="max-h-[92dvh] overflow-y-auto text-center">
          <div className="flex items-center justify-between gap-2">
            <div className="text-left">
              <h1
                id="story-modal-title"
                className="text-[1.0625rem] font-extrabold text-ink-primary"
              >
                {kind === "share" ? "Q&A Sticker Story" : "Reply Story Card"}
              </h1>
              <p className="text-[0.6875rem] font-semibold text-ink-muted">
                Drag card to move anywhere
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story card preview"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary hover:bg-[#eee8f9] cursor-pointer"
            >
              ×
            </button>
          </div>

          {/* Interactive draggable 9:16 Story Preview */}
          <div
            ref={previewRef}
            className="relative mx-auto mt-2.5 aspect-[9/16] w-[208px] overflow-hidden rounded-[20px] border border-surface-border shadow-[var(--shadow-note)] select-none"
            style={
              transparentBg
                ? {
                    backgroundImage:
                      "repeating-conic-gradient(#e5e7eb 0% 25%, #ffffff 0% 50%)",
                    backgroundSize: "14px 14px",
                  }
                : customBgUrl
                ? { backgroundColor: "#111" }
                : { background: activeTheme.previewCss }
            }
            aria-label="Interactive story card preview — drag the Q&A card to reposition it"
          >
            {!transparentBg && customBgUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={customBgUrl}
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundColor: `rgba(12,10,22,${bgDim})` }}
                />
              </>
            ) : null}

            {/* Draggable two-tone Q&A Sticker */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                left: `${posX * 100}%`,
                top: `${posY * 100}%`,
                transform: `translate(-50%, -50%) scale(${cardScale})`,
                touchAction: "none",
              }}
              className="absolute w-[148px] cursor-grab active:cursor-grabbing"
            >
              <div className="overflow-hidden rounded-[11px] shadow-lg">
                {/* Top Question Box */}
                <div
                  className="relative px-2.5 py-2.5 text-center"
                  style={{
                    backgroundColor: activeTheme.stickerTopBg,
                    color: activeTheme.stickerTopInk,
                  }}
                >
                  <span
                    className="absolute top-1 left-1.5 h-1.5 w-1.5 rounded-[2px] bg-violet-brand/35"
                    aria-hidden="true"
                  />
                  <span
                    className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-[2px] bg-coral-brand/45"
                    aria-hidden="true"
                  />
                  <p className="line-clamp-3 text-[0.5625rem] leading-[1.22] font-extrabold">
                    {shownQuestion}
                  </p>
                </div>
                {/* Bottom Reply / Prompt Box */}
                <div
                  className="px-2.5 py-2.5 text-center"
                  style={{
                    backgroundColor: activeTheme.stickerBottomBg,
                    color: activeTheme.stickerBottomInk,
                  }}
                >
                  <p className="line-clamp-4 text-[0.5rem] leading-[1.25] font-bold">
                    {shownBottom}
                  </p>
                </div>
              </div>

              {activeReply ? (
                <div className="mt-1 rounded-[9px] bg-white px-2 py-1.5 text-center shadow">
                  <p
                    className="text-[0.375rem] font-extrabold"
                    style={{ color: activeTheme.badgeColor }}
                  >
                    @{username}
                  </p>
                  <p className="line-clamp-3 text-[0.4375rem] leading-[1.2] font-bold text-ink-primary">
                    {activeReply}
                  </p>
                </div>
              ) : null}
            </div>

            {!transparentBg ? (
              <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[0.4375rem] font-bold text-white/85 drop-shadow">
                @{username} · QNA
              </p>
            ) : null}
          </div>

          {/* Position & Scale controls */}
          <div className="mt-2.5 rounded-2xl border border-surface-border bg-surface-soft p-2.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[0.75rem] font-extrabold text-ink-primary">
                Card position
              </span>
              <div className="flex gap-1">
                {[
                  { label: "Top", x: 0.5, y: 0.27 },
                  { label: "Left", x: 0.36, y: 0.28 },
                  { label: "Mid", x: 0.5, y: 0.5 },
                  { label: "Low", x: 0.5, y: 0.72 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setPosX(preset.x);
                      setPosY(preset.y);
                    }}
                    className="min-h-7 rounded-full bg-white px-2 text-[0.6875rem] font-bold text-ink-secondary hover:text-ink-primary cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="mt-2 flex items-center gap-2 text-[0.75rem] font-bold text-ink-secondary">
              <span>Size</span>
              <input
                type="range"
                min={0.75}
                max={1.2}
                step={0.05}
                value={cardScale}
                onChange={(e) => setCardScale(Number(e.target.value))}
                className="flex-1 accent-violet-brand"
              />
              <span className="w-9 text-right text-ink-primary">
                {Math.round(cardScale * 100)}%
              </span>
            </label>
          </div>

          {/* Custom background photo or transparent sticker */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-surface-border bg-surface-soft p-2.5">
            <input
              ref={bgFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleBgFileChange}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => bgFileRef.current?.click()}
              className="press-tactile inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3 text-[0.75rem] font-extrabold text-violet-deep shadow-xs cursor-pointer"
            >
              {customBgUrl ? "Change photo" : "+ Add photo bg"}
            </button>
            {customBgUrl ? (
              <button
                type="button"
                onClick={() => {
                  if (customBgUrl.startsWith("blob:")) URL.revokeObjectURL(customBgUrl);
                  setCustomBgUrl(null);
                }}
                className="min-h-9 px-2 text-[0.75rem] font-bold text-danger cursor-pointer"
              >
                Remove
              </button>
            ) : null}
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[0.75rem] font-bold text-ink-primary">
              <input
                type="checkbox"
                checked={transparentBg}
                onChange={(e) => setTransparentBg(e.target.checked)}
                className="h-4 w-4 accent-violet-brand"
              />
              <span>Transparent sticker</span>
            </label>
            {customBgUrl && !transparentBg ? (
              <label className="mt-1 flex w-full items-center gap-2 text-[0.6875rem] font-bold text-ink-secondary">
                <span>Dim</span>
                <input
                  type="range"
                  min={0}
                  max={0.55}
                  step={0.05}
                  value={bgDim}
                  onChange={(e) => setBgDim(Number(e.target.value))}
                  className="flex-1 accent-violet-brand"
                />
              </label>
            ) : null}
          </div>

          {/* Question & Reply editor during reply mode */}
          {kind === "reply" ? (
            <div className="mt-2 rounded-2xl border border-surface-border bg-surface-soft p-2.5 text-left space-y-2">
              <div>
                <label className="text-[0.75rem] font-extrabold text-ink-primary">
                  Question shown on card
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={editableQuestion}
                  onChange={(e) => setEditableQuestion(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-bold text-ink-primary focus:border-violet-brand focus:outline-none"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="text-[0.75rem] font-extrabold text-ink-primary">
                  Add my reply box below
                </span>
                <input
                  type="checkbox"
                  checked={includeReplyBox}
                  onChange={(e) => setIncludeReplyBox(e.target.checked)}
                  className="h-4 w-4 accent-violet-brand"
                />
              </label>
              {includeReplyBox ? (
                <textarea
                  rows={2}
                  maxLength={180}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your reply..."
                  className="w-full resize-none rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-semibold text-ink-primary focus:border-violet-brand focus:outline-none"
                />
              ) : null}
            </div>
          ) : null}

          {/* Theme pills */}
          <div
            className="mt-2.5 flex flex-wrap items-center justify-center gap-1"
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
                  onClick={() => setTheme(item.id)}
                  className={`press-tactile inline-flex min-h-8 items-center gap-1 rounded-full border px-2 py-1 text-[0.6875rem] font-bold cursor-pointer ${
                    selected
                      ? "border-ink-primary bg-ink-primary text-white"
                      : "border-surface-border-strong bg-surface-soft text-ink-primary"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/70"
                    style={{ background: item.previewCss }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-2">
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
              {busy
                ? "Exporting..."
                : transparentBg
                ? "Download Transparent Sticker"
                : "Download Story PNG (1080×1920)"}
            </Button>
          </div>

          {feedback ? (
            <p
              role="status"
              aria-live="polite"
              className="animate-pop-badge mt-2 text-[0.8125rem] font-bold text-success"
            >
              {feedback}
            </p>
          ) : null}
        </Card>
      ) : null}
    </dialog>
  );
}
