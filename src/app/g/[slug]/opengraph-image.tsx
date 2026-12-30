import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const alt = `Movie Poll & Battle — ${BRAND_NAME}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const clean = slug.trim().toLowerCase();

  let title = "Vote now on QNA";
  let subtitle = "Anonymous poll · No account needed";
  let badge = `${BRAND_NAME} · POLL`;
  let optionTitles: string[] = [];

  if (/^[a-z0-9]{6,12}$/.test(clean)) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.rpc("get_public_movie_game", {
        p_slug: clean,
      });
      const payload = data as {
        ok?: boolean;
        game?: {
          title?: string;
          username?: string;
          mode?: "poll" | "battle";
          current_round?: number;
          total_votes?: number;
        };
        options?: Array<{ title?: string; eliminated_in_round?: number | null }>;
      } | null;

      if (payload?.ok && payload.game?.title) {
        title = payload.game.title.slice(0, 80);
        const isBattle = payload.game.mode === "battle";
        badge = isBattle
          ? `${BRAND_NAME} · BATTLE R${payload.game.current_round || 1}`
          : `${BRAND_NAME} · LIVE POLL`;
        const votes = payload.game.total_votes ?? 0;
        subtitle = `@${payload.game.username || "creator"} · ${
          votes > 0 ? `${votes} ${votes === 1 ? "vote" : "votes"} · ` : ""
        }Vote anonymously`;
        optionTitles = (payload.options || [])
          .filter((o) => !o.eliminated_in_round && o.title)
          .slice(0, 4)
          .map((o) => String(o.title).slice(0, 26));
      }
    } catch {
      // Render clean fallback OG card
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
            padding: "44px 56px",
            width: 1020,
            boxShadow: "0 24px 60px rgba(24, 17, 38, 0.25)",
          }}
        >
          <div
            style={{
              display: "flex",
              backgroundColor: "#181126",
              color: "#FFFFFF",
              borderRadius: 999,
              padding: "10px 24px",
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            {badge}
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 24,
              fontSize: title.length > 42 ? 46 : 56,
              fontWeight: 800,
              color: "#181126",
              textAlign: "center",
              lineHeight: 1.15,
            }}
          >
            {title}
          </div>

          {optionTitles.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 14,
                marginTop: 28,
                maxWidth: 900,
              }}
            >
              {optionTitles.map((opt, idx) => (
                <div
                  key={`${opt}-${idx}`}
                  style={{
                    display: "flex",
                    backgroundColor: "#F7F4FC",
                    border: "2px solid #D9D0E8",
                    borderRadius: 18,
                    padding: "12px 24px",
                    fontSize: 24,
                    fontWeight: 800,
                    color: "#181126",
                  }}
                >
                  {opt}
                </div>
              ))}
            </div>
          ) : null}

          <div
            style={{
              display: "flex",
              marginTop: 26,
              fontSize: 26,
              fontWeight: 700,
              color: "#6D28D9",
            }}
          >
            {subtitle}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
