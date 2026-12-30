"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { BRAND_NAME } from "@/lib/brand";
import { getPosterDisplayUrl } from "@/lib/movie-games";
import { ThemePickerRow } from "@/components/ThemePickerRow";
import {
  getStoryTheme,
  type StoryThemeId,
} from "@/lib/story-card";
import { isRankingList, type TierRow } from "@/lib/tier-list";
import { renderTierListBlob } from "@/lib/tier-story-card";
import {
  blobToShareFile,
  isLikelyInAppBrowser,
  shareStoryFileSync,
  triggerBlobDownload,
} from "@/lib/story-share";

interface TierStoryCardModalProps {
  open: boolean;
  username: string;
  title: string;
  subtitle?: string | null;
  tiers: TierRow[];
  initialTheme?: StoryThemeId;
  shareUrl?: string | null;
  onThemeChange?: (theme: StoryThemeId) => void;
  onClose: () => void;
}

export function TierStoryCardModal({
  open,
  username,
  title,
  subtitle,
  tiers,
  initialTheme = "newyear",
  shareUrl,
  onThemeChange,
  onClose,
}: TierStoryCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [theme, setTheme] = useState<StoryThemeId>(initialTheme);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const preparedRef = useRef<{ key: string; file: File; rawBlob: Blob } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setTheme(initialTheme);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialTheme]);

  const rankingMode = isRankingList(tiers);
  const activeTheme = getStoryTheme(theme);
  const isDark = activeTheme.isDark;
  const keepPngForShare = Boolean(activeTheme.isTransparent);
  const filename = rankingMode
    ? `ranking-${username}.png`
    : `tier-list-${username}.png`;
  const renderKey = `${username}|${title}|${subtitle || ""}|${theme}|${tiers
    .map((r) => `${r.id}:${r.label}:${(r.items || []).map((i) => i.id).join(",")}`)
    .join(";")}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const rawBlob = await renderTierListBlob({
          username,
          title,
          subtitle,
          tiers,
          theme,
        });
        if (cancelled) return;
        const file = await blobToShareFile(rawBlob, filename, keepPngForShare);
        if (!cancelled) {
          preparedRef.current = { key: renderKey, file, rawBlob };
        }
      } catch {
        // Fallback renders on demand
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, renderKey, username, title, subtitle, tiers, theme, filename, keepPngForShare]);

  function pickTheme(id: StoryThemeId) {
    setTheme(id);
    onThemeChange?.(id);
  }

  async function handleDownload() {
    setBusy(true);
    setFeedback("");
    try {
      const cached = preparedRef.current;
      const rawBlob =
        cached?.key === renderKey
          ? cached.rawBlob
          : await renderTierListBlob({ username, title, subtitle, tiers, theme });
      triggerBlobDownload(rawBlob, filename);
      setFeedback(
        activeTheme.isTransparent
          ? "Transparent PNG saved! Add it over your photo in Instagram Story via Sticker."
          : rankingMode
          ? "Ranking Story PNG downloaded!"
          : "Tier List Story PNG downloaded!"
      );
    } catch {
      setFeedback("Could not export image.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setFeedback("");
    const cached = preparedRef.current;
    if (cached && cached.key === renderKey) {
      const outcome = await shareStoryFileSync(cached.file, cached.rawBlob);
      if (outcome.status === "shared") {
        setFeedback("Shared!");
      } else if (outcome.status === "downloaded") {
        setFeedback("Direct share isn’t supported here—card downloaded instead!");
      } else if (outcome.status === "retry_ready") {
        setFeedback("Card ready! Tap Share to Story again.");
      }
      return;
    }

    setBusy(true);
    try {
      const rawBlob = await renderTierListBlob({
        username,
        title,
        subtitle,
        tiers,
        theme,
      });
      const file = await blobToShareFile(rawBlob, filename, keepPngForShare);
      preparedRef.current = { key: renderKey, file, rawBlob };
      const outcome = await shareStoryFileSync(file, rawBlob);
      if (outcome.status === "shared") {
        setFeedback("Shared!");
      } else if (outcome.status === "downloaded") {
        setFeedback("Direct share isn’t supported here—card downloaded instead!");
      } else if (outcome.status === "retry_ready") {
        setFeedback("Card ready! Tap Share to Story again.");
      }
    } catch {
      setFeedback("Sharing unavailable—tap Download PNG instead.");
    } finally {
      setBusy(false);
    }
  }

  const canTryShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tier-story-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        setFeedback("");
        onClose();
      }}
    >
      {open ? (
        <div className="brand-card flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden text-center">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-surface-border/60 bg-white px-4 pt-3 pb-2">
            <h1
              id="tier-story-title"
              className="truncate text-left text-[1.0625rem] font-extrabold text-ink-primary"
            >
              {rankingMode ? "Ranking Story Card" : "Tier List Story Card"}
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story preview"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-2.5 pb-4">
          <div
            className="mx-auto flex aspect-[9/16] w-[min(210px,29dvh)] min-w-[168px] flex-col items-center justify-between rounded-[20px] px-2.5 py-3 shadow-[var(--shadow-note)] border border-surface-border"
            style={{ background: activeTheme.previewCss }}
          >
            <div className="text-center">
              <span
                className="inline-flex rounded-full px-2 py-0.5 text-[0.4375rem] font-extrabold text-ink-primary"
                style={{
                  backgroundColor: activeTheme.accentPillBg ?? "#FFFFFF",
                }}
              >
                {BRAND_NAME} · {rankingMode ? "Top Ranking" : "Tier List"}
              </span>
              <p
                className="mt-1 line-clamp-1 text-[0.625rem] font-extrabold"
                style={{ color: isDark ? "#FFFFFF" : "#181126" }}
              >
                {title}
              </p>
            </div>

            <div className="flex w-full flex-1 flex-col justify-center gap-1 rounded-xl bg-black/55 p-1.5 my-1.5 overflow-hidden">
              {rankingMode ? (
                (tiers[0]?.items || []).slice(0, 8).map((item, idx) => {
                  const pUrl = getPosterDisplayUrl(
                    item.poster_path,
                    item.custom_poster_url,
                    "w92"
                  );
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-1.5 rounded-md bg-white/10 px-1.5 py-1"
                    >
                      <span
                        className="inline-flex h-5 w-6 shrink-0 items-center justify-center rounded text-[0.4375rem] font-extrabold"
                        style={{
                          backgroundColor:
                            idx === 0
                              ? "#F5C451"
                              : idx === 1
                              ? "#E2E8F0"
                              : idx === 2
                              ? "#FB923C"
                              : "rgba(255,255,255,0.2)",
                          color: idx <= 2 ? "#181126" : "#FFFFFF",
                        }}
                      >
                        #{idx + 1}
                      </span>
                      {pUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pUrl}
                          alt=""
                          className="h-6 w-4 shrink-0 rounded-[2px] object-cover"
                        />
                      ) : null}
                      <span className="truncate text-left text-[0.4375rem] font-bold text-white">
                        {item.title}
                      </span>
                    </div>
                  );
                })
              ) : (
                tiers.slice(0, 7).map((row) => (
                  <div
                    key={row.id}
                    className="flex items-stretch gap-1 rounded-md bg-white/10 overflow-hidden min-h-[28px]"
                  >
                    <div
                      className="flex w-7 shrink-0 items-center justify-center text-[0.5rem] font-extrabold text-ink-primary px-0.5"
                      style={{ backgroundColor: row.color }}
                    >
                      {row.label.slice(0, 4)}
                    </div>
                    <div className="flex flex-1 items-center gap-0.5 py-0.5 pr-0.5 overflow-hidden">
                      {row.items.slice(0, 6).map((item) => {
                        const pUrl = getPosterDisplayUrl(
                          item.poster_path,
                          item.custom_poster_url,
                          "w92"
                        );
                        return pUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={item.id}
                            src={pUrl}
                            alt=""
                            className="h-7 w-5 shrink-0 rounded-[3px] object-cover"
                          />
                        ) : (
                          <span
                            key={item.id}
                            className="inline-flex h-7 w-5 shrink-0 items-center justify-center rounded-[3px] bg-slate-600 text-[0.3125rem] font-bold text-white"
                          >
                            {item.title.slice(0, 2)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <p
              className="text-[0.4375rem] font-bold"
              style={{ color: activeTheme.footerInk }}
            >
              @{username} · Create yours on {BRAND_NAME}
            </p>
          </div>

          <div className="mt-3">
            <ThemePickerRow
              compact
              value={theme}
              ariaLabel="Story theme"
              onChange={pickTheme}
            />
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
                : rankingMode
                ? "Download Ranking PNG (1080×1920)"
                : "Download Tier PNG (1080×1920)"}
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
                    setFeedback("Share link copied!");
                  } catch {
                    setFeedback(`Copy link: ${shareUrl}`);
                  }
                }}
              >
                Copy share link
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
