import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SetupCard } from "@/components/SetupCard";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Set your question — ${BRAND_NAME}`,
  description: "Choose a custom question and icon or upload an image for your anonymous message link.",
};

async function SetupLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("username, prompt, prompt_icon, prompt_image_url")
    .eq("id", userId)
    .maybeSingle();

  if (!profile) {
    redirect("/signup?mode=login");
  }

  return (
    <SetupCard
      userId={userId}
      username={profile.username}
      initialPrompt={profile.prompt || DEFAULT_PROMPT}
      initialPromptIcon={profile.prompt_icon}
      initialPromptImageUrl={profile.prompt_image_url}
    />
  );
}

export default function SetupPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <header className="flex items-center justify-center pt-1">
        <Link
          href="/my-link"
          className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
          aria-label={`${BRAND_NAME} home`}
        >
          <BrandMark tone="light" size="md" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center pb-2">
        <Suspense
          fallback={
            <Card padding="lg" className="text-center">
              <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                Loading setup…
              </p>
            </Card>
          }
        >
          <SetupLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
