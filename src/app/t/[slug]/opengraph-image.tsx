import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/lib/brand";
import { getStoryTheme, type StoryThemeId } from "@/lib/story-card";
import { createClient } from "@/lib/supabase/server";
import { isRankingList, type TierRow } from "@/lib/tier-list";

export const alt = `Movie Tier & Ranking — ${BRAND_NAME}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const clean = slug.trim().toLowerCase();

  let title = "Tier List & Top Ranking";
  let subtitle = `Shareable board on ${BRAND_NAME}`;
  let badge = `${BRAND_NAME} · TIER LIST`;
  let theme = getStoryTheme("newyear");
  let previewLines: Array<{ tag: string; label: string; color: string }> = [];

  if (/^[a-z0-9]{6,12}$/.test(clean)) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.rpc("get_public_tier_list", {
        p_slug: clean,
      });
      const payload = data as {
        ok?: boolean;
        tier_list?: {
          title?: string;
          subtitle?: string | null;
          theme?: string;
          username?: string;
          tiers?: TierRow[];
        };
      } | null;

      if (payload?.ok && payload.tier_list?.title) {
        const list = payload.tier_list;
        theme = getStoryTheme((list.theme as StoryThemeId) || "newyear");
        const tiers = Array.isArray(list.tiers) ? list.tiers : [];
        const ranking = isRankingList(tiers);
        badge = ranking
          ? `${BRAND_NAME} · TOP RANKING`
          : `${BRAND_NAME} · TIER LIST`;
        title = (list.title || title).slice(0, 72);
        subtitle =
          list.subtitle?.trim().slice(0, 72) ||
          `Ranked by @${list.username || "creator"}`;

        if (ranking) {
          previewLines = (tiers[0]?.items || []).slice(0, 4).map((it, idx) => ({
            tag: `#${idx + 1}`,
            label: it.title.slice(0, 28),
            color:
              idx === 0
                ? "#F5C451"
                : idx === 1
                ? "#E2E8F0"
                : idx === 2
                ? "#FB923C"
                : "#D9D0E8",
          }));
        } else {
          previewLines = tiers
            .filter((r) => r.items?.length > 0)
            .slice(0, 4)
            .map((r) => ({
              tag: r.label.slice(0, 3),
              label: r.items
                .slice(0, 3)
                .map((i) => i.title)
                .join(" · ")
                .slice(0, 34),
              color: r.color || "#F5C451",
            }));
        }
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
          background: theme.isTransparent
            ? "linear-gradient(155deg, #7C3AED 0%, #FF5E7E 55%, #FFB443 100%)"
            : theme.previewCss,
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
            backgroundColor: "rgba(24, 17, 38, 0.88)",
            borderRadius: 36,
            padding: "40px 56px",
            width: 1020,
            border: "2px solid rgba(255,255,255,0.18)",
          }}
        >
          <div
            style={{
              display: "flex",
              backgroundColor: theme.accentPillBg ?? "#FFFFFF",
              color: "#181126",
              borderRadius: 999,
              padding: "9px 24px",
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
              marginTop: 22,
              fontSize: title.length > 36 ? 44 : 54,
              fontWeight: 800,
              color: "#FFFFFF",
              textAlign: "center",
              lineHeight: 1.15,
            }}
          >
            {title}
          </div>

          {previewLines.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 22,
                width: 820,
              }}
            >
              {previewLines.map((row, i) => (
                <div
                  key={`${row.tag}-${i}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    backgroundColor: "rgba(255,255,255,0.12)",
                    borderRadius: 16,
                    padding: "10px 18px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: row.color,
                      color: "#181126",
                      borderRadius: 10,
                      padding: "4px 14px",
                      fontSize: 22,
                      fontWeight: 800,
                      minWidth: 64,
                    }}
                  >
                    {row.tag}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      color: "#FFFFFF",
                      fontSize: 24,
                      fontWeight: 700,
                    }}
                  >
                    {row.label}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div
            style={{
              display: "flex",
              marginTop: 22,
              fontSize: 24,
              fontWeight: 600,
              color: "rgba(255,255,255,0.82)",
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
