"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { BRAND_NAME } from "@/lib/brand";
import {
  getGameCategory,
  getPosterDisplayUrl,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import {
  renderMovieBattleBlob,
  type MovieStoryLayout,
} from "@/lib/movie-story-card";
import { ThemePickerRow } from "@/components/ThemePickerRow";
import {
  getStoryTheme,
  type StoryThemeId,
} from "@/lib/story-card";
import {
  blobToShareFile,
  isLikelyInAppBrowser,
  shareStoryFileSync,
  triggerBlobDownload,
} from "@/lib/story-share";

export interface MovieStoryGameData {
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  mode?: "poll" | "battle";
  status?: "active" | "closed";
  current_round?: number;
  winner_option_id?: string | null;
  round_history?: RoundHistoryEntry[];
  options: Array<{
    id: string;
    title: string;
    year: string | null;
    poster_path: string | null;
    custom_poster_url?: string | null;
    vote_count: number;
    eliminated_in_round?: number | null;
  }>;
  defaultLayout?: MovieStoryLayout;
}

interface MovieStoryCardModalProps {
  open: boolean;
  username: string;
  game: MovieStoryGameData | null;
  onClose: () => void;
  onExported?: () => void;
}

export function MovieStoryCardModal({
  open,
  username,
  game,
  onClose,
  onExported,
}: MovieStoryCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [layoutOverride, setLayoutOverride] = useState<MovieStoryLayout | null>(null);
  const [theme, setTheme] = useState<StoryThemeId>("sunset");
  const [showVotes, setShowVotes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const preparedRef = useRef<{ key: string; file: File; rawBlob: Blob } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const activeThemeForEffect = getStoryTheme(theme);
  const keepPngForShare = Boolean(activeThemeForEffect.isTransparent);
  const effectiveLayout: MovieStoryLayout =
    layoutOverride ??
    game?.defaultLayout ??
    (game?.status === "closed"
      ? "winner"
      : game?.mode === "battle" && (game?.round_history?.length || 0) > 0
      ? "round"
      : "grid");
  const movieRenderKey = game
    ? `${game.slug}|${effectiveLayout}|${theme}|${showVotes}|${game.current_round || 1}|${game.title}|${game.options
        .slice(0, 12)
        .map((o) => `${o.id}:${o.vote_count}:${o.eliminated_in_round || 0}`)
        .join(",")}`
    : "";

  useEffect(() => {
    if (!open || !game) return;
    let cancelled = false;
    const cat = getGameCategory(game.category);
    const opts = game.options.slice(0, 12);
    const outName = `movie-${effectiveLayout}-${game.slug}.png`;
    const timer = window.setTimeout(async () => {
      try {
        const rawBlob = await renderMovieBattleBlob({
          username,
          title: game.title,
          description: game.description,
          categoryLabel: cat.label,
          mode: game.mode,
          currentRound: game.current_round,
          winnerOptionId: game.winner_option_id,
          roundHistory: game.round_history,
          options: opts,
          layout: effectiveLayout,
          theme,
          showVotes,
        });
        if (cancelled) return;
        const file = await blobToShareFile(rawBlob, outName, keepPngForShare);
        if (!cancelled) {
          preparedRef.current = { key: movieRenderKey, file, rawBlob };
        }
      } catch {
        // Fallback renders on demand
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, game, username, effectiveLayout, theme, showVotes, keepPngForShare, movieRenderKey]);

  if (!game) return null;

  const layout: MovieStoryLayout = effectiveLayout;
  const setLayout = (next: MovieStoryLayout) => setLayoutOverride(next);

  const activeTheme = activeThemeForEffect;
  const isDarkTheme = activeTheme.isDark;
  const category = getGameCategory(game.category);
  const isBattle = game.mode === "battle";
  const displayOptions = game.options.slice(0, 12);
  const totalVotes = displayOptions.reduce(
    (s, o) => s + (o.eliminated_in_round ? 0 : o.vote_count),
    0
  );
  const maxVotes = Math.max(
    0,
    ...displayOptions.map((o) => (o.eliminated_in_round ? 0 : o.vote_count))
  );
  const lastOut =
    game.round_history && game.round_history.length > 0
      ? game.round_history[game.round_history.length - 1]
      : null;

  const winnerOption =
    (game.winner_option_id
      ? displayOptions.find((o) => o.id === game.winner_option_id)
      : null) ||
    (isBattle
      ? displayOptions.find((o) => !o.eliminated_in_round)
      : [...displayOptions].sort((a, b) => b.vote_count - a.vote_count)[0]) ||
    displayOptions[0];

  const vsOptions = [...displayOptions]
    .filter((o) => !o.eliminated_in_round)
    .concat(displayOptions.filter((o) => o.eliminated_in_round))
    .slice(0, 2);

  const layoutChoices: Array<{ id: MovieStoryLayout; label: string }> = isBattle
    ? [
        { id: "round", label: "Round" },
        { id: "grid", label: "Grid" },
        { id: "vs", label: "VS" },
        { id: "list", label: "List" },
        { id: "winner", label: "Winner" },
      ]
    : [
        { id: "grid", label: "Grid" },
        { id: "vs", label: "VS" },
        { id: "list", label: "List" },
        { id: "winner", label: "Winner" },
      ];

  const filename = `movie-${layout}-${game.slug}.png`;

  async function buildBlob(): Promise<Blob> {
    return renderMovieBattleBlob({
      username,
      title: game!.title,
      description: game!.description,
      categoryLabel: category.label,
      mode: game!.mode,
      currentRound: game!.current_round,
      winnerOptionId: game!.winner_option_id,
      roundHistory: game!.round_history,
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
      const cached = preparedRef.current;
      const rawBlob = cached?.key === movieRenderKey ? cached.rawBlob : await buildBlob();
      triggerBlobDownload(rawBlob, filename);
      setFeedback(
        activeTheme.isTransparent
          ? "Transparent PNG saved! Add it over your photo in Instagram Story via Sticker."
          : "Story PNG downloaded!"
      );
      onExported?.();
    } catch {
      setFeedback("Could not export story card.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setFeedback("");
    const cached = preparedRef.current;
    if (cached && cached.key === movieRenderKey) {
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
      preparedRef.current = { key: movieRenderKey, file, rawBlob };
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
      aria-labelledby="movie-story-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        setLayoutOverride(null);
        setFeedback("");
        onClose();
      }}
    >
      {open ? (
        <div className="brand-card flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden text-center">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-surface-border/60 bg-white px-4 pt-3 pb-2">
            <h1
              id="movie-story-title"
              className="truncate text-left text-[1.0625rem] font-extrabold text-ink-primary"
            >
              {layout === "winner"
                ? "Winner Story card"
                : layout === "round"
                ? `Round ${game.current_round || 1} Story card`
                : "Movie Story card"}
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close movie story card preview"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary hover:bg-[#eee8f9] cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-2.5 pb-4">
          {/* Instant HTML/CSS preview */}
          <div
            className={`mx-auto flex aspect-[9/16] w-[min(208px,28dvh)] min-w-[168px] flex-col items-center rounded-[20px] px-2.5 shadow-[var(--shadow-note)] border border-surface-border ${
              layout === "list" ? "justify-center gap-2.5 py-3.5" : "justify-between py-2.5"
            }`}
            style={{ background: activeTheme.previewCss }}
            aria-label="Preview of movie game story card"
          >
            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.5625rem] font-extrabold text-ink-primary shadow-sm"
              style={{
                backgroundColor: layout === "winner" ? "#F5C451" : "#FFFFFF",
              }}
            >
              {layout === "winner"
                ? `${BRAND_NAME} · Winner`
                : isBattle
                ? `${BRAND_NAME} · Battle R${game.current_round || 1}`
                : layout === "list" && category.label === "Movie Night"
                ? `${BRAND_NAME} · Movie Vote`
                : `${BRAND_NAME} · ${category.label}`}
            </span>

            <div
              className={`flex w-full flex-col rounded-2xl bg-white shadow-sm overflow-hidden ${
                layout === "list" ? "p-2.5" : "my-2 flex-1 p-2"
              }`}
            >
              <p
                className={
                  layout === "list"
                    ? "text-[0.5rem] font-extrabold"
                    : "text-[0.4375rem] font-extrabold"
                }
                style={{ color: activeTheme.badgeColor }}
              >
                {layout === "winner"
                  ? `@${username} · Final Winner`
                  : `@${username} asks`}
              </p>
              <p
                className={`line-clamp-2 font-extrabold text-ink-primary ${
                  layout === "list"
                    ? "mt-0.5 text-[0.6875rem] leading-[1.2]"
                    : "text-[0.5625rem] leading-[1.2]"
                }`}
              >
                {game.title}
              </p>

              <div
                className={
                  layout === "list"
                    ? "mt-2 flex flex-col"
                    : "mt-1.5 flex-1 min-h-0 flex flex-col justify-center"
                }
              >
                {layout === "winner" && winnerOption ? (
                  <div className="flex flex-col items-center gap-1">
                    <div className="relative aspect-[2/3] w-[96px] overflow-hidden rounded-xl ring-2 ring-amber-brand bg-surface-soft">
                      {getPosterDisplayUrl(
                        winnerOption.poster_path,
                        winnerOption.custom_poster_url,
                        "w185"
                      ) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getPosterDisplayUrl(
                            winnerOption.poster_path,
                            winnerOption.custom_poster_url,
                            "w185"
                          )!}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-violet-brand p-1 text-[0.5rem] font-extrabold text-white">
                          {winnerOption.title}
                        </div>
                      )}
                      <span className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-amber-brand px-1.5 py-0.5 text-[0.375rem] font-extrabold text-ink-primary">
                        ★ WINNER
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[0.625rem] font-extrabold text-ink-primary">
                      {winnerOption.title}
                    </p>
                    <p
                      className="text-[0.4375rem] font-bold"
                      style={{ color: activeTheme.badgeColor }}
                    >
                      {isBattle
                        ? `Last standing · ${game.round_history?.length || 0} rounds`
                        : totalVotes > 0
                        ? `${Math.round(
                            (winnerOption.vote_count / totalVotes) * 100
                          )}% of votes`
                        : winnerOption.year || "Champion"}
                    </p>
                  </div>
                ) : layout === "round" ? (
                  (() => {
                    const alive = displayOptions
                      .filter((o) => !o.eliminated_in_round)
                      .slice(0, 9);
                    const count = alive.length;
                    const cardWidth =
                      count === 1
                        ? "w-[62%]"
                        : count <= 4
                        ? "w-[calc(50%-0.15rem)]"
                        : "w-[calc(33.333%-0.2rem)]";
                    const posterMax =
                      lastOut && count <= 4
                        ? "aspect-[3/4]"
                        : count <= 4
                        ? "aspect-[2/3]"
                        : "aspect-[2/3]";
                    return (
                      <div className="flex flex-col gap-1.5">
                        {lastOut ? (
                          <div className="flex items-center gap-1.5 rounded-lg border border-danger/60 bg-danger-bg p-1 text-left">
                            <span className="shrink-0 rounded bg-danger px-1 py-0.5 text-[0.375rem] font-extrabold text-white">
                              OUT R{lastOut.round}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[0.4375rem] font-extrabold text-ink-primary">
                              {lastOut.eliminated_title}
                            </span>
                          </div>
                        ) : null}
                        <p className="text-[0.4375rem] font-extrabold text-ink-secondary">
                          Still alive ({displayOptions.filter((o) => !o.eliminated_in_round).length})
                        </p>
                        <div className="flex flex-wrap justify-center gap-1">
                          {alive.map((opt, i) => {
                            const pUrl = getPosterDisplayUrl(
                              opt.poster_path,
                              opt.custom_poster_url,
                              "w185"
                            );
                            return (
                              <div
                                key={opt.id}
                                className={`relative ${cardWidth} ${posterMax} overflow-hidden rounded-lg bg-surface-soft shadow-xs`}
                              >
                                {pUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={pUrl}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div
                                    className="flex h-full w-full items-center justify-center p-1 text-[0.4375rem] font-extrabold text-white"
                                    style={{
                                      backgroundColor:
                                        i % 2 === 0 ? activeTheme.badgeColor : "#FF5E7E",
                                    }}
                                  >
                                    {opt.title}
                                  </div>
                                )}
                                <span className="absolute top-0.5 left-0.5 rounded-full bg-ink-primary/80 px-1 text-[0.3125rem] font-extrabold text-white">
                                  #{i + 1}
                                </span>
                                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1 pt-2.5 pb-0.5 text-left">
                                  <p className="truncate text-[0.375rem] font-extrabold text-white">
                                    {opt.title}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()
                ) : layout === "grid" ? (
                  <div className="flex flex-wrap justify-center gap-1 max-h-[212px] overflow-hidden">
                    {displayOptions.map((opt, i) => {
                      const posterUrl = getPosterDisplayUrl(
                        opt.poster_path,
                        opt.custom_poster_url,
                        "w185"
                      );
                      const isOut = Boolean(opt.eliminated_in_round);
                      const pct =
                        totalVotes > 0 && !isOut
                          ? Math.round((opt.vote_count / totalVotes) * 100)
                          : 0;
                      const isWinner =
                        showVotes && !isOut && maxVotes > 0 && opt.vote_count === maxVotes;
                      const gridItemW =
                        displayOptions.length <= 6
                          ? "w-[calc(50%-0.125rem)]"
                          : "w-[calc(33.333%-0.17rem)]";
                      const gridItemH =
                        displayOptions.length <= 2
                          ? "h-[168px]"
                          : displayOptions.length <= 4
                          ? "h-[96px]"
                          : displayOptions.length <= 6
                          ? "h-[64px]"
                          : "h-[48px]";
                      return (
                        <div
                          key={opt.id}
                          className={`relative overflow-hidden rounded-lg bg-surface-soft ${gridItemW} ${gridItemH} ${
                            isWinner ? "ring-1.5 ring-amber-brand" : ""
                          } ${isOut ? "opacity-45" : ""}`}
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
                                backgroundColor: isOut
                                  ? "#64748B"
                                  : i % 2 === 0
                                  ? activeTheme.badgeColor
                                  : "#FF5E7E",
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
                          {isOut ? (
                            <span className="absolute top-0.5 left-0.5 rounded-full bg-danger px-1 text-[0.3125rem] font-extrabold text-white">
                              OUT
                            </span>
                          ) : showVotes ? (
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
                  <div className="flex flex-col gap-1.5">
                    {displayOptions.slice(0, 6).map((opt, i) => {
                      const posterUrl = getPosterDisplayUrl(
                        opt.poster_path,
                        opt.custom_poster_url,
                        "w92"
                      );
                      const isOut = Boolean(opt.eliminated_in_round);
                      const pct =
                        totalVotes > 0 && !isOut
                          ? Math.round((opt.vote_count / totalVotes) * 100)
                          : 0;
                      return (
                        <div
                          key={opt.id}
                          className={`flex items-center gap-2 rounded-lg bg-surface-soft p-1 text-left ${
                            isOut ? "opacity-50" : ""
                          }`}
                        >
                          {posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={posterUrl}
                              alt=""
                              className="h-8 w-5.5 shrink-0 rounded object-cover"
                            />
                          ) : (
                            <span
                              className="inline-flex h-8 w-5.5 shrink-0 items-center justify-center rounded text-[0.5rem] font-extrabold text-white"
                              style={{ backgroundColor: activeTheme.badgeColor }}
                            >
                              {i + 1}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[0.5625rem] leading-[1.2] font-extrabold text-ink-primary">
                              {opt.title}
                            </p>
                            {opt.year ? (
                              <p className="text-[0.4375rem] font-semibold text-ink-muted">
                                {opt.year}
                              </p>
                            ) : null}
                          </div>
                          {isOut ? (
                            <span className="shrink-0 pr-0.5 text-[0.4375rem] font-extrabold text-danger">
                              OUT
                            </span>
                          ) : showVotes ? (
                            <span
                              className="shrink-0 pr-0.5 text-[0.5rem] font-extrabold"
                              style={{ color: activeTheme.badgeColor }}
                            >
                              {pct}%
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="w-full space-y-1.5 text-center">
              <div
                className={`mx-auto w-[88%] rounded-full border border-dashed font-extrabold ${
                  layout === "list"
                    ? "px-2.5 py-1.5 text-[0.5rem]"
                    : "px-2 py-0.5 text-[0.4375rem]"
                }`}
                style={{
                  backgroundColor: activeTheme.guideBg,
                  borderColor: activeTheme.guideBorder,
                  color: isDarkTheme ? "#FFFFFF" : "#181126",
                }}
              >
                {layout === "winner"
                  ? "Official Winner"
                  : layout === "round"
                  ? `Round ${game.current_round || 1} link sticker`
                  : showVotes
                  ? `Live · ${totalVotes} votes`
                  : layout === "list"
                  ? "Paste your vote Link sticker here"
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
            className={`mt-3 grid gap-1 rounded-full bg-surface-soft p-1 ${
              isBattle ? "grid-cols-5" : "grid-cols-4"
            }`}
            role="radiogroup"
            aria-label="Story card layout"
          >
            {layoutChoices.map((item) => {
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
                  className={`press-tactile min-h-9 rounded-full px-1 text-[0.6875rem] font-extrabold cursor-pointer ${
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

          {layout !== "winner" && layout !== "round" ? (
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
          ) : null}

          {/* Theme rail */}
          <div className="mt-2.5">
            <ThemePickerRow
              compact
              value={theme}
              ariaLabel="Story card theme"
              onChange={(next) => {
                setTheme(next);
                setFeedback("");
              }}
            />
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
            {game ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                onClick={async () => {
                  const url = `${window.location.origin}/g/${game.slug}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    setFeedback("Vote link copied! Paste it as your Link sticker.");
                  } catch {
                    setFeedback(`Copy link: ${url}`);
                  }
                }}
              >
                Copy vote link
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
