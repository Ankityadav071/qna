import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { QueryErrorCard } from "@/components/QueryErrorCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { TierListBuilder } from "@/components/TierListBuilder";
import { BRAND_NAME } from "@/lib/brand";
import type { StoryThemeId } from "@/lib/story-card";
import type { OwnedTierList, TierMovieItem, TierRow } from "@/lib/tier-list";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Tier Lists — ${BRAND_NAME}`,
  description: "Rank your 2026 Movies of the Year in custom S/A/B/C/D tiers with live sync and Story cards.",
};

async function TiersLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const [
    { data: profile, error: profileErr },
    { count: unreadCount, error: unreadErr },
    { data: rows, error: rowsErr },
  ] = await Promise.all([
    supabase.from("users").select("username").eq("id", userId).maybeSingle(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("hidden", false)
      .eq("read", false),
    supabase
      .from("tier_lists")
      .select(
        "id, slug, title, subtitle, is_public, theme, tiers, unranked, updated_at, created_at"
      )
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(20),
  ]);

  if (profileErr) {
    console.error("[tiers] failed to load user profile:", profileErr.code, profileErr.message);
    return (
      <>
        <AppTabs active="tiers" />
        <QueryErrorCard
          title="Couldn’t load your tier lists"
          message="We couldn’t verify your account right now. Please try again."
        />
      </>
    );
  }

  if (unreadErr) {
    console.error("[tiers] failed to load unread count:", unreadErr.code, unreadErr.message);
  }

  if (!profile) {
    redirect("/signup?mode=login");
  }

  if (rowsErr) {
    console.error("[tiers] failed to load tier_lists:", rowsErr.code, rowsErr.message);
    return (
      <>
        <AppTabs active="tiers" unreadCount={unreadCount ?? 0} />
        <QueryErrorCard
          title="Couldn’t load your tier lists"
          message="Your saved tier lists couldn’t be loaded right now. Please retry."
        />
      </>
    );
  }

  const lists: OwnedTierList[] = (rows || []).map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle ?? null,
    is_public: Boolean(r.is_public),
    theme: (r.theme as StoryThemeId) || "newyear",
    tiers: Array.isArray(r.tiers) ? (r.tiers as TierRow[]) : [],
    unranked: Array.isArray(r.unranked) ? (r.unranked as TierMovieItem[]) : [],
    updated_at: r.updated_at,
    created_at: r.created_at,
  }));

  return (
    <>
      <AppTabs active="tiers" unreadCount={unreadCount ?? 0} />
      <TierListBuilder
        userId={userId}
        username={profile.username}
        initialLists={lists}
      />
    </>
  );
}

export default function TiersPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="tiers" />
              <Card padding="lg" className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 motion-safe:animate-pulse">
                  <div className="h-11 w-full rounded-full bg-surface-soft" />
                  <div className="h-24 w-full rounded-2xl bg-surface-soft" />
                  <div className="h-24 w-full rounded-2xl bg-surface-soft" />
                </div>
                <SlowLoadHint />
              </Card>
            </>
          }
        >
          <TiersLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
