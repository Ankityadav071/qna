"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { PromptBadge } from "@/components/PromptBadge";

export interface PublicMovieOption {
  id: string;
  title: string;
  year: string | null;
  poster_path: string | null;
  vote_count: number;
}

interface MovieVoteClientProps {
  slug: string;
  title: string;
  status: "active" | "closed";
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
  const [error, setError] = useState("");

  const showResults = status === "closed" || votedOptionId !== null || alreadyVoted;

  async function handleVote(optionId: string) {
    if (status !== "active" || submittingId || votedOptionId || alreadyVoted) return;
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
            Movie Vote · @{username}
          </p>
          <h1 className="mt-0.5 text-[1.3125rem] leading-[1.2] font-extrabold text-ink-primary">
            {title}
          </h1>
        </div>
      </div>

      <p className="mt-3 text-[0.875rem] font-medium text-ink-secondary">
        {status === "closed"
          ? `Poll closed · ${totalVotes} total ${totalVotes === 1 ? "vote" : "votes"}`
          : showResults
          ? alreadyVoted
            ? "You already voted on this poll — here are live results."
            : "Vote counted! Here are the live results."
          : "Tap a movie to cast your anonymous vote."}
      </p>

      <ul className="mt-4 flex flex-col gap-3" aria-label="Movie choices">
        {options.map((opt, idx) => {
          const pct = totalVotes > 0 ? Math.round((opt.vote_count / totalVotes) * 100) : 0;
          const isPicked = votedOptionId === opt.id;
          return (
            <li key={opt.id}>
              <button
                type="button"
                onClick={() => handleVote(opt.id)}
                disabled={showResults || submittingId !== null}
                className={`press-tactile hover-lift relative w-full overflow-hidden rounded-2xl border p-3 text-left transition-colors ${
                  isPicked
                    ? "animate-vote-pop border-violet-brand bg-surface-soft ring-2 ring-violet-brand/25"
                    : "border-surface-border-strong/60 bg-white hover:bg-surface-soft/75"
                } ${showResults ? "cursor-default" : "cursor-pointer"}`}
              >
                <div className="relative z-10 flex items-center gap-3">
                  {opt.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w185${opt.poster_path}`}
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
                        <span className="shrink-0 text-[0.9375rem] font-extrabold text-violet-deep">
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
                              isPicked ? "bg-coral-brand" : "bg-violet-brand"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[0.75rem] font-semibold text-ink-muted">
                          {opt.vote_count} {opt.vote_count === 1 ? "vote" : "votes"}
                          {isPicked ? " · Your pick" : ""}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-[0.75rem] font-extrabold text-violet-deep">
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

      {error ? (
        <p role="alert" className="mt-3 text-[0.8125rem] font-semibold text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-2">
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
            variant: "secondary",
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
