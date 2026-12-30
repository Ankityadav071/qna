"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { PromptBadge } from "@/components/PromptBadge";
import { ThemePickerRow } from "@/components/ThemePickerRow";
import { BRAND_NAME } from "@/lib/brand";
import {
  getStoryTheme,
  renderStoryCardBlob,
  type StoryThemeId,
} from "@/lib/story-card";
import {
  blobToShareFile,
  isLikelyInAppBrowser,
  shareStoryFileSync,
  triggerBlobDownload,
} from "@/lib/story-share";

interface StoryCardModalProps {
  open: boolean;
  kind: "share" | "reply";
  username: string;
  /** Main text: prompt for share, anonymous message for reply */
  text: string;
  /** Optional original question shown cleanly inside the card when replying */
  questionText?: string;
  promptIcon?: string | null;
  promptImageUrl?: string | null;
  /** Optional direct URL to copy right from inside the Story modal */
  shareUrl?: string | null;
  /** Optional custom heading (e.g. 'Question is Live!') */
  heading?: string | null;
  onClose: () => void;
  onExported?: () => void;
}

export function StoryCardModal({
  open,
  kind,
  username,
  text,
  questionText,
  promptIcon,
  promptImageUrl,
  shareUrl,
  heading,
  onClose,
  onExported,
}: StoryCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    offsetX: number;
    offsetY: number;
  }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });

  const [theme, setTheme] = useState<StoryThemeId>("sunset");
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [bgDim, setBgDim] = useState(0.22);

  // Draggable position inside the 9:16 story canvas
  const [posX, setPosX] = useState(0.5);
  const [posY, setPosY] = useState(0.47);
  const [cardScale, setCardScale] = useState(1);

  const [includeReplyBox, setIncludeReplyBox] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [questionOverride, setQuestionOverride] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const preparedRef = useRef<{ key: string; file: File; rawBlob: Blob } | null>(null);

  const editableQuestion = questionOverride ?? (questionText || "");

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
  const isDarkTheme = activeTheme.isDark;
  const keepPngForShare = Boolean(activeTheme.isTransparent);
  const activeReply = kind === "reply" && includeReplyBox ? replyText.trim() : "";
  const shownQuestion = kind === "reply" ? editableQuestion.trim() : "";

  const filename =
    kind === "share"
      ? `qna-story-${username}.png`
      : `qna-reply-${username}.png`;

  const renderKey = [
    kind,
    username,
    text,
    shownQuestion,
    activeReply,
    theme,
    promptImageUrl || "",
    customBgUrl || "",
    bgDim.toFixed(2),
    posX.toFixed(2),
    posY.toFixed(2),
    cardScale.toFixed(2),
  ].join("|");

  // Pre-render the share File so tapping "Share to Story" calls navigator.share()
  // synchronously inside the user gesture (critical for Android Instagram & iOS Safari).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const rawBlob = await renderStoryCardBlob({
          kind,
          username,
          text,
          questionText: shownQuestion || undefined,
          replyText: activeReply,
          theme,
          promptImageUrl,
          backgroundImageUrl: customBgUrl,
          backgroundDim: bgDim,
          posX,
          posY,
          cardScale,
        });
        if (cancelled) return;
        const file = await blobToShareFile(rawBlob, filename, keepPngForShare);
        if (!cancelled) {
          preparedRef.current = { key: renderKey, file, rawBlob };
        }
      } catch {
        // Fallback renders on demand if pre-render fails
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    open,
    renderKey,
    kind,
    username,
    text,
    shownQuestion,
    activeReply,
    theme,
    promptImageUrl,
    customBgUrl,
    bgDim,
    posX,
    posY,
    cardScale,
    filename,
    keepPngForShare,
  ]);

  function handleBgFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customBgUrl && customBgUrl.startsWith("blob:")) {
      URL.revokeObjectURL(customBgUrl);
    }
    const url = URL.createObjectURL(file);
    setCustomBgUrl(url);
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
    const nextX =
      (e.clientX - box.left) / box.width + dragStateRef.current.offsetX;
    const nextY =
      (e.clientY - box.top) / box.height + dragStateRef.current.offsetY;
    setPosX(Math.max(0.24, Math.min(0.76, nextX)));
    setPosY(Math.max(0.24, Math.min(0.74, nextY)));
  }

  function handlePointerUp() {
    dragStateRef.current.active = false;
  }

  async function buildBlob() {
    return renderStoryCardBlob({
      kind,
      username,
      text,
      questionText: shownQuestion || undefined,
      replyText: activeReply,
      theme,
      promptImageUrl,
      backgroundImageUrl: customBgUrl,
      backgroundDim: bgDim,
      posX,
      posY,
      cardScale,
    });
  }

  async function handleDownload() {
    setBusy(true);
    setFeedback("");
    try {
      const cached = preparedRef.current;
      const rawBlob = cached?.key === renderKey ? cached.rawBlob : await buildBlob();
      triggerBlobDownload(rawBlob, filename);
      setFeedback(
        activeTheme.isTransparent
          ? "Transparent PNG saved! Add it over your photo in Instagram Story via Sticker."
          : "Story PNG downloaded!"
      );
      onExported?.();
    } catch {
      setFeedback("Could not export image in this browser.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setFeedback("");
    const cached = preparedRef.current;
    if (cached && cached.key === renderKey) {
      // Fire synchronously inside the tap gesture — zero awaits before navigator.share().
      const outcome = await shareStoryFileSync(cached.file, cached.rawBlob);
      if (outcome.status === "shared") {
        setFeedback("Shared!");
        onExported?.();
      } else if (outcome.status === "downloaded") {
        setFeedback("Direct share isn’t supported here—card downloaded instead!");
        onExported?.();
      } else if (outcome.status === "retry_ready") {
        setFeedback("Card ready! Tap Share to Story again.");
      }
      return;
    }

    setBusy(true);
    try {
      const rawBlob = await buildBlob();
      const file = await blobToShareFile(rawBlob, filename, keepPngForShare);
      preparedRef.current = { key: renderKey, file, rawBlob };
      const outcome = await shareStoryFileSync(file, rawBlob);
      if (outcome.status === "shared") {
        setFeedback("Shared!");
        onExported?.();
      } else if (outcome.status === "downloaded") {
        setFeedback("Direct share isn’t supported here—card downloaded instead!");
        onExported?.();
      } else if (outcome.status === "retry_ready") {
        setFeedback("Card ready! Tap Share to Story again.");
      }
    } catch {
      setFeedback("Sharing unavailable here—tap Download PNG instead.");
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
        <div className="brand-card flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden text-center">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-surface-border/60 bg-white px-4 pt-3 pb-2">
            <div className="min-w-0 text-left">
              <h1
                id="story-modal-title"
                className="truncate text-[1.0625rem] font-extrabold text-ink-primary"
              >
                {heading || (kind === "share" ? "Story Card" : "Reply Story Card")}
              </h1>
              <p className="text-[0.6875rem] font-semibold text-ink-muted">
                Drag the white card to move it anywhere
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story card preview"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary hover:bg-[#eee8f9] cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-2.5 pb-4">
          {/* Classic vibrant 9:16 Story Preview with draggable QNA card */}
          <div
            ref={previewRef}
            className="relative mx-auto aspect-[9/16] w-[min(206px,28dvh)] min-w-[168px] overflow-hidden rounded-[20px] border border-surface-border shadow-[var(--shadow-note)] select-none"
            style={
              customBgUrl
                ? { backgroundColor: "#111" }
                : { background: activeTheme.previewCss }
            }
            aria-label="Live preview of 1080 by 1920 story card — drag the card to reposition it"
          >
            {customBgUrl ? (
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

            {/* Classic top brand pill */}
            <div className="pointer-events-none absolute inset-x-0 top-3.5 flex justify-center">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.625rem] font-extrabold text-ink-primary shadow-sm">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeTheme.badgeColor }}
                  aria-hidden="true"
                />
                <span>{BRAND_NAME}</span>
              </div>
            </div>

            {/* Draggable classic white QNA card (+ optional dark reply bubble) */}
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
              className="absolute flex w-[172px] cursor-grab flex-col items-center gap-1.5 active:cursor-grabbing"
            >
              <div className="flex w-full flex-col items-center gap-1 rounded-2xl bg-white px-3 py-3 text-center shadow-md">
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
                {kind === "reply" && shownQuestion ? (
                  <p className="line-clamp-2 w-full border-b border-surface-border pb-1 text-[0.5rem] leading-[1.2] font-bold text-ink-secondary">
                    {shownQuestion}
                  </p>
                ) : null}
                <p className="line-clamp-4 text-[0.6875rem] leading-[1.28] font-extrabold text-ink-primary">
                  {text}
                </p>
                {kind === "share" ? (
                  <p className="mt-0.5 w-full border-t border-surface-border pt-1 text-[0.4375rem] font-bold text-ink-muted">
                    Anonymous · No account needed
                  </p>
                ) : null}
              </div>

              {kind === "reply" && includeReplyBox && activeReply ? (
                <>
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: activeTheme.replyBg }}
                    aria-hidden="true"
                  />
                  <div
                    className="w-full rounded-2xl px-3 py-2 text-center shadow-md"
                    style={{
                      backgroundColor: activeTheme.replyBg,
                      color: activeTheme.replyInk,
                    }}
                  >
                    <p
                      className="text-[0.5rem] font-extrabold"
                      style={{ color: activeTheme.replyLabelColor }}
                    >
                      @{username} replies
                    </p>
                    <p className="mt-0.5 line-clamp-3 text-[0.5625rem] leading-[1.25] font-bold">
                      {activeReply}
                    </p>
                  </div>
                </>
              ) : null}
            </div>

            {/* Bottom link guide & footer */}
            <div className="pointer-events-none absolute inset-x-0 bottom-3 space-y-1.5 px-3 text-center">
              {kind === "share" ? (
                <div
                  className="mx-auto w-[86%] rounded-full border border-dashed px-2 py-1 text-[0.5rem] font-extrabold"
                  style={{
                    backgroundColor: activeTheme.guideBg,
                    borderColor: activeTheme.guideBorder,
                    color: customBgUrl || isDarkTheme ? "#FFFFFF" : "#181126",
                  }}
                >
                  Link sticker here
                </div>
              ) : !activeReply ? (
                <p
                  className="text-[0.5rem] font-extrabold"
                  style={{
                    color: customBgUrl
                      ? "rgba(255,255,255,0.9)"
                      : activeTheme.footerInk,
                  }}
                >
                  Reply right below
                </p>
              ) : null}
              <p
                className="text-[0.5rem] font-bold"
                style={{
                  color: customBgUrl
                    ? "rgba(255,255,255,0.88)"
                    : activeTheme.footerInk,
                }}
              >
                18+ · {BRAND_NAME}
              </p>
            </div>
          </div>

          {/* Theme rail */}
          <div className="mt-3">
            <ThemePickerRow
              compact
              value={theme}
              ariaLabel="Story card background theme"
              onChange={(next) => {
                setTheme(next);
                setFeedback("");
              }}
            />
          </div>

          {/* Reply box toggle (only in reply mode) */}
          {kind === "reply" ? (
            <div className="mt-2.5 rounded-2xl border border-surface-border bg-surface-soft p-2.5 text-left">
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
                  className="h-4 w-4 accent-violet-brand"
                />
              </label>

              {includeReplyBox ? (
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
                  className="mt-2 w-full resize-none rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] leading-[1.35] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none"
                />
              ) : null}
            </div>
          ) : null}

          {/* Progressive disclosure for optional fine controls */}
          <details className="mt-2.5 rounded-2xl border border-surface-border bg-surface-soft text-left">
            <summary className="cursor-pointer list-none px-3 py-2.5 text-[0.75rem] font-extrabold text-ink-primary flex items-center justify-between">
              <span>Move, resize &amp; photo background</span>
              <span className="text-ink-muted">▾</span>
            </summary>
            <div className="space-y-2.5 border-t border-surface-border px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.75rem] font-bold text-ink-secondary">
                  Quick snap
                </span>
                <div className="flex gap-1">
                  {[
                    { label: "Top", x: 0.5, y: 0.34 },
                    { label: "Mid", x: 0.5, y: 0.47 },
                    { label: "Low", x: 0.5, y: 0.62 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setPosX(preset.x);
                        setPosY(preset.y);
                      }}
                      className="min-h-7 rounded-full bg-white px-2.5 text-[0.6875rem] font-bold text-ink-secondary hover:text-ink-primary cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-[0.75rem] font-bold text-ink-secondary">
                <span>Size</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.15}
                  step={0.05}
                  value={cardScale}
                  onChange={(e) => setCardScale(Number(e.target.value))}
                  className="flex-1 accent-violet-brand"
                />
                <span className="w-9 text-right text-ink-primary">
                  {Math.round(cardScale * 100)}%
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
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
                  className="press-tactile inline-flex min-h-8 items-center rounded-full bg-white px-3 text-[0.75rem] font-extrabold text-violet-deep shadow-xs cursor-pointer"
                >
                  {customBgUrl ? "Change photo bg" : "+ Use photo bg"}
                </button>
                {customBgUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (customBgUrl.startsWith("blob:")) {
                        URL.revokeObjectURL(customBgUrl);
                      }
                      setCustomBgUrl(null);
                    }}
                    className="min-h-8 px-2 text-[0.75rem] font-bold text-danger cursor-pointer"
                  >
                    Use gradient
                  </button>
                ) : null}
              </div>

              {customBgUrl ? (
                <label className="flex items-center gap-2 text-[0.6875rem] font-bold text-ink-secondary">
                  <span>Darken photo</span>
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

              {kind === "reply" ? (
                <div>
                  <label className="text-[0.6875rem] font-bold text-ink-secondary">
                    Question shown on card (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={editableQuestion}
                    onChange={(e) => setQuestionOverride(e.target.value)}
                    placeholder="Leave blank to hide question"
                    className="mt-1 w-full rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-semibold text-ink-primary focus:border-violet-brand focus:outline-none"
                  />
                </div>
              ) : null}
            </div>
          </details>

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
              {busy ? "Exporting..." : "Download PNG (1080×1920)"}
            </Button>
            {shareUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="md"
                fullWidth
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareUrl);
                    setFeedback("Link copied! Paste it as your Link sticker.");
                  } catch {
                    setFeedback(`Copy link: ${shareUrl}`);
                  }
                }}
              >
                Copy link
              </Button>
            ) : null}
          </div>

          {activeTheme.isTransparent ? (
            <p className="mt-2 text-[0.75rem] font-semibold text-ink-secondary">
              Tip: Transparent PNG works best via <span className="font-extrabold">Download PNG</span> → Instagram Sticker tool.
            </p>
          ) : isLikelyInAppBrowser() ? (
            <p className="mt-2 text-[0.75rem] font-semibold text-ink-secondary">
              Tip: Inside an app browser, tap <span className="font-extrabold">Download PNG</span> or open in Chrome/Safari to share to Story.
            </p>
          ) : null}

          {feedback ? (
            <p
              role="status"
              aria-live="polite"
              className="animate-pop-badge mt-2 text-[0.8125rem] font-bold text-success"
            >
              {feedback}
            </p>
          ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
