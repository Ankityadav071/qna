"use client";

import { Button } from "@/components/Button";
import { isLikelyInAppBrowser } from "@/lib/story-share";

interface StoryShareActionsProps {
  busy: boolean;
  canTryShare: boolean;
  isTransparent: boolean;
  shareLabel?: string;
  downloadLabel?: string;
  copyLinkLabel?: string;
  onShare: () => void;
  onDownload: () => void;
  onCopyLink?: () => void;
  feedback?: string;
}

export function StoryShareActions({
  busy,
  canTryShare,
  isTransparent,
  shareLabel = "Share to Story",
  downloadLabel = "Download PNG (1080×1920)",
  copyLinkLabel = "Copy link",
  onShare,
  onDownload,
  onCopyLink,
  feedback = "",
}: StoryShareActionsProps) {
  return (
    <div className="mt-3 flex flex-col gap-2">
      {canTryShare ? (
        <Button
          type="button"
          variant="primary"
          size="md"
          fullWidth
          onClick={onShare}
          disabled={busy}
        >
          {busy ? "Preparing..." : shareLabel}
        </Button>
      ) : null}

      <Button
        type="button"
        variant={canTryShare ? "secondary" : "primary"}
        size="md"
        fullWidth
        onClick={onDownload}
        disabled={busy}
      >
        {busy ? "Exporting..." : downloadLabel}
      </Button>

      {onCopyLink ? (
        <Button
          type="button"
          variant="ghost"
          size="md"
          fullWidth
          onClick={onCopyLink}
        >
          {copyLinkLabel}
        </Button>
      ) : null}

      {isTransparent ? (
        <p className="text-[0.75rem] font-semibold text-ink-secondary">
          Transparent PNG: place over any photo in Instagram Story via Sticker.
        </p>
      ) : isLikelyInAppBrowser() ? (
        <p className="text-[0.75rem] font-semibold text-ink-secondary">
          Inside an in-app browser, open in Chrome/Safari if direct share doesn’t attach the card.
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
