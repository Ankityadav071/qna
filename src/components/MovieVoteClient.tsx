"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { PromptBadge } from "@/components/PromptBadge";
import {
  formatCountdown,
  getGameCategory,
  getPosterDisplayUrl,
  type RoundHistoryEntry,
} from "@/lib/movie-games";

export interface PublicMovieOption {
  id: string;
  title: string;
  year: string | null;
  poster_path: string | null;
  custom_poster_url?: string | null;
  vote_count: number;
  eliminated_in_round?: number | null;
}

interface MovieVoteClientProps {
  slug: string;
  title: string;
  status: "active" | "closed";
  mode?: "poll" | "battle";
  currentRound?: number;
  closesAt?: string | null;
  roundHistory?: RoundHistoryEntry[];
  winnerOptionId?: string | null;
  category?: string | null;
  description?: string | null;
  showResultsBeforeVote?: boolean;
  username: string;
  promptIcon?: string | null;
  promptImageUrl?: string | null;
  initialTotal: number;
  initialOptions: PublicMovieOption[];
}

export function MovieVoteClient({
  slug,
  title,
  status: initialStatus,
  mode = "poll",
  currentRound: initialRound = 1,
  closesAt: initialClosesAt = null,
  roundHistory: initialHistory = [],
  winnerOptionId: initialWinnerId = null,
  category,
  description,
  showResultsBeforeVote = false,
  username,
  promptIcon,
  promptImageUrl,
  initialTotal,
  initialOptions,
}: MovieVoteClientProps) {
  const [options, setOptions] = useState<PublicMovieOption[]>(initialOptions);
  const [status, setStatus] = useState<"active" | "closed">(initialStatus);
  const [currentRound, setCurrentRound] = useState(initialRound);
  const [closesAt, setClosesAt] = useState<string | null>(initialClosesAt);
  const [roundHistory, setRoundHistory] =
    useState<RoundHistoryEntry[]>(initialHistory);
  const [winnerOptionId, setWinnerOptionId] = useState<string | null>(
    initialWinnerId
  );
  const [totalVotes, setTotalVotes] = useState(initialTotal);
  const [votedOptionId, setVotedOptionId] = useState<string | null>(null);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharingPick, setSharingPick] = useState(false);
  const [pickNote, setPickNote] = useState("");
  const [error, setError] = useState("");
  const [countdownText, setCountdownText] = useState<string | null>(() =>
    formatCountdown(initialClosesAt)
  );

  // Default to the classic clean List card (as requested), with optional Grid toggle!
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  useEffect(() => {
    if (!closesAt || status !== "active") return;
    const id = window.setInterval(() => {
      setCountdownText(formatCountdown(closesAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [closesAt, status]);

  const countdown = closesAt && status === "active" ? countdownText : null;

  const isBattle = mode === "battle";
  const activeOptions = isBattle
    ? options.filter((o) => !o.eliminated_in_round)
    : options;
  const hasVoted = votedOptionId !== null || alreadyVoted;
  const showResults = status === "closed" || hasVoted || showResultsBeforeVote;
  const canVote = status === "active" && !hasVoted && submittingId === null;
  const maxVotes = Math.max(0, ...activeOptions.map((o) => o.vote_count));
  const categoryMeta = getGameCategory(category);

  const winnerOption =
    status === "closed"
      ? (winnerOptionId
          ? options.find((o) => o.id === winnerOptionId)
          : null) ||
        (isBattle
          ? options.find((o) => !o.eliminated_in_round)
          : [...options].sort((a, b) => b.vote_count - a.vote_count)[0]) ||
        null
      : null;

  async function handleVote(optionId: string) {
    if (!canVote) return;
    setError("");
    setSubmittingId(optionId);
    try {
      const res = await fetch("/api/games/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, optionId }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        alreadyVoted?: boolean;
        currentRound?: number;
        status?: "active" | "closed";
        closesAt?: string | null;
        roundHistory?: RoundHistoryEntry[];
        winnerOptionId?: string | null;
        totalVotes?: number;
        options?: PublicMovieOption[];
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setError(data?.error || "Could not submit your vote right now.");
        return;
      }

      setOptions(data.options || options);
      setTotalVotes(data.totalVotes ?? totalVotes);
      if (data.status) setStatus(data.status);
      if (data.currentRound) setCurrentRound(data.currentRound);
      if (data.closesAt !== undefined) setClosesAt(data.closesAt);
      if (data.roundHistory) setRoundHistory(data.roundHistory);
      if (data.winnerOptionId !== undefined) setWinnerOptionId(data.winnerOptionId);

      if (data.alreadyVoted) {
        setAlreadyVoted(true);
      } else {
        setVotedOptionId(optionId);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleCopy() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url, title });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleSharePick() {
    const picked = options.find((o) => o.id === votedOptionId);
    if (!picked || sharingPick) return;
    setSharingPick(true);
    setPickNote("");
    try {
      const [{ renderVoterPickBlob }, { shareStoryPngSync }] = await Promise.all([
        import("@/lib/voter-pick-card"),
        import("@/lib/story-share"),
      ]);
      const pct =
        totalVotes > 0 ? Math.round((picked.vote_count / totalVotes) * 100) : 0;
      const blob = await renderVoterPickBlob({
        pollTitle: title,
        username,
        pickedTitle: picked.title,
        pickedYear: picked.year,
        pickedPosterPath: picked.poster_path,
        pickedCustomPosterUrl: picked.custom_poster_url,
        pickedPercent: pct,
        totalVotes,
        isBattle,
      });
      const outcome = await shareStoryPngSync(
        blob,
        `my-pick-${slug}.png`,
        `${picked.title} — ${title}`
      );
      if (outcome.status === "shared") {
        setPickNote("Pick card shared!");
      } else if (outcome.status === "downloaded") {
        setPickNote("Pick card downloaded! Post it on your Story.");
      } else if (outcome.status === "retry_ready") {
        setPickNote("Card ready! Tap Share my pick again.");
      }
    } catch {
      setPickNote("Could not generate pick card right now.");
    } finally {
      setSharingPick(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="animate-hero-rise">
      <div className="flex items-start gap-3">
        <PromptBadge
          icon={promptIcon}
          imageUrl={promptImageUrl}
          size="md"
          alt={`@${username}'s icon`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-[0.75rem] font-extrabold text-violet-deep">
              {isBattle
                ? `⚔️ Battle · Round ${currentRound}`
                : `${categoryMeta.emoji} ${categoryMeta.label}`}{" "}
              · @{username}
            </p>
            {countdown && status === "active" ? (
              <span
                suppressHydrationWarning
                className="inline-flex items-center rounded-full bg-danger-bg px-2 py-0.5 text-[0.6875rem] font-extrabold text-danger"
              >
                ⏱ {countdown}
              </span>
            ) : null}
          </div>
          <h1 className="mt-0.5 text-[1.3125rem] leading-[1.2] font-extrabold text-ink-primary">
            {title}
          </h1>
          {description ? (
            <p className="mt-1 text-[0.8125rem] font-medium text-ink-secondary">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      {/* Winner Banner Card (shown on closed Classic Poll OR completed Battle!) */}
      {winnerOption ? (
        <div className="mt-4 rounded-2xl border-2 border-amber-brand bg-surface-tint p-3.5 text-center">
          <p className="text-[0.75rem] font-extrabold tracking-[0.04em] text-[#92400E]">
            {isBattle ? "🏆 BATTLE CHAMPION" : "🏆 WINNER"}
          </p>
          <div className="mt-2 flex items-center justify-center gap-3 text-left">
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
                className="h-[84px] w-[56px] shrink-0 rounded-xl border border-amber-brand object-cover shadow-sm"
              />
            ) : null}
            <div className="min-w-0">
              <p className="text-[1.125rem] leading-[1.2] font-extrabold text-ink-primary">
                {winnerOption.title}
              </p>
              <p className="mt-0.5 text-[0.8125rem] font-bold text-violet-deep">
                {isBattle
                  ? `Survived ${roundHistory.length} ${
                      roundHistory.length === 1 ? "round" : "rounds"
                    }!`
                  : totalVotes > 0
                  ? `${Math.round(
                      (winnerOption.vote_count / totalVotes) * 100
                    )}% (${winnerOption.vote_count} votes)`
                  : "Final winner"}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[0.8125rem] font-semibold text-ink-secondary">
          {status === "closed"
            ? `Final results · ${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`
            : hasVoted
            ? alreadyVoted
              ? `Voted in round ${currentRound} · live`
              : "Vote counted!"
            : isBattle
            ? `Tap the movie to VOTE OUT (${activeOptions.length} left)`
            : `${activeOptions.length} picks · tap to vote`}
        </p>

        <div
          className="inline-flex rounded-full bg-surface-soft p-0.5"
          role="group"
          aria-label="View layout"
        >
          {(["list", "grid"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`min-h-8 rounded-full px-2.5 text-[0.6875rem] font-extrabold capitalize cursor-pointer ${
                viewMode === m
                  ? "bg-ink-primary text-white"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {viewMode === "list" ? (
        <ul className="mt-3 flex flex-col gap-3" aria-label="Movie choices">
          {activeOptions.map((opt, idx) => {
            const pct =
              totalVotes > 0 ? Math.round((opt.vote_count / totalVotes) * 100) : 0;
            const isPicked = votedOptionId === opt.id;
            const isLeader =
              showResults && maxVotes > 0 && opt.vote_count === maxVotes;
            const posterUrl = getPosterDisplayUrl(
              opt.poster_path,
              opt.custom_poster_url,
              "w185"
            );
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  onClick={() => handleVote(opt.id)}
                  disabled={!canVote}
                  className={`press-tactile hover-lift relative w-full overflow-hidden rounded-2xl border p-3 text-left transition-colors ${
                    isPicked
                      ? "animate-vote-pop border-violet-brand bg-surface-soft ring-2 ring-violet-brand/25"
                      : isLeader
                      ? isBattle
                        ? "border-danger/60 bg-danger-bg"
                        : "border-amber-brand bg-surface-tint"
                      : "border-surface-border-strong/60 bg-white hover:bg-surface-soft/75"
                  } ${canVote ? "cursor-pointer" : "cursor-default"}`}
                >
                  <div className="relative z-10 flex items-center gap-3">
                    {posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={posterUrl}
                        alt=""
                        width={48}
                        height={72}
                        className="h-[72px] w-[48px] shrink-0 rounded-xl border border-black/10 object-cover"
                      />
                    ) : (
                      <span
                        className="inline-flex h-[72px] w-[48px] shrink-0 items-center justify-center rounded-xl text-[1.125rem] font-extrabold text-white"
                        style={{
                          backgroundColor: idx % 2 === 0 ? "#7C3AED" : "#FF5E7E",
                        }}
                        aria-hidden="true"
                      >
                        {idx + 1}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[1rem] leading-[1.25] font-extrabold text-ink-primary">
                          {opt.title}
                        </span>
                        {showResults ? (
                          <span
                            className={`shrink-0 text-[0.9375rem] font-extrabold ${
                              isBattle && isLeader
                                ? "text-danger"
                                : "text-violet-deep"
                            }`}
                          >
                            {pct}%
                          </span>
                        ) : null}
                      </div>
                      {opt.year ? (
                        <p className="mt-0.5 text-[0.8125rem] font-semibold text-ink-muted">
                          {opt.year}
                        </p>
                      ) : null}
                      {showResults ? (
                        <>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-soft">
                            <div
                              className={`vote-bar-fill h-full rounded-full ${
                                isBattle && isLeader
                                  ? "bg-danger"
                                  : isPicked
                                  ? "bg-coral-brand"
                                  : "bg-violet-brand"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[0.75rem] font-semibold text-ink-muted">
                            {opt.vote_count}{" "}
                            {opt.vote_count === 1 ? "vote" : "votes"}
                            {isPicked
                              ? " · Your pick"
                              : isBattle && isLeader
                              ? " · Most voted out"
                              : isLeader
                              ? " · Leading"
                              : ""}
                          </p>
                        </>
                      ) : (
                        <p
                          className={`mt-1.5 text-[0.75rem] font-extrabold ${
                            isBattle ? "text-danger" : "text-violet-deep"
                          }`}
                        >
                          {submittingId === opt.id
                            ? "Voting..."
                            : isBattle
                            ? "Vote out →"
                            : "Tap to vote →"}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul
          className={`mt-3 grid gap-2.5 ${
            activeOptions.length > 6 ? "grid-cols-3" : "grid-cols-2"
          }`}
          aria-label="Movie choices"
        >
          {activeOptions.map((opt, idx) => {
            const pct =
              totalVotes > 0 ? Math.round((opt.vote_count / totalVotes) * 100) : 0;
            const isPicked = votedOptionId === opt.id;
            const isLeader =
              showResults && maxVotes > 0 && opt.vote_count === maxVotes;
            const posterUrl = getPosterDisplayUrl(
              opt.poster_path,
              opt.custom_poster_url,
              "w342"
            );

            return (
              <li key={opt.id}>
                <button
                  type="button"
                  onClick={() => handleVote(opt.id)}
                  disabled={!canVote}
                  className={`press-tactile hover-lift relative flex w-full flex-col overflow-hidden rounded-2xl border text-left transition-colors ${
                    isPicked
                      ? "animate-vote-pop border-coral-brand ring-2 ring-coral-brand/35"
                      : isLeader
                      ? isBattle
                        ? "border-danger ring-2 ring-danger/30"
                        : "border-amber-brand ring-2 ring-amber-brand/30"
                      : "border-surface-border-strong/50 bg-white"
                  } ${canVote ? "cursor-pointer" : "cursor-default"}`}
                >
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface-soft">
                    {posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={posterUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center justify-center p-2 text-center text-[0.875rem] font-extrabold text-white"
                        style={{
                          backgroundColor: idx % 2 === 0 ? "#7C3AED" : "#FF5E7E",
                        }}
                      >
                        {opt.title}
                      </div>
                    )}

                    {isLeader ? (
                      <span
                        className={`absolute top-1.5 left-1.5 rounded-full px-2 py-0.5 text-[0.625rem] font-extrabold shadow-sm ${
                          isBattle
                            ? "bg-danger text-white"
                            : "bg-amber-brand text-ink-primary"
                        }`}
                      >
                        {isBattle ? "At risk" : "★ Lead"}
                      </span>
                    ) : null}

                    {showResults ? (
                      <span className="absolute top-1.5 right-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[0.6875rem] font-extrabold text-ink-primary shadow-sm">
                        {pct}%
                      </span>
                    ) : null}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/88 via-black/45 to-transparent px-2 pt-5 pb-2">
                      <p className="line-clamp-2 text-[0.75rem] leading-[1.2] font-extrabold text-white">
                        {opt.title}
                      </p>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Elimination history timeline for Battles */}
      {isBattle && roundHistory.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-surface-border bg-surface-soft p-3">
          <p className="text-[0.75rem] font-extrabold text-ink-secondary">
            Already voted out
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {roundHistory.map((h) => (
              <li
                key={`hist-${h.round}-${h.eliminated_id}`}
                className="flex items-center justify-between gap-2 text-[0.8125rem]"
              >
                <span className="truncate font-bold text-ink-muted line-through">
                  R{h.round}: {h.eliminated_title}
                </span>
                <span className="shrink-0 rounded-full bg-danger-bg px-2 py-0.5 text-[0.6875rem] font-extrabold text-danger">
                  {h.votes} votes
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-[0.8125rem] font-semibold text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-col gap-2">
        {votedOptionId ? (
          <button
            type="button"
            onClick={handleSharePick}
            disabled={sharingPick}
            className={buttonClasses({
              variant: "primary",
              size: "md",
              fullWidth: true,
            })}
          >
            {sharingPick
              ? "Creating pick card…"
              : isBattle
              ? "Share my vote out card"
              : "Share my pick to Story"}
          </button>
        ) : null}
        {pickNote ? (
          <p
            role="status"
            aria-live="polite"
            className="animate-pop-badge text-center text-[0.8125rem] font-bold text-success"
          >
            {pickNote}
          </p>
        ) : null}
        <button
          type="button"
          onClick={handleCopy}
          className={buttonClasses({
            variant: "secondary",
            size: "md",
            fullWidth: true,
          })}
        >
          {copied ? "Poll link copied!" : "Share this link"}
        </button>
        <Link
          href={`/${username}`}
          className={buttonClasses({
            variant: votedOptionId ? "secondary" : "primary",
            size: "md",
            fullWidth: true,
          })}
        >
          Ask @{username} anonymously
        </Link>
        <Link
          href="/signup"
          className={buttonClasses({
            variant: "ghost",
            size: "md",
            fullWidth: true,
          })}
        >
          Make your own poll &amp; battle
        </Link>
      </div>
    </Card>
  );
}
