"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { BRAND_NAME } from "@/lib/brand";
import { getPosterDisplayUrl } from "@/lib/movie-games";
import {
  getStoryTheme,
  STORY_THEMES,
  type StoryThemeId,
} from "@/lib/story-card";
import { isRankingList, type TierRow } from "@/lib/tier-list";
import { renderTierListBlob } from "@/lib/tier-story-card";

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
  const isDark = activeTheme.id === "newyear" || activeTheme.id === "midnight";
  const filename = rankingMode
    ? `ranking-${username}.png`
    : `tier-list-${username}.png`;

  function pickTheme(id: StoryThemeId) {
    setTheme(id);
    onThemeChange?.(id);
  }

  async function handleDownload() {
    setBusy(true);
    setFeedback("");
    try {
      const blob = await renderTierListBlob({
        username,
        title,
        subtitle,
        tiers,
        theme,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback(
        rankingMode ? "Ranking Story PNG downloaded!" : "Tier List Story PNG downloaded!"
      );
    } catch {
      setFeedback("Could not export image.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    setFeedback("");
    try {
      const blob = await renderTierListBlob({
        username,
        title,
        subtitle,
        tiers,
        theme,
      });
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
        setFeedback("Shared!");
      } else {
        await handleDownload();
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setFeedback("Sharing unavailable—tap Download PNG instead.");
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
      aria-labelledby="tier-story-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        setFeedback("");
        onClose();
      }}
    >
      {open ? (
        <Card padding="md" className="max-h-[92dvh] overflow-y-auto text-center">
          <div className="flex items-center justify-between gap-2">
            <h1
              id="tier-story-title"
              className="text-[1.0625rem] font-extrabold text-ink-primary"
            >
              {rankingMode ? "Ranking Story Card" : "Tier List Story Card"}
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story preview"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary cursor-pointer"
            >
              ×
            </button>
          </div>

          <div
            className="mx-auto mt-2.5 flex aspect-[9/16] w-[214px] flex-col items-center justify-between rounded-[20px] px-2.5 py-3 shadow-[var(--shadow-note)] border border-surface-border"
            style={{ background: activeTheme.previewCss }}
          >
            <div className="text-center">
              <span
                className="inline-flex rounded-full px-2 py-0.5 text-[0.4375rem] font-extrabold text-ink-primary"
                style={{
                  backgroundColor:
                    activeTheme.id === "newyear" ? "#F5C451" : "#FFFFFF",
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

          <div
            className="mt-3 flex flex-wrap items-center justify-center gap-1"
            role="radiogroup"
            aria-label="Story theme"
          >
            {STORY_THEMES.map((item) => {
              const selected = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => pickTheme(item.id)}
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
