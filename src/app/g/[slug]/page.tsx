import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { MovieVoteClient, type PublicMovieOption } from "@/components/MovieVoteClient";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME } from "@/lib/brand";
import type { RoundHistoryEntry } from "@/lib/movie-games";
import { createClient } from "@/lib/supabase/server";

interface GamePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: GamePageProps): Promise<Metadata> {
  const { slug } = await params;
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9]{6,12}$/.test(clean)) {
    return {
      title: `Movie Vote — ${BRAND_NAME}`,
      description: "Vote anonymously on which option wins!",
    };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_public_movie_game", {
      p_slug: clean,
    });
    const game = (
      data as {
        ok?: boolean;
        game?: {
          title?: string;
          description?: string | null;
          username?: string;
          mode?: "poll" | "battle";
        };
      } | null
    )?.game;

    if (game?.title) {
      const kindLabel = game.mode === "battle" ? "Battle" : "Poll";
      const title = `${game.title} — ${kindLabel} on ${BRAND_NAME}`;
      const description =
        game.description?.trim() ||
        `Vote anonymously in @${game.username || "creator"}’s ${kindLabel.toLowerCase()} on ${BRAND_NAME}.`;
      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: "website",
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
        },
      };
    }
  } catch {
    // Fall back to generic metadata
  }

  return {
    title: `Movie Vote — ${BRAND_NAME}`,
    description: "Vote anonymously on which option wins!",
  };
}

async function GameLoader({ slugPromise }: { slugPromise: Promise<{ slug: string }> }) {
  const { slug } = await slugPromise;
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9]{6,12}$/.test(clean)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_movie_game", {
    p_slug: clean,
  });

  const payload = data as {
    ok?: boolean;
    game?: {
      slug: string;
      title: string;
      status: "active" | "closed";
      mode?: "poll" | "battle";
      current_round?: number;
      closes_at?: string | null;
      round_history?: RoundHistoryEntry[];
      winner_option_id?: string | null;
      category?: string | null;
      description?: string | null;
      show_results_before_vote?: boolean;
      username: string;
      prompt_icon: string | null;
      prompt_image_url: string | null;
      total_votes: number;
    };
    options?: PublicMovieOption[];
  } | null;

  if (error || !payload?.ok || !payload.game) {
    notFound();
  }

  return (
    <MovieVoteClient
      slug={payload.game.slug}
      title={payload.game.title}
      status={payload.game.status}
      mode={payload.game.mode || "poll"}
      currentRound={payload.game.current_round ?? 1}
      closesAt={payload.game.closes_at ?? null}
      roundHistory={payload.game.round_history ?? []}
      winnerOptionId={payload.game.winner_option_id ?? null}
      category={payload.game.category}
      description={payload.game.description}
      showResultsBeforeVote={Boolean(payload.game.show_results_before_vote)}
      username={payload.game.username}
      promptIcon={payload.game.prompt_icon}
      promptImageUrl={payload.game.prompt_image_url}
      initialTotal={payload.game.total_votes}
      initialOptions={payload.options || []}
    />
  );
}

export default function MovieGamePage({ params }: GamePageProps) {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col justify-between gap-5">
      <header className="flex items-center justify-center pt-1">
        <Link
          href="/"
          className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
          aria-label={`${BRAND_NAME} home`}
        >
          <BrandMark tone="light" size="md" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center">
        <Suspense
          fallback={
            <Card padding="lg" className="text-center">
              <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                Loading movie vote…
              </p>
              <SlowLoadHint />
            </Card>
          }
        >
          <GameLoader slugPromise={params} />
        </Suspense>
      </main>

      <LegalFooter extraLink={{ href: "/signup", label: "Create your own" }} />
    </div>
  );
}
