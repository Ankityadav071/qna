"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { PromptBadge } from "@/components/PromptBadge";
import { getGameCategory, getPosterDisplayUrl } from "@/lib/movie-games";

export interface PublicMovieOption {
  id: string;
  title: string;
  year: string | null;
  poster_path: string | null;
  custom_poster_url?: string | null;
  vote_count: number;
}

interface MovieVoteClientProps {
  slug: string;
  title: string;
  status: "active" | "closed";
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
  status,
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
  const [totalVotes, setTotalVotes] = useState(initialTotal);
  const [votedOptionId, setVotedOptionId] = useState<string | null>(null);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const hasPosters = options.some(
    (o) => Boolean(o.custom_poster_url || o.poster_path)
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">(
    hasPosters ? "grid" : "list"
  );

  const hasVoted = votedOptionId !== null || alreadyVoted;
  const showResults = status === "closed" || hasVoted || showResultsBeforeVote;
  const canVote = status === "active" && !hasVoted && submittingId === null;
  const maxVotes = Math.max(0, ...options.map((o) => o.vote_count));
  const categoryMeta = getGameCategory(category);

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
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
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
          <p className="text-[0.75rem] font-extrabold text-violet-deep">
            {categoryMeta.emoji} {categoryMeta.label} · @{username}
          </p>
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

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[0.8125rem] font-semibold text-ink-secondary">
          {status === "closed"
            ? `Closed · ${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`
            : hasVoted
            ? alreadyVoted
              ? "Already voted · live results"
              : "Vote counted!"
            : `${options.length} picks · tap to vote`}
        </p>

        <div
          className="inline-flex rounded-full bg-surface-soft p-0.5"
          role="group"
          aria-label="View layout"
        >
          {(["grid", "list"] as const).map((m) => (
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

      {viewMode === "grid" ? (
        <ul
          className={`mt-3 grid gap-2.5 ${
            options.length > 6 ? "grid-cols-3" : "grid-cols-2"
          }`}
          aria-label="Movie choices"
        >
          {options.map((opt, idx) => {
            const pct =
              totalVotes > 0 ? Math.round((opt.vote_count / totalVotes) * 100) : 0;
            const isPicked = votedOptionId === opt.id;
            const isLeader = showResults && maxVotes > 0 && opt.vote_count === maxVotes;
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
                      ? "border-amber-brand ring-2 ring-amber-brand/30"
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
                      <span className="absolute top-1.5 left-1.5 rounded-full bg-amber-brand px-2 py-0.5 text-[0.625rem] font-extrabold text-ink-primary shadow-sm">
                        ★ Lead
                      </span>
                    ) : null}

                    {showResults ? (
                      <span
                        className={`absolute top-1.5 right-1.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-extrabold shadow-sm ${
                          isPicked
                            ? "bg-coral-brand text-ink-primary"
                            : "bg-white/95 text-ink-primary"
                        }`}
                      >
                        {pct}%
                      </span>
                    ) : null}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/88 via-black/45 to-transparent px-2 pt-5 pb-2">
                      <p className="line-clamp-2 text-[0.75rem] leading-[1.2] font-extrabold text-white">
                        {opt.title}
                      </p>
                      {opt.year ? (
                        <p className="text-[0.625rem] font-semibold text-white/80">
                          {opt.year}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {showResults ? (
                    <div className="h-1.5 w-full bg-surface-soft">
                      <div
                        className={`vote-bar-fill h-full ${
                          isPicked ? "bg-coral-brand" : "bg-violet-brand"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5" aria-label="Movie choices">
          {options.map((opt, idx) => {
            const pct =
              totalVotes > 0 ? Math.round((opt.vote_count / totalVotes) * 100) : 0;
            const isPicked = votedOptionId === opt.id;
            const isLeader = showResults && maxVotes > 0 && opt.vote_count === maxVotes;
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
                  className={`press-tactile hover-lift relative w-full overflow-hidden rounded-2xl border p-2.5 text-left transition-colors ${
                    isPicked
                      ? "animate-vote-pop border-coral-brand bg-surface-soft ring-2 ring-coral-brand/30"
                      : isLeader
                      ? "border-amber-brand bg-surface-tint"
                      : "border-surface-border-strong/50 bg-white hover:bg-surface-soft/75"
                  } ${canVote ? "cursor-pointer" : "cursor-default"}`}
                >
                  <div className="relative z-10 flex items-center gap-3">
                    {posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={posterUrl}
                        alt=""
                        loading="lazy"
                        width={44}
                        height={66}
                        className="h-[66px] w-[44px] shrink-0 rounded-xl border border-black/10 object-cover"
                      />
                    ) : (
                      <span
                        className="inline-flex h-[66px] w-[44px] shrink-0 items-center justify-center rounded-xl text-[1rem] font-extrabold text-white"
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
                        <span className="text-[0.9375rem] leading-[1.25] font-extrabold text-ink-primary">
                          {opt.title}
                        </span>
                        {showResults ? (
                          <span className="shrink-0 text-[0.875rem] font-extrabold text-violet-deep">
                            {pct}%
                          </span>
                        ) : null}
                      </div>
                      {opt.year ? (
                        <p className="text-[0.75rem] font-semibold text-ink-muted">
                          {opt.year}
                        </p>
                      ) : null}
                      {showResults ? (
                        <>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-soft">
                            <div
                              className={`vote-bar-fill h-full rounded-full ${
                                isPicked ? "bg-coral-brand" : "bg-violet-brand"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[0.6875rem] font-semibold text-ink-muted">
                            {opt.vote_count} {opt.vote_count === 1 ? "vote" : "votes"}
                            {isPicked ? " · Your pick" : isLeader ? " · Leading" : ""}
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-[0.75rem] font-extrabold text-violet-deep">
                          {submittingId === opt.id ? "Voting..." : "Tap to vote →"}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <p role="alert" className="mt-3 text-[0.8125rem] font-semibold text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className={buttonClasses({
            variant: "secondary",
            size: "md",
            fullWidth: true,
          })}
        >
          {copied ? "Poll link copied!" : "Share this poll"}
        </button>
        <Link
          href={`/${username}`}
          className={buttonClasses({
            variant: "primary",
            size: "md",
            fullWidth: true,
          })}
        >
          Send @{username} an anon note
        </Link>
        <Link
          href="/signup"
          className={buttonClasses({
            variant: "ghost",
            size: "md",
            fullWidth: true,
          })}
        >
          Make your own poll &amp; link
        </Link>
      </div>
    </Card>
  );
}
