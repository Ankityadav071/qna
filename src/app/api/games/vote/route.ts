import { NextResponse } from "next/server";
import { z } from "zod";
import { computeSenderHash } from "@/lib/sender-hash";
import { createClient } from "@/lib/supabase/server";

const voteSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]{6,12}$/),
  optionId: z.string().uuid(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid vote option." }, { status: 400 });
  }

  const serverSecret = process.env.MESSAGE_API_SECRET;
  if (!serverSecret) {
    return NextResponse.json({ ok: false, error: "Voting is temporarily unavailable." }, { status: 503 });
  }

  let voterHash: string;
  try {
    voterHash = computeSenderHash(request);
  } catch {
    return NextResponse.json({ ok: false, error: "Voting is temporarily unavailable." }, { status: 503 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cast_movie_vote", {
    p_slug: parsed.data.slug,
    p_option_id: parsed.data.optionId,
    p_voter_hash: voterHash,
    p_server_secret: serverSecret,
  });

  if (error || !data || typeof data !== "object") {
    return NextResponse.json({ ok: false, error: "Could not record vote." }, { status: 500 });
  }

  const res = data as {
    ok?: boolean;
    code?: string;
    total_votes?: number;
    options?: Array<{
      id: string;
      title: string;
      year: string | null;
      poster_path: string | null;
      custom_poster_url?: string | null;
      vote_count: number;
    }>;
  };

  if (res.ok) {
    return NextResponse.json({
      ok: true,
      alreadyVoted: res.code === "already_voted",
      totalVotes: res.total_votes ?? 0,
      options: res.options ?? [],
    });
  }

  if (res.code === "closed") {
    return NextResponse.json({ ok: false, error: "This poll is closed." }, { status: 403 });
  }
  if (res.code === "not_found") {
    return NextResponse.json({ ok: false, error: "Game not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: false, error: "Could not record vote." }, { status: 400 });
}
