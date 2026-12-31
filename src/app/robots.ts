import type { MetadataRoute } from "next";
import { DEFAULT_SITE_URL } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(
    /\/+$/,
    ""
  );

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/auth/",
        "/inbox",
        "/my-link",
        "/setup",
        "/settings",
        "/reports",
        "/games",
        "/tiers",
        "/reset-password",
      ],
    },
    host: siteUrl,
  };
}
