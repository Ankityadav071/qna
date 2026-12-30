import { createHmac } from "node:crypto";

function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

/**
 * Produces a 64-char hex HMAC-SHA256 hash using a server-only salt.
 * Raw IP addresses are never stored or logged.
 */
export function computeSenderHash(request: Request): string {
  const salt = process.env.SENDER_HASH_SALT;
  if (!salt || salt.length < 16) {
    throw new Error("Missing or weak SENDER_HASH_SALT environment variable.");
  }

  const ip = extractClientIp(request);
  return createHmac("sha256", salt).update(ip).digest("hex");
}
