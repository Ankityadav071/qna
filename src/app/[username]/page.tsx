import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SendMessageCard } from "@/components/SendMessageCard";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { isValidUsername, normalizeUsername } from "@/lib/validation";

interface SendPageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: SendPageProps): Promise<Metadata> {
  const { username } = await params;
  const clean = normalizeUsername(username);
  return {
    title: `Send an anonymous note to @${clean} — ${BRAND_NAME}`,
    description: `Drop an anonymous message for @${clean}. No account needed.`,
  };
}

async function SendLoader({ usernamePromise }: { usernamePromise: Promise<{ username: string }> }) {
  const { username: raw } = await usernamePromise;
  const clean = normalizeUsername(raw);

  if (!isValidUsername(clean)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_profile", {
    p_username: clean,
  });

  const profile = Array.isArray(data) ? data[0] : null;
  if (error || !profile) {
    notFound();
  }

  return (
    <SendMessageCard
      username={profile.username}
      prompt={profile.prompt || DEFAULT_PROMPT}
      paused={Boolean(profile.paused)}
      promptIcon={profile.prompt_icon}
      promptImageUrl={profile.prompt_image_url}
    />
  );
}

export default function SendPage({ params }: SendPageProps) {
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
            </Card>
          }
        >
          <SendLoader usernamePromise={params} />
        </Suspense>
      </main>

      <LegalFooter extraLink={{ href: "/signup", label: "Get your own link" }} />
    </div>
  );
}
