import { NextResponse } from "next/server";

const POSTER_RE = /^\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/;
const ALLOWED_SIZES = new Set(["w185", "w342", "w500"]);

/**
 * Same-origin CORS-safe proxy for TMDB movie posters so 1080x1920 story card
 * canvas exports never taint or fail on missing CDN CORS headers.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const posterPath = (searchParams.get("path") || "").trim();
  const sizeParam = (searchParams.get("size") || "w500").trim();
  const size = ALLOWED_SIZES.has(sizeParam) ? sizeParam : "w500";

  if (!POSTER_RE.test(posterPath)) {
    return NextResponse.json({ error: "Invalid poster path." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`https://image.tmdb.org/t/p/${size}${posterPath}`, {
      next: { revalidate: 604800 },
    });

    if (!upstream.ok) {
      return new NextResponse(null, { status: 404 });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return new NextResponse(null, { status: 502 });
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=604800, s-maxage=604800, immutable",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
