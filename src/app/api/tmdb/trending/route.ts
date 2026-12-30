import { NextResponse } from "next/server";

interface TmdbRawMovie {
  id: number;
  title?: string;
  release_date?: string;
  poster_path?: string | null;
  vote_average?: number;
}

const LIST_ENDPOINTS: Record<string, string> = {
  trending: "https://api.themoviedb.org/3/trending/movie/week",
  popular: "https://api.themoviedb.org/3/movie/popular",
  top_rated: "https://api.themoviedb.org/3/movie/top_rated",
};

export async function GET(request: Request) {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) {
    return NextResponse.json(
      { ok: true, configured: false, results: [] },
      { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } }
    );
  }

  const { searchParams } = new URL(request.url);
  const listKey = (searchParams.get("list") || "trending").toLowerCase();
  const endpoint = LIST_ENDPOINTS[listKey] || LIST_ENDPOINTS.trending;

  const isBearer = key.length > 40 && key.includes(".");
  const url = new URL(endpoint);
  url.searchParams.set("language", "en-US");
  url.searchParams.set("page", "1");
  if (!isBearer) {
    url.searchParams.set("api_key", key);
  }

  try {
    const res = await fetch(url.toString(), {
      headers: isBearer ? { Authorization: `Bearer ${key}` } : undefined,
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, configured: true, results: [] },
        { status: 502 }
      );
    }

    const data = (await res.json()) as { results?: TmdbRawMovie[] };
    const results = (data.results || [])
      .slice(0, 12)
      .filter((m) => typeof m.id === "number" && typeof m.title === "string")
      .map((m) => ({
        tmdb_id: m.id,
        title: m.title!.slice(0, 100),
        year:
          m.release_date && /^\d{4}/.test(m.release_date)
            ? m.release_date.slice(0, 4)
            : null,
        poster_path:
          m.poster_path &&
          /^\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(m.poster_path)
            ? m.poster_path
            : null,
        rating:
          typeof m.vote_average === "number" && m.vote_average > 0
            ? Math.round(m.vote_average * 10) / 10
            : null,
      }));

    return NextResponse.json(
      { ok: true, configured: true, list: listKey, results },
      {
        headers: {
          "Cache-Control":
            "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, configured: true, results: [] },
      { status: 502 }
    );
  }
}
