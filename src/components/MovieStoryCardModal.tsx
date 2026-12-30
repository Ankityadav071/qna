"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { BRAND_NAME } from "@/lib/brand";
import { getGameCategory, getPosterDisplayUrl } from "@/lib/movie-games";
import {
  renderMovieBattleBlob,
  type MovieStoryLayout,
} from "@/lib/movie-story-card";
import {
  getStoryTheme,
  STORY_THEMES,
  type StoryThemeId,
} from "@/lib/story-card";

export interface MovieStoryGameData {
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  options: Array<{
    id: string;
    title: string;
    year: string | null;
    poster_path: string | null;
    custom_poster_url?: string | null;
    vote_count: number;
  }>;
}

interface MovieStoryCardModalProps {
  open: boolean;
  username: string;
  game: MovieStoryGameData | null;
  onClose: () => void;
  onExported?: () => void;
}

const LAYOUT_OPTIONS: Array<{ id: MovieStoryLayout; label: string }> = [
  { id: "grid", label: "Poster Grid" },
  { id: "vs", label: "VS" },
  { id: "list", label: "List" },
];

export function MovieStoryCardModal({
  open,
  username,
  game,
  onClose,
  onExported,
}: MovieStoryCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [layout, setLayout] = useState<MovieStoryLayout>("grid");
  const [theme, setTheme] = useState<StoryThemeId>("sunset");
  const [showVotes, setShowVotes] = useState(false);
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

  if (!game) return null;

  const activeTheme = getStoryTheme(theme);
  const category = getGameCategory(game.category);
  const totalVotes = game.options.reduce((s, o) => s + o.vote_count, 0);
  const maxVotes = Math.max(0, ...game.options.map((o) => o.vote_count));
  const displayOptions = game.options.slice(0, 12);
  const gridCols = displayOptions.length <= 6 ? "grid-cols-2" : "grid-cols-3";
  const vsOptions = [...displayOptions]
    .sort((a, b) => (showVotes ? b.vote_count - a.vote_count : 0))
    .slice(0, 2);
  const filename = `movie-vote-${game.slug}-${layout}.png`;

  async function buildBlob(): Promise<Blob> {
    return renderMovieBattleBlob({
      username,
      title: game!.title,
      description: game!.description,
      categoryLabel: category.label,
      options: displayOptions,
      layout,
      theme,
      showVotes,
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
      setFeedback("Story PNG downloaded!");
      onExported?.();
    } catch {
      setFeedback("Could not export story card.");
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
          title: game!.title,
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
      aria-labelledby="movie-story-title"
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
              id="movie-story-title"
              className="text-[1.125rem] font-extrabold text-ink-primary"
            >
              Movie Story card
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close movie story card preview"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary hover:bg-[#eee8f9] cursor-pointer"
            >
              ×
            </button>
          </div>

          {/* Instant HTML/CSS preview */}
          <div
            className="mx-auto mt-2.5 flex aspect-[9/16] w-[212px] flex-col items-center justify-between rounded-[20px] px-2.5 py-3.5 shadow-[var(--shadow-note)] border border-surface-border"
            style={{ background: activeTheme.previewCss }}
            aria-label="Preview of movie game story card"
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[0.5rem] font-extrabold text-ink-primary shadow-sm">
              {BRAND_NAME} · {category.label}
            </span>

            <div className="flex w-full flex-1 flex-col rounded-2xl bg-white p-2 my-2 shadow-sm overflow-hidden">
              <p
                className="text-[0.4375rem] font-extrabold"
                style={{ color: activeTheme.badgeColor }}
              >
                @{username} asks
              </p>
              <p className="line-clamp-2 text-[0.625rem] leading-[1.2] font-extrabold text-ink-primary">
                {game.title}
              </p>

              <div className="mt-1.5 flex-1 min-h-0 flex flex-col justify-center">
                {layout === "grid" ? (
                  <div className={`grid ${gridCols} gap-1 h-full max-h-[212px]`}>
                    {displayOptions.map((opt, i) => {
                      const posterUrl = getPosterDisplayUrl(
                        opt.poster_path,
                        opt.custom_poster_url,
                        "w185"
                      );
                      const pct =
                        totalVotes > 0
                          ? Math.round((opt.vote_count / totalVotes) * 100)
                          : 0;
                      const isWinner =
                        showVotes && maxVotes > 0 && opt.vote_count === maxVotes;
                      return (
                        <div
                          key={opt.id}
                          className={`relative overflow-hidden rounded-lg bg-surface-soft min-h-[38px] ${
                            isWinner ? "ring-1.5 ring-amber-brand" : ""
                          }`}
                        >
                          {posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={posterUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div
                              className="flex h-full w-full items-center justify-center text-[0.5rem] font-extrabold text-white"
                              style={{
                                backgroundColor:
                                  i % 2 === 0 ? activeTheme.badgeColor : "#FF5E7E",
                              }}
                            >
                              {i + 1}
                            </div>
                          )}
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1 pt-2 pb-0.5 text-left">
                            <p className="truncate text-[0.375rem] font-extrabold text-white">
                              {opt.title}
                            </p>
                          </div>
                          {showVotes ? (
                            <span
                              className="absolute top-0.5 right-0.5 rounded-full px-1 text-[0.375rem] font-extrabold"
                              style={{
                                backgroundColor: isWinner ? "#FF5E7E" : "#FFFFFF",
                                color: isWinner ? "#FFFFFF" : "#181126",
                              }}
                            >
                              {pct}%
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : layout === "vs" ? (
                  <div className="relative grid grid-cols-2 gap-1.5 items-center">
                    {vsOptions.map((opt, i) => {
                      const posterUrl = getPosterDisplayUrl(
                        opt.poster_path,
                        opt.custom_poster_url,
                        "w185"
                      );
                      const pct =
                        totalVotes > 0
                          ? Math.round((opt.vote_count / totalVotes) * 100)
                          : 0;
                      return (
                        <div key={opt.id} className="text-center">
                          <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-surface-soft">
                            {posterUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={posterUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div
                                className="flex h-full w-full items-center justify-center p-1 text-[0.4375rem] font-extrabold text-white"
                                style={{
                                  backgroundColor:
                                    i === 0 ? activeTheme.badgeColor : "#FF5E7E",
                                }}
                              >
                                {opt.title}
                              </div>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[0.4375rem] font-extrabold text-ink-primary">
                            {opt.title}
                          </p>
                          {showVotes ? (
                            <p
                              className="text-[0.4375rem] font-extrabold"
                              style={{ color: activeTheme.badgeColor }}
                            >
                              {pct}%
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                    <span className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-primary px-1.5 py-0.5 text-[0.4375rem] font-extrabold text-white shadow">
                      VS
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {displayOptions.slice(0, 6).map((opt, i) => {
                      const posterUrl = getPosterDisplayUrl(
                        opt.poster_path,
                        opt.custom_poster_url,
                        "w92"
                      );
                      const pct =
                        totalVotes > 0
                          ? Math.round((opt.vote_count / totalVotes) * 100)
                          : 0;
                      return (
                        <div
                          key={opt.id}
                          className="flex items-center gap-1 rounded-md bg-surface-soft p-0.5 text-left"
                        >
                          {posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={posterUrl}
                              alt=""
                              className="h-5 w-3.5 shrink-0 rounded-sm object-cover"
                            />
                          ) : (
                            <span
                              className="inline-flex h-5 w-3.5 shrink-0 items-center justify-center rounded-sm text-[0.375rem] font-extrabold text-white"
                              style={{ backgroundColor: activeTheme.badgeColor }}
                            >
                              {i + 1}
                            </span>
                          )}
                          <span className="min-w-0 flex-1 truncate text-[0.4375rem] font-bold text-ink-primary">
                            {opt.title}
                          </span>
                          {showVotes ? (
                            <span
                              className="shrink-0 pr-0.5 text-[0.375rem] font-extrabold"
                              style={{ color: activeTheme.badgeColor }}
                            >
                              {pct}%
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                    {displayOptions.length > 6 ? (
                      <p className="text-[0.375rem] font-bold text-ink-muted">
                        +{displayOptions.length - 6} more in PNG export
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            <div className="w-full space-y-1 text-center">
              <div
                className="mx-auto w-[88%] rounded-full border border-dashed px-2 py-0.5 text-[0.4375rem] font-extrabold"
                style={{
                  backgroundColor: activeTheme.guideBg,
                  borderColor: activeTheme.guideBorder,
                  color: activeTheme.id === "midnight" ? "#FFFFFF" : "#181126",
                }}
              >
                {showVotes
                  ? `Live · ${totalVotes} votes`
                  : "Vote Link sticker here"}
              </div>
              <p
                className="text-[0.4375rem] font-bold"
                style={{ color: activeTheme.footerInk }}
              >
                18+ · {BRAND_NAME}
              </p>
            </div>
          </div>

          {/* Layout switcher */}
          <div
            className="mt-3 grid grid-cols-3 gap-1.5 rounded-full bg-surface-soft p-1"
            role="radiogroup"
            aria-label="Story card layout"
          >
            {LAYOUT_OPTIONS.map((item) => {
              const selected = layout === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setLayout(item.id);
                    setFeedback("");
                  }}
                  className={`press-tactile min-h-9 rounded-full px-2 text-[0.75rem] font-extrabold cursor-pointer ${
                    selected
                      ? "bg-ink-primary text-white shadow-sm"
                      : "text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-2xl border border-surface-border bg-surface-soft px-3 py-2 text-left">
            <span className="text-[0.8125rem] font-extrabold text-ink-primary">
              Show live votes ({totalVotes})
            </span>
            <input
              type="checkbox"
              checked={showVotes}
              onChange={(e) => setShowVotes(e.target.checked)}
              className="h-4.5 w-4.5 accent-violet-brand"
            />
          </label>

          {/* Theme pills */}
          <div
            className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5"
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

          <div className="mt-3.5 flex flex-col gap-2">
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
