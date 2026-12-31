import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SendMessageCard } from "@/components/SendMessageCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { isValidUsername, normalizeUsername } from "@/lib/validation";

interface SendPageProps {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ q?: string }>;
}

export async function generateMetadata({
  params,
}: SendPageProps): Promise<Metadata> {
  const { username } = await params;
  const clean = normalizeUsername(username);
  const title = `@${clean} — Ask & Vote on ${BRAND_NAME}`;
  const description = `Send an anonymous note, vote in movie battles, or view @${clean}’s tier lists.`;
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

interface HubQuestion {
  id: string;
  slug: string;
  text: string;
  prompt_icon: string | null;
  prompt_image_url: string | null;
  is_primary: boolean;
}

interface HubGame {
  slug: string;
  title: string;
  mode: string;
  category: string;
  current_round: number;
  closes_at: string | null;
}

interface HubTier {
  slug: string;
  title: string;
  subtitle: string | null;
  theme: string;
}

async function SendLoader({
  usernamePromise,
  searchParamsPromise,
}: {
  usernamePromise: Promise<{ username: string }>;
  searchParamsPromise: Promise<{ q?: string }>;
}) {
  const [{ username: raw }, searchParams] = await Promise.all([
    usernamePromise,
    searchParamsPromise,
  ]);
  const clean = normalizeUsername(raw);
  const qSlug = (searchParams?.q || "").trim().toLowerCase();

  if (!isValidUsername(clean)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_hub", {
    p_username: clean,
  });

  const payload = data as {
    ok?: boolean;
    profile?: {
      username: string;
      prompt: string;
      paused: boolean;
      prompt_icon: string | null;
      prompt_image_url: string | null;
    };
    questions?: HubQuestion[];
    games?: HubGame[];
    tier_lists?: HubTier[];
  } | null;

  if (error || !payload?.ok || !payload.profile) {
    notFound();
  }

  const profile = payload.profile;
  const questions = payload.questions || [];
  const games = payload.games || [];
  const tierLists = payload.tier_lists || [];

  const activeQuestion =
    (qSlug ? questions.find((q) => q.slug === qSlug) : null) ||
    questions.find((q) => q.is_primary) ||
    questions[0] ||
    null;

  const otherQuestions = activeQuestion
    ? questions.filter((q) => q.id !== activeQuestion.id)
    : [];

  return (
    <div className="flex flex-col gap-4">
      <SendMessageCard
        username={profile.username}
        prompt={activeQuestion?.text || profile.prompt || DEFAULT_PROMPT}
        paused={Boolean(profile.paused)}
        promptIcon={activeQuestion?.prompt_icon || profile.prompt_icon}
        promptImageUrl={activeQuestion?.prompt_image_url ?? profile.prompt_image_url}
        questionId={activeQuestion?.id ?? null}
      />

      {otherQuestions.length > 0 ? (
        <Card as="section" padding="md">
          <h2 className="text-[0.875rem] font-extrabold text-violet-deep">
            More live questions
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {otherQuestions.map((q) => (
              <li key={q.id}>
                <Link
                  href={`/${profile.username}?q=${q.slug}`}
                  className="press-tactile flex items-center justify-between gap-2 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-left hover:bg-[#eee8f9]"
                >
                  <span className="line-clamp-2 text-[0.875rem] font-bold text-ink-primary">
                    {q.text}
                  </span>
                  <span className="shrink-0 text-[0.75rem] font-extrabold text-violet-deep">
                    Ask →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {games.length > 0 || tierLists.length > 0 ? (
        <Card as="section" padding="md">
          <h2 className="text-[0.875rem] font-extrabold text-violet-deep">
            Live votes &amp; rankings
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {games.map((g) => (
              <li key={g.slug}>
                <Link
                  href={`/g/${g.slug}`}
                  className="press-tactile flex items-center justify-between gap-2 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-left hover:bg-[#eee8f9]"
                >
                  <div className="min-w-0">
                    <p className="text-[0.6875rem] font-extrabold text-coral-brand">
                      {g.mode === "battle"
                        ? `⚔️ Elimination Battle · R${g.current_round}`
                        : "🎬 Movie Vote"}
                    </p>
                    <p className="truncate text-[0.875rem] font-extrabold text-ink-primary">
                      {g.title}
                    </p>
                  </div>
                  <span className="shrink-0 text-[0.75rem] font-extrabold text-violet-deep">
                    Vote →
                  </span>
                </Link>
              </li>
            ))}
            {tierLists.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/t/${t.slug}`}
                  className="press-tactile flex items-center justify-between gap-2 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-left hover:bg-[#eee8f9]"
                >
                  <div className="min-w-0">
                    <p className="text-[0.6875rem] font-extrabold text-violet-deep">
                      🏆 Tier List
                    </p>
                    <p className="truncate text-[0.875rem] font-extrabold text-ink-primary">
                      {t.title}
                    </p>
                  </div>
                  <span className="shrink-0 text-[0.75rem] font-extrabold text-violet-deep">
                    View →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

export default function SendPage({ params, searchParams }: SendPageProps) {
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
                Loading prompt…
              </p>
              <SlowLoadHint />
            </Card>
          }
        >
          <SendLoader
            usernamePromise={params}
            searchParamsPromise={searchParams}
          />
        </Suspense>
      </main>

      <LegalFooter extraLink={{ href: "/signup", label: "Get your own link" }} />
    </div>
  );
}
