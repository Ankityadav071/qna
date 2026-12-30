"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { isLikelyInAppBrowser } from "@/lib/story-share";

interface StoryShareActionsProps {
  busy: boolean;
  canTryShare: boolean;
  isTransparent: boolean;
  downloadLabel?: string;
  copyLinkLabel?: string;
  onDownload: () => void;
  onCopyImage: () => void;
  onShare: () => void;
  onCopyLink?: () => void;
  /** Latest rendered PNG blob so users can long-press a real <img> to save/share directly. */
  renderedBlob?: Blob | null;
  showInstagramHelper?: boolean;
  feedback?: string;
}

export function StoryShareActions({
  busy,
  canTryShare,
  isTransparent,
  downloadLabel = "Save for Instagram Story",
  copyLinkLabel = "Copy link",
  onDownload,
  onCopyImage,
  onShare,
  onCopyLink,
  renderedBlob,
  showInstagramHelper = false,
  feedback = "",
}: StoryShareActionsProps) {
  const [imgUrl, setImgUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!showInstagramHelper || !renderedBlob) {
      const clearId = window.setTimeout(() => setImgUrl(null), 0);
      return () => window.clearTimeout(clearId);
    }
    const url = URL.createObjectURL(renderedBlob);
    const id = window.setTimeout(() => setImgUrl(url), 0);
    return () => {
      window.clearTimeout(id);
      URL.revokeObjectURL(url);
    };
  }, [showInstagramHelper, renderedBlob]);

  return (
    <div className="mt-3 flex flex-col gap-2">
      <Button
        type="button"
        variant="primary"
        size="md"
        fullWidth
        onClick={onDownload}
        disabled={busy}
      >
        {busy ? "Saving…" : downloadLabel}
      </Button>

      <div className={canTryShare ? "grid grid-cols-2 gap-1.5" : "flex flex-col gap-2"}>
        <Button
          type="button"
          variant="secondary"
          size="md"
          fullWidth
          onClick={onCopyImage}
          disabled={busy}
        >
          Copy image
        </Button>
        {canTryShare ? (
          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            onClick={onShare}
            disabled={busy}
          >
            Share sheet
          </Button>
        ) : null}
      </div>

      {onCopyLink ? (
        <Button
          type="button"
          variant="secondary"
          size="md"
          fullWidth
          onClick={onCopyLink}
        >
          {copyLinkLabel}
        </Button>
      ) : null}

      {showInstagramHelper ? (
        <div className="animate-pop-badge rounded-2xl border border-violet-brand/35 bg-surface-soft p-2.5 text-left">
          <div className="flex items-center gap-2.5">
            {imgUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imgUrl}
                alt="Saved story card — long press to share or save"
                className="h-16 w-9 shrink-0 rounded-md border border-surface-border object-cover shadow-xs"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-[0.75rem] font-extrabold text-violet-deep">
                Ready for Instagram Story!
              </p>
              <p className="text-[0.6875rem] leading-[1.3] font-semibold text-ink-secondary">
                {isTransparent
                  ? "Open Story → tap Sticker → pick this transparent PNG."
                  : "Open Story → pick newest photo (or Paste if copied). Long-press thumbnail to share."}
              </p>
            </div>
          </div>
          <a
            href="instagram://story-camera"
            className="press-tactile mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-ink-primary px-3 text-[0.8125rem] font-extrabold text-white"
          >
            Open Instagram Story →
          </a>
        </div>
      ) : isTransparent ? (
        <p className="text-[0.75rem] font-semibold text-ink-secondary">
          Tip: Tap <span className="font-extrabold">Save</span> → Instagram Story → Sticker tool to place this clear PNG over any photo.
        </p>
      ) : isLikelyInAppBrowser() ? (
        <p className="text-[0.75rem] font-semibold text-ink-secondary">
          Tip: Inside an app browser, tap <span className="font-extrabold">Save</span> or open in Chrome/Safari.
        </p>
      ) : null}

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className="animate-pop-badge text-[0.8125rem] font-bold text-success"
        >
          {feedback}
        </p>
      ) : null}
    </div>
  );
}
