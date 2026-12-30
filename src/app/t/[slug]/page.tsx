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
import { BRAND_NAME } from "@/lib/brand";
import { getPosterDisplayUrl } from "@/lib/movie-games";
import { getStoryTheme, type StoryThemeId } from "@/lib/story-card";
import type { TierRow } from "@/lib/tier-list";
import { createClient } from "@/lib/supabase/server";

interface TierPageProps {
  params: Promise<{ slug: string }>;
}

export const metadata: Metadata = {
  title: `Movie Tier List — ${BRAND_NAME}`,
  description: "Check out this Movies of the Year tier ranking on QNA.",
};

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
  const theme = getStoryTheme((list.theme as StoryThemeId) || "newyear");
  const isDark = theme.id === "newyear" || theme.id === "midnight";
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
            backgroundColor: theme.id === "newyear" ? "#F5C451" : "#FFFFFF",
          }}
        >
          🏆 Tier List · {totalMovies} ranked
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
          Ranked by @{list.username}
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-1.5 rounded-2xl bg-slate-900 p-2">
        {tiers.map((row) => (
          <div
            key={row.id}
            className="flex min-h-[70px] items-stretch overflow-hidden rounded-xl bg-slate-800"
          >
            <div
              className="flex w-12 shrink-0 items-center justify-center px-1 text-center text-[0.875rem] font-extrabold text-ink-primary"
              style={{ backgroundColor: row.color }}
            >
              {row.label}
            </div>
            <div className="flex flex-1 flex-wrap items-center gap-1.5 p-1.5">
              {row.items.length === 0 ? (
                <span className="px-1 text-[0.6875rem] font-semibold text-slate-500">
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
                      className="h-[62px] w-[42px] shrink-0 overflow-hidden rounded-md border border-white/20 bg-slate-700"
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
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <CopyLinkButton label="Share this tier list" copiedLabel="Tier link copied!" />
        <Link
          href={`/${list.username}`}
          className={buttonClasses({
            variant: "primary",
            size: "md",
            fullWidth: true,
          })}
        >
          Ask @{list.username} about these picks
        </Link>
        <Link
          href="/signup"
          className={buttonClasses({
            variant: "ghost",
            size: "md",
            fullWidth: true,
          })}
        >
          Make your own 2026 Tier List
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
                Loading tier list…
              </p>
            </Card>
          }
        >
          <PublicTierLoader slugPromise={params} />
        </Suspense>
      </main>

      <LegalFooter extraLink={{ href: "/signup", label: "Create your own" }} />
    </div>
  );
}
