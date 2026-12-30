export type FilterResult =
  | { allowed: true; text: string }
  | { allowed: false; reason: string };

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

// Explicit URLs, www links, and bare domains with common TLDs or shorteners.
const URL_REGEX =
  /(https?:\/\/|www\.|mailto:|javascript:|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|io|co|me|gg|xyz|ly|link|app|dev|in|uk|tv|info|biz|site|shop|club|ru|cn|tk|ml|ga|cf|gq|top|vip|cc|to|be)(?:\/[^\s]*)?\b)/i;

// Email addresses and obvious obfuscated "[dot]" / "(dot)" links.
const EMAIL_REGEX = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i;
const OBFUSCATED_LINK_REGEX =
  /\b[a-z0-9-]{2,}\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\))\s*(?:com|net|org|io|co|me|ly|in|gg)\b/i;

// Starter blocklist of severe slurs, threats, and self-harm encouragement.
// Expand in Step 6 safety pass without storing unnecessary explicit prose in code comments.
const ABUSIVE_PATTERNS: RegExp[] = [
  /\bkys\b/i,
  /\bkill\s+your\s*self\b/i,
  /\bgo\s+die\b/i,
  /\brape\s+(?:you|me|her|him|them)\b/i,
  /\bi(?:'|’)?ll\s+(?:kill|hurt|find|dox)\s+you\b/i,
  /\b(?:nigger|faggot|retard|cunt|whore|slut|bitchass)\b/i,
];

function normalizeForScan(input: string): string {
  return input
    .normalize("NFKC")
    .replace(ZERO_WIDTH_REGEX, "")
    .replace(/[0@]/g, (m) => (m === "0" ? "o" : "a"))
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/[$5]/g, "s")
    .replace(/(.)\1{2,}/g, "$1$1");
}

/**
 * Cleans and checks anonymous message text before saving to Postgres.
 * Rejects empty/oversized input, links/emails, and severe abusive language.
 */
export function filterMessageText(raw: string): FilterResult {
  const cleaned = raw
    .replace(ZERO_WIDTH_REGEX, "")
    .replace(/\r\n/g, "\n")
    .trim();

  if (cleaned.length === 0) {
    return { allowed: false, reason: "Write a short message before sending." };
  }

  if (cleaned.length > 300) {
    return { allowed: false, reason: "Keep your message under 300 characters." };
  }

  const rawNoZw = raw.replace(ZERO_WIDTH_REGEX, "");
  if (
    URL_REGEX.test(rawNoZw) ||
    EMAIL_REGEX.test(rawNoZw) ||
    OBFUSCATED_LINK_REGEX.test(rawNoZw)
  ) {
    return {
      allowed: false,
      reason: "Links and email addresses aren’t allowed in anonymous messages.",
    };
  }

  const normalized = normalizeForScan(cleaned);
  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(cleaned) || pattern.test(normalized)) {
      return {
        allowed: false,
        reason: "This message was blocked because it contains abusive language.",
      };
    }
  }

  return { allowed: true, text: cleaned };
}
