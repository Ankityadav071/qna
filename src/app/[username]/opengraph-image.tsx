import { ImageResponse } from "next/og";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { isValidUsername, normalizeUsername } from "@/lib/validation";

export const alt = `Ask & Vote on ${BRAND_NAME}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const clean = normalizeUsername(username);

  let prompt = DEFAULT_PROMPT;
  let stats = `Anonymous messages · No account needed`;

  if (isValidUsername(clean)) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.rpc("get_public_hub", {
        p_username: clean,
      });
      const payload = data as {
        ok?: boolean;
        profile?: { prompt?: string };
        questions?: unknown[];
        games?: unknown[];
        tier_lists?: unknown[];
      } | null;

      if (payload?.ok && payload.profile?.prompt) {
        prompt = payload.profile.prompt.slice(0, 96);
        const parts: string[] = [];
        const gCount = payload.games?.length || 0;
        const tCount = payload.tier_lists?.length || 0;
        if (gCount > 0) parts.push(`${gCount} live ${gCount === 1 ? "poll" : "polls"}`);
        if (tCount > 0) parts.push(`${tCount} ${tCount === 1 ? "list" : "lists"}`);
        parts.push("Anonymous Q&A");
        stats = parts.join(" · ");
      }
    } catch {
      // Fall back cleanly
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(155deg, #7C3AED 0%, #FF5E7E 55%, #FFB443 100%)",
          padding: 44,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FFFFFF",
            borderRadius: 36,
            padding: "46px 60px",
            width: 980,
            boxShadow: "0 24px 60px rgba(24, 17, 38, 0.25)",
          }}
        >
          <div
            style={{
              display: "flex",
              color: "#6D28D9",
              fontSize: 34,
              fontWeight: 800,
            }}
          >
            @{clean || "creator"}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 22,
              fontSize: prompt.length > 52 ? 44 : 52,
              fontWeight: 800,
              color: "#181126",
              textAlign: "center",
              lineHeight: 1.18,
            }}
          >
            {prompt}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 30,
              backgroundColor: "#181126",
              color: "#FFFFFF",
              borderRadius: 999,
              padding: "12px 28px",
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            {stats}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
