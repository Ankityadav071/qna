import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/lib/brand";

export const alt = `${BRAND_NAME} — Anonymous Q&A, Polls, Party Games & Movie Rankings`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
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
          padding: 48,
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
            padding: "46px 64px",
            width: 980,
            boxShadow: "0 24px 60px rgba(24, 17, 38, 0.25)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              backgroundColor: "#F7F4FC",
              borderRadius: 999,
              padding: "10px 24px",
              color: "#6D28D9",
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            {BRAND_NAME} · 18+
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 26,
              fontSize: 58,
              fontWeight: 800,
              color: "#181126",
              textAlign: "center",
              lineHeight: 1.12,
            }}
          >
            Honest notes from your friends.
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontSize: 28,
              fontWeight: 600,
              color: "#4A3F5C",
              textAlign: "center",
            }}
          >
            Anonymous Q&amp;A · Movie Battles · 6 Party Games · Tier Lists
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
