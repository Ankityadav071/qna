"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { TierStoryCardModal } from "@/components/TierStoryCardModal";
import { DEFAULT_SITE_URL } from "@/lib/brand";
import { getPosterDisplayUrl, resizeMoviePoster } from "@/lib/movie-games";
import { getStoryTheme, STORY_THEMES, type StoryThemeId } from "@/lib/story-card";
import {
  countTierMovies,
  isRankingList,
  makeDefaultRanking,
  makeDefaultTiers,
  makeItemId,
  makeTierId,
  RANKING_ROW_ID,
  TIER_COLORS,
  type OwnedTierList,
  type TierMovieItem,
  type TierRow,
} from "@/lib/tier-list";
import { createClient } from "@/lib/supabase/client";

const emptySubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;

function makeSlug(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

interface PointerDragState {
  item: TierMovieItem;
  from: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

export function TierListBuilder({
  userId,
  username,
  initialLists,
}: {
  userId: string;
  username: string;
  initialLists: OwnedTierList[];
}) {
  const router = useRouter();
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOrigin,
    getServerOrigin
  );

  const [lists, setLists] = useState<OwnedTierList[]>(initialLists);
  const [activeId, setActiveId] = useState<string | null>(
    initialLists[0]?.id ?? null
  );

  const activeList = lists.find((l) => l.id === activeId) ?? lists[0] ?? null;

  const [title, setTitle] = useState(
    activeList?.title || "My 2026 Movies of the Year"
  );
  const [subtitle, setSubtitle] = useState(activeList?.subtitle || "");
  const [isPublic, setIsPublic] = useState(activeList?.is_public ?? true);
  const [theme, setTheme] = useState<StoryThemeId>(
    activeList?.theme || "newyear"
  );
  const [tiers, setTiers] = useState<TierRow[]>(
    activeList?.tiers || makeDefaultTiers()
  );
  const [unranked, setUnranked] = useState<TierMovieItem[]>(
    activeList?.unranked || []
  );

  const [syncState, setSyncState] = useState<"synced" | "saving" | "local">(
    "synced"
  );
  const [dirty, setDirty] = useState(false);

  const [selected, setSelected] = useState<{ itemId: string; from: string } | null>(
    null
  );
  const [dragState, setDragState] = useState<PointerDragState | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const dragRef = useRef<PointerDragState | null>(null);
  const [editingTiers, setEditingTiers] = useState(false);

  const [tmdbList, setTmdbList] = useState<"trending" | "popular" | "top_rated">(
    "trending"
  );
  const [trending, setTrending] = useState<
    Array<{
      tmdb_id: number;
      title: string;
      year: string | null;
      poster_path: string | null;
    }>
  >([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<
    Array<{
      tmdb_id: number;
      title: string;
      year: string | null;
      poster_path: string | null;
    }>
  >([]);
  const [searching, setSearching] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualYear, setManualYear] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [creating, setCreating] = useState<"tier" | "ranking" | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const rankingMode = isRankingList(tiers);
  const activeTheme = getStoryTheme(theme);

  function loadListIntoEditor(list: OwnedTierList) {
    setActiveId(list.id);
    setSelected(null);
    setDirty(false);
    setSyncState("synced");
    setEditingTiers(false);

    interface TierDraftSnapshot {
      title: string;
      subtitle: string | null;
      is_public: boolean;
      theme: StoryThemeId;
      tiers: TierRow[];
      unranked: TierMovieItem[];
    }
    let restored: TierDraftSnapshot | null = null;
    try {
      const raw = window.localStorage.getItem(`qna_tier_${list.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          savedAt: number;
          data?: TierDraftSnapshot;
        };
        const serverMs = new Date(list.updated_at).getTime();
        if (parsed.savedAt > serverMs + 2000 && parsed.data?.tiers) {
          restored = parsed.data;
        }
      }
    } catch {
      restored = null;
    }

    const src = restored || list;
    setTitle(src.title);
    setSubtitle(src.subtitle || "");
    setIsPublic(src.is_public);
    setTheme(src.theme);
    setTiers(src.tiers);
    setUnranked(src.unranked);
    if (restored) {
      setDirty(true);
      setSyncState("local");
    }
  }

  // Load TMDB list for quick additions
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/tmdb/trending?list=${tmdbList}`)
      .then((r) => r.json())
      .then((d: { results?: typeof trending }) => {
        if (!cancelled) setTrending(d.results || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tmdbList]);

  // Debounced TMDB search
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(q)}`);
        const d = (await res.json()) as { results?: typeof results };
        if (!cancelled) setResults(d.results || []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search]);

  // Live auto-sync to localStorage + Supabase
  useEffect(() => {
    if (!activeList || !dirty) return;

    const payload = {
      title: title.trim() || "Untitled List",
      subtitle: subtitle.trim() || null,
      is_public: isPublic,
      theme,
      tiers,
      unranked,
    };

    try {
      window.localStorage.setItem(
        `qna_tier_${activeList.id}`,
        JSON.stringify({ savedAt: Date.now(), data: payload })
      );
    } catch {
      // ignore quota errors
    }

    const timer = window.setTimeout(async () => {
      setSyncState("saving");
      try {
        const supabase = createClient();
        const updatedAt = new Date().toISOString();
        const { error: upErr } = await supabase
          .from("tier_lists")
          .update({ ...payload, updated_at: updatedAt })
          .eq("id", activeList.id);

        if (upErr) {
          setSyncState("local");
          return;
        }
        setLists((prev) =>
          prev.map((l) =>
            l.id === activeList.id
              ? { ...l, ...payload, updated_at: updatedAt }
              : l
          )
        );
        try {
          window.localStorage.removeItem(`qna_tier_${activeList.id}`);
        } catch {
          // ignore
        }
        setDirty(false);
        setSyncState("synced");
      } catch {
        setSyncState("local");
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [activeList, dirty, title, subtitle, isPublic, theme, tiers, unranked]);

  function markDirty() {
    setDirty(true);
    setSyncState("saving");
    setError("");
  }

  async function handleCreateList(mode: "tier" | "ranking", presetTitle?: string) {
    setCreating(mode);
    setError("");
    setStatus("");
    try {
      const supabase = createClient();
      const slug = makeSlug();
      const defaultTiers =
        mode === "ranking" ? makeDefaultRanking() : makeDefaultTiers();
      const defaultTitle =
        presetTitle ||
        (mode === "ranking"
          ? "My Top 2026 Movies Ranking"
          : "My 2026 Movies Tier List");
      const { data, error: insErr } = await supabase
        .from("tier_lists")
        .insert({
          user_id: userId,
          slug,
          title: defaultTitle,
          subtitle: null,
          is_public: true,
          theme: "newyear",
          tiers: defaultTiers,
          unranked: [],
        })
        .select(
          "id, slug, title, subtitle, is_public, theme, tiers, unranked, updated_at, created_at"
        )
        .single();

      if (insErr || !data) {
        setError("Could not create list right now.");
        return;
      }

      const created: OwnedTierList = {
        ...data,
        theme: (data.theme as StoryThemeId) || "newyear",
        tiers: (data.tiers as TierRow[]) || defaultTiers,
        unranked: (data.unranked as TierMovieItem[]) || [],
      };
      setLists((prev) => [created, ...prev]);
      loadListIntoEditor(created);
      setStatus(
        mode === "ranking"
          ? "Ranking list created! Add movies below to rank #1, #2, #3…"
          : "Tier list created! Add movies below to drag into S/A/B/C/D."
      );
      router.refresh();
    } finally {
      setCreating(null);
    }
  }

  async function handleDeleteActive() {
    if (!activeList) return;
    const targetId = activeList.id;
    const next = lists.filter((l) => l.id !== targetId);
    setLists(next);
    if (next[0]) loadListIntoEditor(next[0]);
    else setActiveId(null);
    setStatus("List deleted.");
    try {
      window.localStorage.removeItem(`qna_tier_${targetId}`);
    } catch {
      // ignore
    }
    const supabase = createClient();
    const { error: delErr } = await supabase.from("tier_lists").delete().eq("id", targetId);
    if (delErr) {
      setError("Could not delete that list right now.");
    }
    router.refresh();
  }

  function addMovie(item: Omit<TierMovieItem, "id">) {
    const newItem: TierMovieItem = { ...item, id: makeItemId() };
    if (rankingMode) {
      // In Ranking mode, drop new movie right into the numbered list (#1, #2, #3...)
      setTiers((prev) =>
        prev.map((row, i) =>
          i === 0 ? { ...row, items: [...row.items, newItem] } : row
        )
      );
    } else {
      setUnranked((prev) => [...prev, newItem]);
    }
    setSearch("");
    setResults([]);
    markDirty();
  }

  async function handleCustomUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanTitle = manualTitle.trim() || "Custom Movie";
    const cleanYear = /^\d{4}$/.test(manualYear.trim())
      ? manualYear.trim()
      : null;
    setUploading(true);
    setError("");
    try {
      const { blob, ext, contentType } = await resizeMoviePoster(file);
      const path = `${userId}/tier-${Date.now()}.${ext}`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("movie-posters")
        .upload(path, blob, { contentType, upsert: true });
      if (upErr) {
        setError("Could not upload poster image.");
        return;
      }
      const { data: pub } = supabase.storage
        .from("movie-posters")
        .getPublicUrl(path);
      addMovie({
        tmdb_id: null,
        title: cleanTitle.slice(0, 100),
        year: cleanYear,
        poster_path: null,
        custom_poster_url: pub.publicUrl,
      });
      setManualTitle("");
      setManualYear("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function moveItem(
    itemId: string,
    from: string,
    to: string,
    insertIndex?: number
  ) {
    let moving: TierMovieItem | null = null;
    const nextUnranked = [...unranked];
    const nextTiers = tiers.map((r) => ({ ...r, items: [...r.items] }));

    if (from === "unranked") {
      const idx = nextUnranked.findIndex((i) => i.id === itemId);
      if (idx >= 0) [moving] = nextUnranked.splice(idx, 1);
    } else {
      const srcRow = nextTiers.find((r) => r.id === from);
      if (srcRow) {
        const idx = srcRow.items.findIndex((i) => i.id === itemId);
        if (idx >= 0) [moving] = srcRow.items.splice(idx, 1);
      }
    }

    if (!moving) return;

    if (to === "unranked") {
      if (insertIndex !== undefined) {
        nextUnranked.splice(
          Math.max(0, Math.min(insertIndex, nextUnranked.length)),
          0,
          moving
        );
      } else {
        nextUnranked.push(moving);
      }
    } else {
      const dstRow = nextTiers.find((r) => r.id === to);
      if (!dstRow) return;
      if (insertIndex !== undefined) {
        dstRow.items.splice(
          Math.max(0, Math.min(insertIndex, dstRow.items.length)),
          0,
          moving
        );
      } else {
        dstRow.items.push(moving);
      }
    }

    setTiers(nextTiers);
    setUnranked(nextUnranked);
    setSelected({ itemId: moving.id, from: to });
    markDirty();
  }

  function nudgeItem(itemId: string, from: string, dir: -1 | 1) {
    const list =
      from === "unranked"
        ? unranked
        : tiers.find((r) => r.id === from)?.items || [];
    const idx = list.findIndex((i) => i.id === itemId);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    moveItem(itemId, from, from, nextIdx);
  }

  function removeItemById(itemId: string, from: string) {
    if (from === "unranked") {
      setUnranked((prev) => prev.filter((i) => i.id !== itemId));
    } else {
      setTiers((prev) =>
        prev.map((r) =>
          r.id === from
            ? { ...r, items: r.items.filter((i) => i.id !== itemId) }
            : r
        )
      );
    }
    if (selected?.itemId === itemId) setSelected(null);
    markDirty();
  }

  // Pointer-based touch + mouse drag-and-drop (works smoothly on mobile & desktop!)
  function findDropTargetAt(
    clientX: number,
    clientY: number
  ): { zone: string; index?: number } | null {
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.dataset.dropZone) {
        const idxAttr = el.dataset.dropIdx;
        return {
          zone: el.dataset.dropZone,
          index: idxAttr !== undefined ? Number(idxAttr) : undefined,
        };
      }
    }
    return null;
  }

  function onTilePointerDown(
    e: React.PointerEvent<HTMLElement>,
    item: TierMovieItem,
    from: string
  ) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const st: PointerDragState = {
      item,
      from,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
    dragRef.current = st;
  }

  function onTilePointerMove(e: React.PointerEvent<HTMLElement>) {
    const curr = dragRef.current;
    if (!curr) return;
    const dist = Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY);
    if (!curr.active && dist < 8) return;
    const updated: PointerDragState = {
      ...curr,
      x: e.clientX,
      y: e.clientY,
      active: true,
    };
    dragRef.current = updated;
    setDragState(updated);
    const hit = findDropTargetAt(e.clientX, e.clientY);
    setDropTarget(hit?.zone ?? null);
  }

  function onTilePointerUp(e: React.PointerEvent<HTMLElement>) {
    const curr = dragRef.current;
    dragRef.current = null;
    if (!curr) return;

    if (curr.active) {
      const hit = findDropTargetAt(e.clientX, e.clientY);
      if (hit) {
        moveItem(curr.item.id, curr.from, hit.zone, hit.index);
      }
      setDragState(null);
      setDropTarget(null);
    } else {
      // Tap selects/deselects for mobile tap-to-move bar
      const isSel = selected?.itemId === curr.item.id;
      setSelected(isSel ? null : { itemId: curr.item.id, from: curr.from });
    }
  }

  // Tier row customization
  function renameTier(id: string, label: string) {
    setTiers((prev) =>
      prev.map((r) => (r.id === id ? { ...r, label: label.slice(0, 10) } : r))
    );
    markDirty();
  }

  function recolorTier(id: string, color: string) {
    setTiers((prev) => prev.map((r) => (r.id === id ? { ...r, color } : r)));
    markDirty();
  }

  function addCustomTier() {
    if (tiers.length >= 8) return;
    const color = TIER_COLORS[tiers.length % TIER_COLORS.length];
    setTiers((prev) => [
      ...prev,
      { id: makeTierId(), label: "NEW", color, items: [] },
    ]);
    markDirty();
  }

  function moveTierRow(idx: number, dir: -1 | 1) {
    const next = idx + dir;
    if (next < 0 || next >= tiers.length) return;
    setTiers((prev) => {
      const copy = [...prev];
      const [row] = copy.splice(idx, 1);
      copy.splice(next, 0, row);
      return copy;
    });
    markDirty();
  }

  function deleteTierRow(id: string) {
    if (tiers.length <= 1) return;
    const target = tiers.find((r) => r.id === id);
    if (!target) return;
    if (target.items.length > 0) {
      setUnranked((prev) => [...prev, ...target.items]);
    }
    setTiers((prev) => prev.filter((r) => r.id !== id));
    markDirty();
  }

  async function handleCopyShare() {
    if (!activeList) return;
    setCopied(true);
    setStatus("Share link copied!");
    window.setTimeout(() => setCopied(false), 1800);
    try {
      await navigator.clipboard.writeText(`${origin}/t/${activeList.slug}`);
    } catch {
      setStatus(`Copy: ${origin}/t/${activeList.slug}`);
    }
  }

  function renderPosterTile(item: TierMovieItem, containerId: string, idx: number) {
    const posterUrl = getPosterDisplayUrl(
      item.poster_path,
      item.custom_poster_url,
      "w185"
    );
    const isSel = selected?.itemId === item.id;
    const isDragging = dragState?.active && dragState.item.id === item.id;
    return (
      <div
        key={item.id}
        data-drop-zone={containerId}
        data-drop-idx={idx}
        onPointerDown={(e) => onTilePointerDown(e, item, containerId)}
        onPointerMove={onTilePointerMove}
        onPointerUp={onTilePointerUp}
        onPointerCancel={onTilePointerUp}
        style={{ touchAction: "none" }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelected(isSel ? null : { itemId: item.id, from: containerId });
          }
        }}
        title={item.title}
        className={`relative h-[66px] w-[44px] shrink-0 overflow-hidden rounded-md border select-none cursor-grab active:cursor-grabbing transition-transform ${
          isDragging
            ? "opacity-40 scale-95 border-amber-brand"
            : isSel
            ? "scale-105 border-amber-brand ring-2 ring-amber-brand"
            : "border-white/30"
        }`}
      >
        {posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={posterUrl}
            alt={item.title}
            draggable={false}
            className="pointer-events-none h-full w-full object-cover"
          />
        ) : (
          <div className="pointer-events-none flex h-full w-full items-center justify-center bg-slate-700 p-0.5 text-center text-[0.5rem] leading-tight font-bold text-white">
            {item.title.slice(0, 14)}
          </div>
        )}
      </div>
    );
  }

  // Empty state: choose Tier List OR Ranking List distinctly
  if (!activeList) {
    return (
      <Card as="section" padding="lg" className="animate-hero-rise text-center">
        <p className="text-[0.75rem] font-extrabold tracking-[0.04em] text-violet-deep">
          ✨ SHAREABLE LISTS
        </p>
        <h1 className="mt-1 text-section text-ink-primary">
          Tier Lists &amp; Movie Rankings
        </h1>
        <p className="mt-2 text-[0.9375rem] text-ink-secondary">
          Pick a format below — built for Story sharing with live sync &amp; themes.
        </p>
        {error ? (
          <p role="alert" className="mt-2 text-[0.8125rem] font-semibold text-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-col gap-2.5">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => handleCreateList("tier")}
            disabled={creating !== null}
          >
            {creating === "tier" ? "Creating…" : "🏆 Create Tier List (S / A / B / C / D)"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => handleCreateList("ranking")}
            disabled={creating !== null}
          >
            {creating === "ranking" ? "Creating…" : "🏅 Create Ranking List (#1, #2, #3…)"}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleCustomUpload}
        className="sr-only"
      />

      {/* Floating ghost poster while dragging on touch or mouse */}
      {dragState?.active ? (
        <div
          className="pointer-events-none fixed z-50 h-[66px] w-[44px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-md border-2 border-amber-brand shadow-2xl"
          style={{ left: dragState.x, top: dragState.y }}
        >
          {(() => {
            const gUrl = getPosterDisplayUrl(
              dragState.item.poster_path,
              dragState.item.custom_poster_url,
              "w185"
            );
            return gUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={gUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-slate-800 p-0.5 text-center text-[0.4375rem] font-bold text-white">
                {dragState.item.title.slice(0, 10)}
              </div>
            );
          })()}
        </div>
      ) : null}

      {/* Main Editor Card */}
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-2.5 py-1 text-[0.6875rem] font-extrabold text-violet-deep">
            {rankingMode ? "🏅 Ranking" : "🏆 Tier List"} ·{" "}
            {syncState === "saving"
              ? "Saving…"
              : syncState === "local"
              ? "Saved locally"
              : "Synced ✓"}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => handleCreateList("tier")}
              disabled={creating !== null}
              className="press-tactile inline-flex min-h-8 items-center rounded-full bg-surface-soft px-2.5 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
            >
              + Tier
            </button>
            <button
              type="button"
              onClick={() => handleCreateList("ranking")}
              disabled={creating !== null}
              className="press-tactile inline-flex min-h-8 items-center rounded-full bg-ink-primary px-2.5 text-[0.6875rem] font-extrabold text-white cursor-pointer"
            >
              + Ranking
            </button>
          </div>
        </div>

        {/* Switch between saved Tier & Ranking lists */}
        {lists.length > 1 ? (
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
            {lists.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => loadListIntoEditor(l)}
                className={`shrink-0 min-h-8 rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                  l.id === activeList.id
                    ? "border-violet-brand bg-violet-brand text-white"
                    : "border-surface-border bg-surface-soft text-ink-secondary"
                }`}
              >
                {isRankingList(l.tiers) ? "🏅 " : "🏆 "}
                {l.title}
              </button>
            ))}
          </div>
        ) : null}

        <input
          type="text"
          maxLength={100}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            markDirty();
          }}
          aria-label="List title"
          className="mt-2.5 w-full rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-extrabold text-ink-primary focus:border-violet-brand focus:outline-none"
        />

        {/* LIVE Theme Swatches right above the board so changes show IMMEDIATELY */}
        <div
          className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Board theme"
        >
          <span className="shrink-0 text-[0.6875rem] font-extrabold text-ink-secondary">
            Theme:
          </span>
          {STORY_THEMES.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTheme(item.id);
                  markDirty();
                }}
                className={`press-tactile inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[0.6875rem] font-extrabold cursor-pointer ${
                  active
                    ? "border-ink-primary bg-ink-primary text-white"
                    : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-3 w-3 rounded-full"
                  style={{ background: item.previewCss }}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Themed Board Frame */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[0.75rem] font-extrabold text-ink-secondary">
            {rankingMode
              ? "Drag rows or use ↑ / ↓ to reorder"
              : "Drag posters (touch or mouse)"}
          </span>
          {!rankingMode ? (
            <button
              type="button"
              onClick={() => setEditingTiers((v) => !v)}
              className="text-[0.75rem] font-extrabold text-violet-deep underline underline-offset-2 cursor-pointer"
            >
              {editingTiers ? "Done" : "Edit tiers"}
            </button>
          ) : null}
        </div>

        <div
          className="mt-2 rounded-2xl p-2 shadow-[var(--shadow-note)] transition-all"
          style={{ background: activeTheme.previewCss }}
        >
          <div className="flex flex-col gap-1.5 rounded-xl bg-black/55 p-1.5">
            {rankingMode ? (
              (tiers[0]?.items || []).length === 0 ? (
                <p className="py-6 text-center text-[0.8125rem] font-semibold text-white/80">
                  Add movies below to start ranking #1, #2, #3…
                </p>
              ) : (
                (tiers[0]?.items || []).map((item, idx) => {
                  const pUrl = getPosterDisplayUrl(
                    item.poster_path,
                    item.custom_poster_url,
                    "w185"
                  );
                  const isDragging =
                    dragState?.active && dragState.item.id === item.id;
                  return (
                    <div
                      key={item.id}
                      data-drop-zone={RANKING_ROW_ID}
                      data-drop-idx={idx}
                      onPointerDown={(e) => {
                        if ((e.target as HTMLElement).closest("button")) return;
                        onTilePointerDown(e, item, RANKING_ROW_ID);
                      }}
                      onPointerMove={onTilePointerMove}
                      onPointerUp={onTilePointerUp}
                      onPointerCancel={onTilePointerUp}
                      style={{ touchAction: "none" }}
                      className={`flex items-center gap-2 rounded-xl bg-white/12 p-1.5 select-none cursor-grab active:cursor-grabbing ${
                        isDragging ? "opacity-45 ring-2 ring-amber-brand" : ""
                      }`}
                    >
                      <span
                        className="inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-lg text-[0.75rem] font-extrabold"
                        style={{
                          backgroundColor:
                            idx === 0
                              ? "#F5C451"
                              : idx === 1
                              ? "#E2E8F0"
                              : idx === 2
                              ? "#FB923C"
                              : "rgba(255,255,255,0.2)",
                          color: idx <= 2 ? "#181126" : "#FFFFFF",
                        }}
                      >
                        #{idx + 1}
                      </span>
                      {pUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pUrl}
                          alt={item.title}
                          draggable={false}
                          className="pointer-events-none h-11 w-7.5 shrink-0 rounded object-cover"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.8125rem] font-extrabold text-white">
                          {item.title}
                        </p>
                        {item.year ? (
                          <p className="text-[0.6875rem] font-semibold text-white/70">
                            {item.year}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Move ${item.title} up`}
                          disabled={idx === 0}
                          onClick={() => nudgeItem(item.id, RANKING_ROW_ID, -1)}
                          className="h-7 w-7 rounded bg-white/15 text-[0.75rem] font-bold text-white disabled:opacity-30 cursor-pointer"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${item.title} down`}
                          disabled={idx === (tiers[0]?.items.length || 0) - 1}
                          onClick={() => nudgeItem(item.id, RANKING_ROW_ID, 1)}
                          className="h-7 w-7 rounded bg-white/15 text-[0.75rem] font-bold text-white disabled:opacity-30 cursor-pointer"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title}`}
                          onClick={() => removeItemById(item.id, RANKING_ROW_ID)}
                          className="h-7 w-7 rounded bg-danger/85 text-[0.75rem] font-bold text-white cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              <>
                {tiers.map((row, idx) => (
                  <div key={row.id} className="flex flex-col gap-1">
                    <div
                      data-drop-zone={row.id}
                      className={`flex min-h-[76px] items-stretch overflow-hidden rounded-xl bg-white/10 transition-all ${
                        dropTarget === row.id ? "ring-2 ring-amber-brand bg-white/20" : ""
                      }`}
                    >
                      <div
                        className="flex w-12 shrink-0 items-center justify-center px-1 text-center text-[0.875rem] font-extrabold text-ink-primary"
                        style={{ backgroundColor: row.color }}
                      >
                        {row.label}
                      </div>
                      <div className="flex flex-1 flex-wrap items-center gap-1.5 p-1.5">
                        {row.items.length === 0 ? (
                          <span className="pointer-events-none px-1 text-[0.6875rem] font-semibold text-white/60">
                            Drop here
                          </span>
                        ) : (
                          row.items.map((item, itemIdx) =>
                            renderPosterTile(item, row.id, itemIdx)
                          )
                        )}
                      </div>
                    </div>

                    {editingTiers ? (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/50 p-2">
                        <input
                          type="text"
                          maxLength={10}
                          value={row.label}
                          onChange={(e) => renameTier(row.id, e.target.value)}
                          aria-label="Tier label"
                          className="w-16 rounded-lg bg-white px-2 py-1 text-[0.875rem] font-extrabold text-ink-primary"
                        />
                        <div className="flex gap-1">
                          {TIER_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              aria-label={`Set tier color ${c}`}
                              onClick={() => recolorTier(row.id, c)}
                              className={`h-5 w-5 rounded-full cursor-pointer ${
                                row.color === c ? "ring-2 ring-white" : ""
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveTierRow(idx, -1)}
                            disabled={idx === 0}
                            className="h-7 w-7 rounded bg-white/15 text-white text-[0.75rem] font-bold disabled:opacity-35 cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveTierRow(idx, 1)}
                            disabled={idx === tiers.length - 1}
                            className="h-7 w-7 rounded bg-white/15 text-white text-[0.75rem] font-bold disabled:opacity-35 cursor-pointer"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTierRow(row.id)}
                            disabled={tiers.length <= 1}
                            className="h-7 rounded bg-danger px-2 text-white text-[0.6875rem] font-bold disabled:opacity-35 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}
                {editingTiers && tiers.length < 8 ? (
                  <button
                    type="button"
                    onClick={addCustomTier}
                    className="mt-1 min-h-9 rounded-xl border border-dashed border-white/50 text-[0.75rem] font-extrabold text-white hover:bg-white/10 cursor-pointer"
                  >
                    + Add custom tier
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* Tap-to-move bar for Tier List mode */}
        {!rankingMode && selected ? (
          <div className="mt-2.5 rounded-2xl border border-amber-brand bg-surface-tint p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate text-[0.75rem] font-extrabold text-ink-primary">
                {(() => {
                  const sourceList =
                    selected.from === "unranked"
                      ? unranked
                      : tiers.find((t) => t.id === selected.from)?.items ?? [];
                  return (
                    sourceList.find((m) => m.id === selected.itemId)?.title ??
                    "Move movie"
                  );
                })()}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => nudgeItem(selected.itemId, selected.from, -1)}
                  className="min-h-8 rounded-full bg-white px-2.5 text-[0.75rem] font-extrabold text-ink-primary shadow-xs cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => nudgeItem(selected.itemId, selected.from, 1)}
                  className="min-h-8 rounded-full bg-white px-2.5 text-[0.75rem] font-extrabold text-ink-primary shadow-xs cursor-pointer"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => removeItemById(selected.itemId, selected.from)}
                  className="min-h-8 rounded-full bg-danger-bg px-2.5 text-[0.75rem] font-extrabold text-danger cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {tiers.map((row) => (
                <button
                  key={`mv-${row.id}`}
                  type="button"
                  onClick={() => moveItem(selected.itemId, selected.from, row.id)}
                  className="min-h-8 rounded-full px-2.5 text-[0.6875rem] font-extrabold text-ink-primary cursor-pointer"
                  style={{ backgroundColor: row.color }}
                >
                  {row.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => moveItem(selected.itemId, selected.from, "unranked")}
                className="min-h-8 rounded-full bg-white px-2.5 text-[0.6875rem] font-extrabold text-ink-secondary cursor-pointer"
              >
                Pool
              </button>
            </div>
          </div>
        ) : null}

        {/* Unranked Pool (only shown in Tier List mode) */}
        {!rankingMode ? (
          <div
            data-drop-zone="unranked"
            className={`mt-2.5 min-h-[78px] rounded-2xl border border-dashed p-2.5 transition-colors ${
              dropTarget === "unranked"
                ? "border-violet-brand bg-violet-brand/10"
                : "border-surface-border-strong bg-surface-soft"
            }`}
          >
            <p className="mb-1.5 text-[0.6875rem] font-extrabold text-ink-secondary">
              Unranked pool ({unranked.length}) · drag up or tap a movie
            </p>
            <div className="flex flex-wrap gap-1.5">
              {unranked.length === 0 ? (
                <span className="text-[0.75rem] font-semibold text-ink-muted">
                  Add movies below to start ranking.
                </span>
              ) : (
                unranked.map((item, idx) =>
                  renderPosterTile(item, "unranked", idx)
                )
              )}
            </div>
          </div>
        ) : null}

        {/* Extra options (subtitle & public link) tucked neatly */}
        <details className="mt-2.5 rounded-2xl border border-surface-border bg-surface-soft">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[0.75rem] font-extrabold text-ink-primary">
            <span>
              More options · {countTierMovies(tiers, unranked)} movies
            </span>
            <span className="text-ink-muted">▾</span>
          </summary>
          <div className="space-y-2 border-t border-surface-border px-3 py-2.5">
            <input
              type="text"
              maxLength={120}
              value={subtitle}
              onChange={(e) => {
                setSubtitle(e.target.value);
                markDirty();
              }}
              placeholder="Optional subtitle (e.g. Top watches of 2026)"
              aria-label="Subtitle"
              className="w-full rounded-xl border border-surface-border-strong bg-white px-3 py-1.5 text-[1rem] font-semibold text-ink-primary focus:border-violet-brand focus:outline-none"
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[0.75rem] font-bold text-ink-primary">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => {
                  setIsPublic(e.target.checked);
                  markDirty();
                }}
                className="h-4 w-4 accent-violet-brand"
              />
              <span>Public share link</span>
            </label>
          </div>
        </details>

        {/* Share & Export actions */}
        <div className="mt-3.5 flex flex-col gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            fullWidth
            onClick={() => setStoryOpen(true)}
          >
            {rankingMode ? "Share Ranking Story Card" : "Share Tier List Story Card"}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleCopyShare}
            >
              {copied ? "Copied!" : "Copy share link"}
            </Button>
            <Link
              href={`/t/${activeList.slug}`}
              className={buttonClasses({ variant: "secondary", size: "md" })}
            >
              View public
            </Link>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            onClick={handleDeleteActive}
          >
            Delete this list
          </Button>
        </div>

        {status ? (
          <p role="status" className="mt-2 text-[0.8125rem] font-bold text-success">
            {status}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-[0.8125rem] font-semibold text-danger">
            {error}
          </p>
        ) : null}
      </Card>

      {/* Add Movies Card */}
      <Card as="section" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
            Add movies
          </h2>
          <div className="flex gap-1" role="tablist" aria-label="TMDB movie list">
            {(
              [
                { id: "trending", label: "Trending" },
                { id: "popular", label: "Popular" },
                { id: "top_rated", label: "Top Rated" },
              ] as const
            ).map((tab) => {
              const active = tmdbList === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTmdbList(tab.id)}
                  className={`press-tactile min-h-8 rounded-full px-2.5 text-[0.6875rem] font-extrabold cursor-pointer ${
                    active
                      ? "bg-ink-primary text-white"
                      : "bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {trending.length > 0 ? (
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {trending.map((m) => (
              <button
                key={`tt-${m.tmdb_id}`}
                type="button"
                onClick={() => addMovie(m)}
                className="press-tactile flex w-[64px] shrink-0 flex-col gap-0.5 text-left cursor-pointer"
              >
                <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-surface-soft">
                  {m.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w185${m.poster_path}`}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <span className="truncate text-[0.625rem] font-bold text-ink-primary">
                  + {m.title}
                </span>
              </button>
            ))}
          </div>
        ) : null}

        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            if (e.target.value.trim().length < 2) setResults([]);
          }}
          placeholder="Search TMDB movies..."
          className="mt-2.5 w-full rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none"
        />
        {searching ? (
          <p className="mt-1 text-[0.75rem] text-ink-muted">Searching…</p>
        ) : null}
        {results.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1 rounded-xl border border-surface-border bg-surface-soft p-1.5">
            {results.map((m) => (
              <li key={m.tmdb_id}>
                <button
                  type="button"
                  onClick={() => addMovie(m)}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg bg-white px-2 py-1 text-left hover:bg-[#eee8f9] cursor-pointer"
                >
                  {m.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${m.poster_path}`}
                      alt=""
                      className="h-9 w-6 shrink-0 rounded object-cover"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-bold text-ink-primary">
                    {m.title} {m.year ? `(${m.year})` : ""}
                  </span>
                  <span className="text-[0.6875rem] font-extrabold text-violet-deep">
                    + Add
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <details className="mt-2.5 rounded-xl border border-surface-border bg-surface-soft">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[0.75rem] font-extrabold text-ink-primary">
            <span>+ Add custom movie / upload poster</span>
            <span className="text-ink-muted">▾</span>
          </summary>
          <div className="border-t border-surface-border p-2.5">
            <div className="grid grid-cols-[1fr_70px] gap-1.5">
              <input
                type="text"
                maxLength={100}
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Movie title"
                className="rounded-lg border border-surface-border-strong bg-white px-2.5 py-1.5 text-[1rem] font-semibold text-ink-primary"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={manualYear}
                onChange={(e) =>
                  setManualYear(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))
                }
                placeholder="Year"
                className="rounded-lg border border-surface-border-strong bg-white px-2 py-1.5 text-[1rem] font-semibold text-ink-primary"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="press-tactile min-h-9 rounded-full bg-white px-3 text-[0.75rem] font-extrabold text-violet-deep shadow-xs cursor-pointer"
              >
                {uploading ? "Uploading…" : "+ Poster image"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = manualTitle.trim();
                  if (!clean) return;
                  addMovie({
                    tmdb_id: null,
                    title: clean,
                    year: /^\d{4}$/.test(manualYear.trim())
                      ? manualYear.trim()
                      : null,
                    poster_path: null,
                  });
                  setManualTitle("");
                  setManualYear("");
                }}
                className="press-tactile min-h-9 rounded-full bg-ink-primary px-3 text-[0.75rem] font-extrabold text-white cursor-pointer"
              >
                Add title
              </button>
            </div>
          </div>
        </details>
      </Card>

      <TierStoryCardModal
        open={storyOpen}
        username={username}
        title={title}
        subtitle={subtitle}
        tiers={tiers}
        initialTheme={theme}
        shareUrl={`${origin}/t/${activeList.slug}`}
        onThemeChange={(nextTheme) => {
          setTheme(nextTheme);
          markDirty();
        }}
        onClose={() => setStoryOpen(false)}
      />
    </div>
  );
}
