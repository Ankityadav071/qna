export const RANDOM_PROMPTS = [
  "What’s a song you’ve had on repeat all week?",
  "What’s the best advice someone gave you this year?",
  "What’s an unpopular opinion you genuinely stand by?",
  "First impression of me vs. what you think now?",
  "What’s a small habit that quietly improved your life?",
  "If you could drop everything for a weekend trip, where are we going?",
  "What’s the funniest thing that happened to you recently?",
  "Tell me a movie, show, or book I need to check out.",
  "What’s one thing I should definitely keep doing?",
  "What’s a comfort food you never get tired of?",
  "Drop a random compliment you’ve been meaning to say.",
  "What’s something you’re secretly really excited about right now?",
] as const;

export function pickRandomPrompt(current: string): string {
  const pool = RANDOM_PROMPTS.filter((q) => q !== current.trim());
  const source = pool.length > 0 ? pool : RANDOM_PROMPTS;
  return source[Math.floor(Math.random() * source.length)];
}
