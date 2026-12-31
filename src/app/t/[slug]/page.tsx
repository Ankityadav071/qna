import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { LegalFooter } from "@/components/LegalFooter";
import { PromptBadge } from "@/components/PromptBadge";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME } from "@/lib/brand";
import { getPosterDisplayUrl } from "@/lib/movie-games";
import { getStoryTheme, type StoryThemeId } from "@/lib/story-card";
import { isRankingList, type TierRow } from "@/lib/tier-list";
import { createClient } from "@/lib/supabase/server";

interface TierPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: TierPageProps): Promise<Metadata> {
  const { slug } = await params;
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9]{6,12}$/.test(clean)) {
    return {
      title: `Movie Tier & Ranking — ${BRAND_NAME}`,
      description: "Check out this shareable movie tier list or ranking on QNA.",
    };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_public_tier_list", {
      p_slug: clean,
    });
    const list = (
      data as {
        ok?: boolean;
        tier_list?: {
          title?: string;
          subtitle?: string | null;
          username?: string;
          tiers?: TierRow[];
        };
      } | null
    )?.tier_list;

    if (list?.title) {
      const ranking = Array.isArray(list.tiers) && isRankingList(list.tiers);
      const label = ranking ? "Top Ranking" : "Tier List";
      const title = `${list.title} — ${label} on ${BRAND_NAME}`;
      const description =
        list.subtitle?.trim() ||
        `Check out @${list.username || "creator"}’s ${label.toLowerCase()} on ${BRAND_NAME}.`;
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
    title: `Movie Tier & Ranking — ${BRAND_NAME}`,
    description: "Check out this shareable movie tier list or ranking on QNA.",
  };
}

async function PublicTierLoader({
  slugPromise,
}: {
  slugPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await slugPromise;
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9]{6,12}$/.test(clean)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_tier_list", {
    p_slug: clean,
  });

  const payload = data as {
    ok?: boolean;
    tier_list?: {
      slug: string;
      title: string;
      subtitle: string | null;
      theme: string;
      tiers: TierRow[];
      username: string;
      prompt_icon: string | null;
      prompt_image_url: string | null;
    };
  } | null;

  if (error || !payload?.ok || !payload.tier_list) {
    notFound();
  }

  const list = payload.tier_list;
  const tiers = Array.isArray(list.tiers) ? list.tiers : [];
  const rankingMode = isRankingList(tiers);
  const theme = getStoryTheme((list.theme as StoryThemeId) || "newyear");
  const isDark = theme.isDark;
  const totalMovies = tiers.reduce((s, r) => s + (r.items?.length || 0), 0);

  return (
    <Card
      as="section"
      padding="lg"
      className="animate-hero-rise border border-white/25"
    >
      <div
        className="-mx-6 -mt-6 mb-4 rounded-t-[24px] px-6 pt-5 pb-4 text-center"
        style={{ background: theme.previewCss }}
      >
        <span
          className="inline-flex items-center rounded-full px-3 py-0.5 text-[0.6875rem] font-extrabold text-ink-primary shadow-xs"
          style={{
            backgroundColor: theme.accentPillBg ?? "#FFFFFF",
          }}
        >
          {rankingMode ? "🏅 Top Ranking" : "🏆 Tier List"} · {totalMovies} movies
        </span>
        <h1
          className="mt-2 text-[1.3125rem] leading-[1.2] font-extrabold"
          style={{ color: isDark ? "#FFFFFF" : "#181126" }}
        >
          {list.title}
        </h1>
        {list.subtitle ? (
          <p
            className="mt-1 text-[0.8125rem] font-semibold"
            style={{ color: theme.footerInk }}
          >
            {list.subtitle}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5">
        <PromptBadge
          icon={list.prompt_icon}
          imageUrl={list.prompt_image_url}
          size="sm"
        />
        <span className="text-[0.8125rem] font-extrabold text-violet-deep">
          By @{list.username}
        </span>
      </div>

      {/* Live themed board */}
      <div
        className="mt-3 rounded-2xl p-2"
        style={{ background: theme.previewCss }}
      >
        <div className="flex flex-col gap-1.5 rounded-xl bg-black/55 p-1.5">
          {rankingMode ? (
            (tiers[0]?.items || []).length === 0 ? (
              <p className="py-6 text-center text-[0.8125rem] font-semibold text-white/75">
                No movies ranked yet.
              </p>
            ) : (
              (tiers[0]?.items || []).map((item, idx) => {
                const pUrl = getPosterDisplayUrl(
                  item.poster_path,
                  item.custom_poster_url,
                  "w185"
                );
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-2.5 rounded-xl bg-white/10 p-2"
                  >
                    <span
                      className="inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-lg text-[0.75rem] font-extrabold"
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
                        alt={item.title}
                        loading="lazy"
                        className="h-12 w-8 shrink-0 rounded-md object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.875rem] font-extrabold text-white">
                        {item.title}
                      </p>
                      {item.year ? (
                        <p className="text-[0.6875rem] font-semibold text-white/70">
                          {item.year}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )
          ) : (
            tiers.map((row) => (
              <div
                key={row.id}
                className="flex min-h-[70px] items-stretch overflow-hidden rounded-xl bg-white/10"
              >
                <div
                  className="flex w-12 shrink-0 items-center justify-center px-1 text-center text-[0.875rem] font-extrabold text-ink-primary"
                  style={{ backgroundColor: row.color }}
                >
                  {row.label}
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-1.5 p-1.5">
                  {row.items.length === 0 ? (
                    <span className="px-1 text-[0.6875rem] font-semibold text-white/55">
                      —
                    </span>
                  ) : (
                    row.items.map((item) => {
                      const pUrl = getPosterDisplayUrl(
                        item.poster_path,
                        item.custom_poster_url,
                        "w185"
                      );
                      return (
                        <div
                          key={item.id}
                          title={item.title}
                          className="h-[62px] w-[42px] shrink-0 overflow-hidden rounded-md border border-white/25 bg-slate-700"
                        >
                          {pUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={pUrl}
                              alt={item.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center p-0.5 text-center text-[0.4375rem] font-bold text-white">
                              {item.title.slice(0, 12)}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Share & Create Your Own ONLY (no question / no report) */}
      <div className="mt-5 flex flex-col gap-2">
        <CopyLinkButton
          label={rankingMode ? "Share this ranking" : "Share this tier list"}
          copiedLabel="Link copied!"
          shareTitle={list.title}
        />
        <Link
          href="/tiers"
          className={buttonClasses({
            variant: "primary",
            size: "md",
            fullWidth: true,
          })}
        >
          {rankingMode ? "Create your own Ranking" : "Create your own Tier List"}
        </Link>
      </div>
    </Card>
  );
}

export default function PublicTierPage({ params }: TierPageProps) {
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
                Loading…
              </p>
              <SlowLoadHint />
            </Card>
          }
        >
          <PublicTierLoader slugPromise={params} />
        </Suspense>
      </main>

      <LegalFooter extraLink={{ href: "/tiers", label: "Create your own" }} />
    </div>
  );
}
