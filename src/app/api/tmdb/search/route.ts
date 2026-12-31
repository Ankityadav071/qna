import { NextResponse } from "next/server";

interface TmdbRawMovie {
  id: number;
  title?: string;
  release_date?: string;
  poster_path?: string | null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim();

  if (query.length < 2 || query.length > 80) {
    return NextResponse.json({ ok: true, configured: Boolean(process.env.TMDB_API_KEY), results: [] });
  }

  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) {
    return NextResponse.json({ ok: true, configured: false, results: [] });
  }

  const isBearer = key.length > 40 && key.includes(".");
  const url = new URL("https://api.themoviedb.org/3/search/movie");
  url.searchParams.set("query", query);
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("language", "en-US");
  url.searchParams.set("page", "1");
  if (!isBearer) {
    url.searchParams.set("api_key", key);
  }

  try {
    const res = await fetch(url.toString(), {
      headers: isBearer ? { Authorization: `Bearer ${key}` } : undefined,
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, configured: true, error: "TMDB search failed. Try again." },
        { status: 502 }
      );
    }

    const data = (await res.json()) as { results?: TmdbRawMovie[] };
    const results = (data.results || [])
      .slice(0, 6)
      .filter((m) => typeof m.id === "number" && typeof m.title === "string")
      .map((m) => ({
        tmdb_id: m.id,
        title: m.title!.slice(0, 100),
        year: m.release_date && /^\d{4}/.test(m.release_date) ? m.release_date.slice(0, 4) : null,
        poster_path:
          m.poster_path && /^\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(m.poster_path)
            ? m.poster_path
            : null,
      }));

    return NextResponse.json(
      { ok: true, configured: true, results },
      {
        headers: {
          "Cache-Control":
            "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, configured: true, error: "Could not reach TMDB right now." },
      { status: 502 }
    );
  }
}
