import { NextResponse } from "next/server";
import { z } from "zod";
import { filterMessageText } from "@/lib/message-filter";
import { computeSenderHash } from "@/lib/sender-hash";
import { createClient } from "@/lib/supabase/server";
import { isValidUsername, normalizeUsername } from "@/lib/validation";

const payloadSchema = z.object({
  username: z.string().min(1).max(40),
  text: z.string().min(1, "Write a short message before sending.").max(500),
  questionId: z.string().uuid().optional().nullable(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request format." },
      { status: 400 }
    );
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Please write a message before sending." },
      { status: 400 }
    );
  }

  const username = normalizeUsername(parsed.data.username);
  if (!isValidUsername(username)) {
    return NextResponse.json(
      { ok: false, error: "That link doesn’t exist." },
      { status: 404 }
    );
  }

  const filtered = filterMessageText(parsed.data.text);
  if (!filtered.allowed) {
    return NextResponse.json(
      { ok: false, error: filtered.reason },
      { status: 400 }
    );
  }

  const serverSecret = process.env.MESSAGE_API_SECRET;
  if (!serverSecret) {
    return NextResponse.json(
      { ok: false, error: "Message service is temporarily unavailable." },
      { status: 503 }
    );
  }

  let senderHash: string;
  try {
    senderHash = computeSenderHash(request);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Message service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_anonymous_message", {
    p_username: username,
    p_text: filtered.text,
    p_sender_hash: senderHash,
    p_server_secret: serverSecret,
    p_question_id: parsed.data.questionId ?? null,
  });

  if (error || !data || typeof data !== "object") {
    return NextResponse.json(
      { ok: false, error: "Could not send your message right now. Please try again." },
      { status: 500 }
    );
  }

  const result = data as { ok?: boolean; code?: string };
  if (result.ok) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  switch (result.code) {
    case "not_found":
      return NextResponse.json(
        { ok: false, error: "That link doesn’t exist." },
        { status: 404 }
      );
    case "paused":
      return NextResponse.json(
        { ok: false, error: "This link is paused right now." },
        { status: 403 }
      );
    case "rate_limited":
      return NextResponse.json(
        { ok: false, error: "You’re sending too fast. Try again in a few minutes." },
        { status: 429 }
      );
    case "blocked_content":
    case "invalid_text":
      return NextResponse.json(
        { ok: false, error: "Please remove links and keep your message under 300 characters." },
        { status: 400 }
      );
    default:
      return NextResponse.json(
        { ok: false, error: "Could not send your message right now." },
        { status: 500 }
      );
  }
}
