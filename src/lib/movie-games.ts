export const MIN_MOVIE_OPTIONS = 2;
export const MAX_MOVIE_OPTIONS = 12;

/** Disambiguates movie_games -> movie_game_options because winner_option_id adds a second FK. */
export const MOVIE_GAME_OPTIONS_EMBED =
  "movie_game_options!movie_game_options_game_id_fkey(id, title, year, poster_path, custom_poster_url, position, vote_count, eliminated_in_round)";

export type GameCategoryId =
  | "movie_night"
  | "battle"
  | "overrated"
  | "rewatch"
  | "ranking"
  | "hot_take"
  | "custom";

export interface GameCategory {
  id: GameCategoryId;
  label: string;
  emoji: string;
  defaultTitle: string;
}

export const GAME_CATEGORIES: readonly GameCategory[] = [
  {
    id: "movie_night",
    label: "Movie Night",
    emoji: "🍿",
    defaultTitle: "Which movie tonight?",
  },
  {
    id: "battle",
    label: "Battle",
    emoji: "⚔️",
    defaultTitle: "Only one stays — which wins?",
  },
  {
    id: "overrated",
    label: "Overrated",
    emoji: "🔥",
    defaultTitle: "Which movie is most overrated?",
  },
  {
    id: "rewatch",
    label: "Rewatch",
    emoji: "🔁",
    defaultTitle: "Best comfort rewatch forever?",
  },
  {
    id: "ranking",
    label: "Top Pick",
    emoji: "🏆",
    defaultTitle: "Which one deserves #1?",
  },
  {
    id: "hot_take",
    label: "Hot Take",
    emoji: "🌶️",
    defaultTitle: "Best plot twist on this list?",
  },
  {
    id: "custom",
    label: "Custom",
    emoji: "✨",
    defaultTitle: "Vote for your favorite!",
  },
] as const;

export const TOPIC_CATEGORIES: readonly GameCategory[] = GAME_CATEGORIES.filter(
  (c) => c.id !== "battle"
);

export const MOVIE_QUESTION_IDEAS: readonly string[] = [
  "Which movie tonight?",
  "Only one stays — which wins?",
  "Which movie is most overrated?",
  "Best comfort rewatch forever?",
  "Best plot twist on this list?",
  "Which soundtrack hits hardest?",
  "First date movie pick?",
  "Movie you wish you could watch again for the first time?",
  "Late-night solo watch pick?",
  "Which ending broke you the most?",
  "Which movie should be VOTED OUT first?",
  "Best movie of 2026 — only one survives!",
  "Most rewatchable movie with friends?",
  "Best villain performance of all time?",
  "Which sequel actually beat the original?",
  "Best cozy rainy-day movie?",
  "Which movie deserves a 10/10 rating?",
] as const;

export interface RoundHistoryEntry {
  round: number;
  eliminated_id: string;
  eliminated_title: string;
  eliminated_year: string | null;
  eliminated_poster_path: string | null;
  eliminated_custom_poster_url?: string | null;
  votes: number;
  total_votes: number;
  closed_at: string;
}

export const TIMER_PRESETS = [
  { minutes: 0, label: "Manual close" },
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: 360, label: "6 hours" },
  { minutes: 720, label: "12 hours" },
  { minutes: 1440, label: "24 hours" },
] as const;

export function formatCountdown(iso?: string | null): string | null {
  if (!iso) return null;
  const diffMs = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) return "Closing…";
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h left`;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${secs}s left`;
  return `${secs}s left`;
}

export function getGameCategory(id?: string | null): GameCategory {
  return (
    GAME_CATEGORIES.find((c) => c.id === id) ?? GAME_CATEGORIES[0]
  );
}

export function pickMovieQuestion(current: string): string {
  const pool = MOVIE_QUESTION_IDEAS.filter((q) => q !== current.trim());
  const source = pool.length > 0 ? pool : MOVIE_QUESTION_IDEAS;
  return source[Math.floor(Math.random() * source.length)];
}

export function getPosterDisplayUrl(
  posterPath?: string | null,
  customPosterUrl?: string | null,
  size: "w92" | "w185" | "w342" | "w500" = "w185"
): string | null {
  if (customPosterUrl) return customPosterUrl;
  if (posterPath) return `https://image.tmdb.org/t/p/${size}${posterPath}`;
  return null;
}

/**
 * Returns a CORS-safe URL for HTML5 canvas drawing so 1080x1920 exports never taint.
 */
export function getPosterCanvasUrl(
  posterPath?: string | null,
  customPosterUrl?: string | null
): string | null {
  if (customPosterUrl) return customPosterUrl;
  if (posterPath) {
    return `/api/tmdb/poster?path=${encodeURIComponent(posterPath)}&size=w500`;
  }
  return null;
}

/**
 * Resizes an uploaded custom movie poster to 320x480 (2:3 center-cropped cover)
 * under 512 KB for fast uploads into the Supabase movie-posters bucket.
 */
export async function resizeMoviePoster(
  file: File
): Promise<{ blob: Blob; ext: string; contentType: string }> {
  const allowed = ["image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Please choose a PNG, JPEG, or WebP poster image.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Please pick an image smaller than 8 MB.");
  }

  const bitmap = await createImageBitmap(file);
  const targetW = 320;
  const targetH = 480;
  const targetRatio = targetW / targetH;
  const srcRatio = bitmap.width / bitmap.height;

  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;

  if (srcRatio > targetRatio) {
    sw = bitmap.height * targetRatio;
    sx = (bitmap.width - sw) / 2;
  } else {
    sh = bitmap.width / targetRatio;
    sy = (bitmap.height - sh) / 2;
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image processing is unavailable in this browser.");
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, targetW, targetH);
  bitmap.close();

  const preferWebp = file.type === "image/webp" || file.type === "image/png";
  const contentType = preferWebp ? "image/webp" : "image/jpeg";
  const ext = preferWebp ? "webp" : "jpg";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Could not process poster image."));
      },
      contentType,
      0.86
    );
  });

  if (blob.size > 500 * 1024) {
    const fallback = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Poster is too large."))),
        "image/jpeg",
        0.74
      );
    });
    return { blob: fallback, ext: "jpg", contentType: "image/jpeg" };
  }

  return { blob, ext, contentType };
}
