import type { StoryThemeId } from "@/lib/story-card";

export interface TierMovieItem {
  id: string;
  tmdb_id: number | null;
  title: string;
  year: string | null;
  poster_path: string | null;
  custom_poster_url?: string | null;
}

export interface TierRow {
  id: string;
  label: string;
  color: string;
  items: TierMovieItem[];
}

export interface OwnedTierList {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  is_public: boolean;
  theme: StoryThemeId;
  tiers: TierRow[];
  unranked: TierMovieItem[];
  updated_at: string;
  created_at: string;
}

export const RANKING_ROW_ID = "ranking-list";

export const TIER_COLORS = [
  "#FF5E7E",
  "#FB923C",
  "#F5C451",
  "#10B981",
  "#0EA5E9",
  "#7C3AED",
  "#EC4899",
  "#64748B",
] as const;

export function makeDefaultTiers(): TierRow[] {
  return [
    { id: "tier-s", label: "S", color: "#FF5E7E", items: [] },
    { id: "tier-a", label: "A", color: "#FB923C", items: [] },
    { id: "tier-b", label: "B", color: "#F5C451", items: [] },
    { id: "tier-c", label: "C", color: "#10B981", items: [] },
    { id: "tier-d", label: "D", color: "#0EA5E9", items: [] },
  ];
}

export function makeDefaultRanking(): TierRow[] {
  return [
    { id: RANKING_ROW_ID, label: "TOP", color: "#F5C451", items: [] },
  ];
}

export function isRankingList(tiers: TierRow[]): boolean {
  return tiers.length === 1 && tiers[0]?.id === RANKING_ROW_ID;
}

export function makeItemId(): string {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function makeTierId(): string {
  return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function countTierMovies(tiers: TierRow[], unranked: TierMovieItem[]): number {
  return (
    unranked.length +
    tiers.reduce((sum, row) => sum + (row.items?.length || 0), 0)
  );
}
