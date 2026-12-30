export type PromptMood =
  | "funny"
  | "honest"
  | "movies"
  | "music"
  | "vibe"
  | "friends"
  | "spicy";

export interface PromptMoodOption {
  id: PromptMood;
  label: string;
  prompts: readonly string[];
}

export const PROMPT_MOODS: readonly PromptMoodOption[] = [
  {
    id: "honest",
    label: "Honest",
    prompts: [
      "First impression of me vs. what you think now?",
      "What’s one thing I should definitely keep doing?",
      "What’s the best advice someone gave you this year?",
      "What’s an unpopular opinion you genuinely stand by?",
      "One green flag you think I don’t notice about myself?",
    ],
  },
  {
    id: "funny",
    label: "Funny",
    prompts: [
      "What’s the funniest thing that happened to you recently?",
      "Be honest — what’s my most chaotic habit?",
      "Send me a plot twist nobody saw coming.",
      "What’s a comfort food you never get tired of?",
      "Describe my texting style in 3 words.",
    ],
  },
  {
    id: "movies",
    label: "Movies",
    prompts: [
      "What’s a movie you’ll defend forever?",
      "Tell me a movie, show, or book I need to check out.",
      "Which movie ending still lives in your head?",
      "Give me a 10/10 weekend movie pick.",
      "What’s the most overrated movie everyone praises?",
    ],
  },
  {
    id: "music",
    label: "Music",
    prompts: [
      "What’s a song you’ve had on repeat all week?",
      "Drop a late-night drive song I need to hear.",
      "Which song instantly fixes your mood?",
      "Who’s your most underrated artist right now?",
      "Give me one song for my 2027 playlist.",
    ],
  },
  {
    id: "vibe",
    label: "Vibe",
    prompts: [
      "Drop a random compliment you’ve been meaning to say.",
      "What’s a small habit that quietly improved your life?",
      "If you could drop everything for a weekend trip, where are we going?",
      "What’s something you’re secretly really excited about right now?",
      "What energy do I give off — sunset, midnight, or ocean?",
    ],
  },
  {
    id: "friends",
    label: "Friends",
    prompts: [
      "What’s your favorite memory we made together?",
      "If we were in a movie, what roles would we play?",
      "One hangout spot we need to go back to ASAP?",
      "What inside joke still makes you laugh?",
    ],
  },
  {
    id: "spicy",
    label: "Hot Take",
    prompts: [
      "Drop your spiciest unpopular opinion — no judgment.",
      "What’s a trend you secretly hope disappears?",
      "Be brutally honest: red flag or green flag?",
      "Tell me a confession you’ve never posted publicly.",
    ],
  },
] as const;

export const RANDOM_PROMPTS: readonly string[] = PROMPT_MOODS.flatMap(
  (m) => m.prompts
);

export function pickRandomPrompt(current: string, mood?: PromptMood): string {
  const source = mood
    ? PROMPT_MOODS.find((m) => m.id === mood)?.prompts ?? RANDOM_PROMPTS
    : RANDOM_PROMPTS;
  const pool = source.filter((q) => q !== current.trim());
  const candidates = pool.length > 0 ? pool : source;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
