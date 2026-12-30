import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { MyLinkCard } from "@/components/MyLinkCard";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Questions — ${BRAND_NAME}`,
  description: "Generate questions, share draggable story cards, and manage all your live links.",
};

async function MyLinkLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const [
    { data: profile },
    { count: unreadCount },
    { data: questions },
    { data: games },
    { data: tierLists },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("username, prompt, paused, prompt_icon, prompt_image_url")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("hidden", false)
      .eq("read", false),
    supabase
      .from("questions")
      .select("id, slug, text, prompt_icon, prompt_image_url, is_active, is_primary, created_at")
      .eq("user_id", userId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("movie_games")
      .select("id, slug, title, mode, status, current_round")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("tier_lists")
      .select("id, slug, title, is_public")
      .eq("user_id", userId)
      .eq("is_public", true)
      .order("updated_at", { ascending: false })
      .limit(10),
  ]);

  if (!profile) {
    redirect("/signup?mode=login");
  }

  return (
    <>
      <AppTabs active="my-link" unreadCount={unreadCount ?? 0} />
      <MyLinkCard
        userId={userId}
        username={profile.username}
        initialPrompt={profile.prompt || DEFAULT_PROMPT}
        paused={Boolean(profile.paused)}
        initialPromptIcon={profile.prompt_icon}
        initialPromptImageUrl={profile.prompt_image_url}
        initialQuestions={questions || []}
        liveGames={games || []}
        liveTierLists={tierLists || []}
      />
    </>
  );
}

export default function MyLinkPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="my-link" />
              <Card padding="lg" className="text-center">
                <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                  Loading questions…
                </p>
              </Card>
            </>
          }
        >
          <MyLinkLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
