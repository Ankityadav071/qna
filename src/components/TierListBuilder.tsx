"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LinkPendingLabel } from "@/components/LinkPendingLabel";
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

interface RemovedUndoState {
  item: TierMovieItem;
  from: string;
  index: number;
}

function ListTypeCards({
  creating,
  onCreate,
}: {
  creating: "tier" | "ranking" | null;
  onCreate: (mode: "tier" | "ranking") => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3">
      <button
        type="button"
        onClick={() => onCreate("tier")}
        disabled={creating !== null}
        className="press-tactile flex w-full items-center gap-3 rounded-2xl border border-surface-border bg-white p-3.5 text-left shadow-[var(--shadow-note)] hover:border-violet-brand disabled:opacity-60 cursor-pointer"
      >
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 flex-col justify-center gap-1 rounded-xl bg-ink-primary p-2"
        >
          <div className="flex items-center gap-1">
            <span className="h-2.5 w-3 rounded-xs bg-[#FF5E7E]" />
            <span className="h-2.5 flex-1 rounded-xs bg-white/30" />
          </div>
          <div className="flex items-center gap-1">
            <span className="h-2.5 w-3 rounded-xs bg-[#FFB443]" />
            <span className="h-2.5 w-6 rounded-xs bg-white/30" />
          </div>
          <div className="flex items-center gap-1">
            <span className="h-2.5 w-3 rounded-xs bg-[#7C3AED]" />
            <span className="h-2.5 w-4 rounded-xs bg-white/30" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[1rem] font-extrabold text-ink-primary">
            {creating === "tier" ? "Creating tier list…" : "New tier list"}
          </p>
          <p className="mt-0.5 text-[0.8125rem] text-ink-secondary">
            Sort movies into S / A / B / C / D rows.
          </p>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onCreate("ranking")}
        disabled={creating !== null}
        className="press-tactile flex w-full items-center gap-3 rounded-2xl border border-surface-border bg-white p-3.5 text-left shadow-[var(--shadow-note)] hover:border-violet-brand disabled:opacity-60 cursor-pointer"
      >
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 flex-col justify-center gap-1 rounded-xl bg-ink-primary p-2"
        >
          {[
            { label: "1", color: "#F5C451" },
            { label: "2", color: "#E2E8F0" },
            { label: "3", color: "#FB923C" },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-1">
              <span
                className="flex h-2.5 w-3 items-center justify-center rounded-xs text-[0.45rem] font-extrabold text-ink-primary"
                style={{ backgroundColor: row.color }}
              >
                {row.label}
              </span>
              <span className="h-2.5 flex-1 rounded-xs bg-white/30" />
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[1rem] font-extrabold text-ink-primary">
            {creating === "ranking" ? "Creating ranking…" : "New ranking"}
          </p>
          <p className="mt-0.5 text-[0.8125rem] text-ink-secondary">
            Order movies from #1 down to your last pick.
          </p>
        </div>
      </button>
    </div>
  );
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
  const [prevInitial, setPrevInitial] = useState<OwnedTierList[]>(initialLists);
  if (initialLists !== prevInitial) {
    setPrevInitial(initialLists);
    setLists(initialLists);
  }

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

  const [syncState, setSyncState] = useState<"saved" | "saving" | "error">(
    "saved"
  );
  const [dirty, setDirty] = useState(false);

  const [selected, setSelected] = useState<{ itemId: string; from: string } | null>(
    null
  );
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"lists" | "create" | "edit">(
    initialLists.length === 0 ? "create" : "lists"
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [undoState, setUndoState] = useState<RemovedUndoState | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const [dragState, setDragState] = useState<PointerDragState | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const dragRef = useRef<PointerDragState | null>(null);

  const itemSheetRef = useRef<HTMLDialogElement | null>(null);
  const tierSheetRef = useRef<HTMLDialogElement | null>(null);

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
  const [confirmDeleteList, setConfirmDeleteList] = useState(false);

  const rankingMode = isRankingList(tiers);
  const activeTheme = getStoryTheme(theme);

  const selectedItem = (() => {
    if (!selected) return null;
    const pool =
      selected.from === "unranked"
        ? unranked
        : tiers.find((t) => t.id === selected.from)?.items ?? [];
    const idx = pool.findIndex((m) => m.id === selected.itemId);
    if (idx < 0) return null;
    return { item: pool[idx], index: idx, total: pool.length };
  })();

  const editingTierIdx = editingTierId
    ? tiers.findIndex((t) => t.id === editingTierId)
    : -1;
  const editingTier = editingTierIdx >= 0 ? tiers[editingTierIdx] : null;

  useEffect(() => {
    const dialog = itemSheetRef.current;
    if (!dialog) return;
    if (selectedItem && !dialog.open) {
      dialog.showModal();
    } else if (!selectedItem && dialog.open) {
      dialog.close();
    }
  }, [selectedItem]);

  useEffect(() => {
    const dialog = tierSheetRef.current;
    if (!dialog) return;
    if (editingTier && !dialog.open) {
      dialog.showModal();
    } else if (!editingTier && dialog.open) {
      dialog.close();
    }
  }, [editingTier]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  function loadListIntoEditor(list: OwnedTierList) {
    setActiveId(list.id);
    setSelected(null);
    setEditingTierId(null);
    setActiveView("edit");
    setConfirmDeleteList(false);
    setDirty(false);
    setSyncState("saved");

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
      setSyncState("error");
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

  const persistList = useCallback(
    async (
      listId: string,
      payload: {
        title: string;
        subtitle: string | null;
        is_public: boolean;
        theme: StoryThemeId;
        tiers: TierRow[];
        unranked: TierMovieItem[];
      }
    ) => {
      setSyncState("saving");
      try {
        const supabase = createClient();
        const updatedAt = new Date().toISOString();
        const { error: upErr } = await supabase
          .from("tier_lists")
          .update({ ...payload, updated_at: updatedAt })
          .eq("id", listId);

        if (upErr) {
          setSyncState("error");
          return;
        }
        setLists((prev) =>
          prev.map((l) =>
            l.id === listId ? { ...l, ...payload, updated_at: updatedAt } : l
          )
        );
        try {
          window.localStorage.removeItem(`qna_tier_${listId}`);
        } catch {
          // ignore
        }
        setDirty(false);
        setSyncState("saved");
      } catch {
        setSyncState("error");
      }
    },
    []
  );

  function buildPayload() {
    return {
      title: title.trim() || "Untitled List",
      subtitle: subtitle.trim() || null,
      is_public: isPublic,
      theme,
      tiers,
      unranked,
    };
  }

  function retrySave() {
    if (!activeList) return;
    void persistList(activeList.id, buildPayload());
  }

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

    const timer = window.setTimeout(() => {
      void persistList(activeList.id, payload);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [activeList, dirty, title, subtitle, isPublic, theme, tiers, unranked, persistList]);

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
        setError("Couldn’t create list right now. Please try again.");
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
          ? "Ranking list created! Add movies below."
          : "Tier list created! Add movies below."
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
    setConfirmDeleteList(false);
    if (next[0]) {
      loadListIntoEditor(next[0]);
      setActiveView("lists");
    } else {
      setActiveId(null);
      setActiveView("create");
    }
    setStatus("List deleted.");
    try {
      window.localStorage.removeItem(`qna_tier_${targetId}`);
    } catch {
      // ignore
    }
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("tier_lists")
      .delete()
      .eq("id", targetId);
    if (delErr) {
      setError("Couldn’t delete that list right now.");
    }
    router.refresh();
  }

  function addMovie(item: Omit<TierMovieItem, "id">) {
    const newItem: TierMovieItem = { ...item, id: makeItemId() };
    if (rankingMode) {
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
    setStatus(`Added “${item.title}”.`);
    markDirty();
  }

  async function handleCustomUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanTitle = manualTitle.trim();
    if (!cleanTitle) {
      setError("Enter a movie title first, then upload its poster.");
      e.target.value = "";
      return;
    }
    const cleanYear = /^\d{4}$/.test(manualYear.trim())
      ? manualYear.trim()
      : null;

    setUploading(true);
    setError("");
    try {
      const { blob, ext, contentType } = await resizeMoviePoster(file);
      const path = `${userId}/tier-${Date.now()}-${Math.floor(
        Math.random() * 1000
      )}.${ext}`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("movie-posters")
        .upload(path, blob, { contentType, upsert: true });
      if (upErr) {
        setError("Couldn’t upload poster image.");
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
    insertIndex?: number,
    keepSelected = true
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
    setSelected(keepSelected ? { itemId: moving.id, from: to } : null);
    markDirty();
  }

  function nudgeItem(itemId: string, from: string, dir: -1 | 1, keepSelected = true) {
    const list =
      from === "unranked"
        ? unranked
        : tiers.find((r) => r.id === from)?.items || [];
    const idx = list.findIndex((i) => i.id === itemId);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    moveItem(itemId, from, from, nextIdx, keepSelected);
  }

  function removeItemById(itemId: string, from: string) {
    const list =
      from === "unranked"
        ? unranked
        : tiers.find((r) => r.id === from)?.items || [];
    const idx = list.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const removed = list[idx];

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

    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoState({ item: removed, from, index: idx });
    undoTimerRef.current = window.setTimeout(() => setUndoState(null), 6000);
    markDirty();
  }

  function handleUndoRemove() {
    if (!undoState) return;
    const { item, from, index } = undoState;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoState(null);

    if (from === "unranked") {
      setUnranked((prev) => {
        const copy = [...prev];
        copy.splice(Math.max(0, Math.min(index, copy.length)), 0, item);
        return copy;
      });
    } else {
      setTiers((prev) =>
        prev.map((r) => {
          if (r.id !== from) return r;
          const copy = [...r.items];
          copy.splice(Math.max(0, Math.min(index, copy.length)), 0, item);
          return { ...r, items: copy };
        })
      );
    }
    setStatus(`Restored “${item.title}”.`);
    markDirty();
  }

  // Pointer-based touch + mouse drag-and-drop (extra alongside tap sheets)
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
    dragRef.current = {
      item,
      from,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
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
        moveItem(curr.item.id, curr.from, hit.zone, hit.index, false);
      }
      setDragState(null);
      setDropTarget(null);
    } else if (!rankingMode) {
      setSelected({ itemId: curr.item.id, from: curr.from });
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
    const newId = makeTierId();
    setTiers((prev) => [
      ...prev,
      { id: newId, label: "NEW", color, items: [] },
    ]);
    setEditingTierId(newId);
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
    setEditingTierId(null);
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
      <button
        key={item.id}
        type="button"
        data-drop-zone={containerId}
        data-drop-idx={idx}
        onPointerDown={(e) => onTilePointerDown(e, item, containerId)}
        onPointerMove={onTilePointerMove}
        onPointerUp={onTilePointerUp}
        onPointerCancel={onTilePointerUp}
        onClick={(e) => {
          // Pointer events handle mouse/touch taps; keep click for keyboard activation.
          if (e.detail === 0) {
            setSelected({ itemId: item.id, from: containerId });
          }
        }}
        style={{ touchAction: "none" }}
        aria-label={`Move ${item.title}`}
        title={item.title}
        className={`relative h-[68px] w-[48px] min-h-11 min-w-11 shrink-0 overflow-hidden rounded-lg border p-0 select-none cursor-grab active:cursor-grabbing transition-transform ${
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
          <span className="pointer-events-none flex h-full w-full items-center justify-center bg-slate-700 p-1 text-center text-[0.6875rem] leading-tight font-bold text-white">
            {item.title.slice(0, 12)}
          </span>
        )}
      </button>
    );
  }

  async function handleCopyListLink(slug: string) {
    setCopiedSlug(slug);
    window.setTimeout(() => setCopiedSlug((curr) => (curr === slug ? null : curr)), 1800);
    try {
      await navigator.clipboard.writeText(`${origin}/t/${slug}`);
      setStatus("Share link copied!");
    } catch {
      setStatus(`Copy: ${origin}/t/${slug}`);
    }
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

      {/* Same 2-tab pill switcher as Movies & Games so saved lists and creation never mix */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-full bg-white/95 p-1 shadow-[var(--shadow-note)]"
        role="tablist"
        aria-label="Tier lists view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeView === "lists" || activeView === "edit"}
          onClick={() => {
            setError("");
            setActiveView("lists");
          }}
          className={`press-tactile min-h-11 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            activeView === "lists" || activeView === "edit"
              ? "bg-ink-primary text-white shadow-sm"
              : "text-ink-secondary hover:text-ink-primary"
          }`}
        >
          My Lists ({lists.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === "create"}
          onClick={() => {
            setError("");
            setActiveView("create");
          }}
          className={`press-tactile min-h-11 rounded-full text-[0.8125rem] font-extrabold cursor-pointer ${
            activeView === "create"
              ? "bg-violet-brand text-white shadow-sm"
              : "text-ink-secondary hover:text-ink-primary"
          }`}
        >
          + Create New
        </button>
      </div>

      {/* Create New Tab — ONLY new list creation */}
      {activeView === "create" ? (
        <Card as="section" padding="lg" className="animate-hero-rise">
          <div className="text-center">
            <h1 className="text-section text-ink-primary">
              Create New List
            </h1>
            <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
              Pick a format to build a shareable movie list.
            </p>
          </div>
          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-danger-bg px-3 py-2 text-[0.8125rem] font-semibold text-danger"
            >
              {error}
            </p>
          ) : null}
          <div className="mt-5">
            <ListTypeCards creating={creating} onCreate={handleCreateList} />
          </div>
        </Card>
      ) : null}

      {/* My Lists Tab — ONLY already-created lists, clearly separated */}
      {activeView === "lists" ? (
        lists.length === 0 ? (
          <Card as="section" padding="lg" className="animate-hero-rise text-center">
            <h2 className="text-[1.125rem] font-extrabold text-ink-primary">
              No lists yet
            </h2>
            <p className="mt-1.5 text-[0.875rem] text-ink-secondary">
              Create a Tier List (S/A/B/C/D) or a Ranking (#1, #2, #3…) to share on your Story.
            </p>
            <div className="mt-4">
              <Button
                type="button"
                variant="primary"
                size="md"
                fullWidth
                onClick={() => setActiveView("create")}
              >
                + Create your first list
              </Button>
            </div>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {status ? (
              <p
                role="status"
                className="rounded-2xl border border-success/40 bg-success-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-success"
              >
                {status}
              </p>
            ) : null}
            <ul className="flex flex-col gap-3" aria-label="Your saved lists">
              {lists.map((l) => {
                const isRank = isRankingList(l.tiers);
                const movieCount = countTierMovies(l.tiers, l.unranked);
                return (
                  <li key={l.id} className="animate-inbox-pop">
                    <Card as="article" padding="md">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.8125rem] font-extrabold text-violet-deep">
                            {isRank ? "Ranking" : "Tier list"} · {movieCount}{" "}
                            {movieCount === 1 ? "movie" : "movies"}
                          </p>
                          <h2 className="mt-0.5 truncate text-[1.125rem] font-extrabold text-ink-primary">
                            {l.title}
                          </h2>
                          {l.subtitle ? (
                            <p className="mt-0.5 truncate text-[0.8125rem] text-ink-secondary">
                              {l.subtitle}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-col gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          fullWidth
                          onClick={() => loadListIntoEditor(l)}
                        >
                          Edit list
                        </Button>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="md"
                            onClick={() => handleCopyListLink(l.slug)}
                          >
                            {copiedSlug === l.slug ? "Copied!" : "Copy link"}
                          </Button>
                          <Link
                            href={`/t/${l.slug}`}
                            className={buttonClasses({ variant: "secondary", size: "md" })}
                          >
                            <LinkPendingLabel>View public</LinkPendingLabel>
                          </Link>
                        </div>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </div>
        )
      ) : null}

      {/* Floating ghost poster while dragging on touch or mouse */}
      {dragState?.active ? (
        <div
          className="pointer-events-none fixed z-50 h-[68px] w-[48px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg border-2 border-amber-brand shadow-2xl"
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
              <div className="flex h-full w-full items-center justify-center bg-slate-800 p-1 text-center text-[0.6875rem] font-bold text-white">
                {dragState.item.title.slice(0, 10)}
              </div>
            );
          })()}
        </div>
      ) : null}

      {/* Main Editor Card (only shown when editing a selected list) */}
      {activeView === "edit" && activeList ? (
      <>
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setError("");
              setActiveView("lists");
            }}
            className="press-tactile inline-flex min-h-11 items-center rounded-full border border-surface-border-strong bg-surface-soft px-3.5 text-[0.8125rem] font-extrabold text-ink-primary cursor-pointer"
          >
            ← All lists
          </button>

          <div className="flex items-center gap-2">
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-extrabold ${
                syncState === "error"
                  ? "bg-danger-bg text-danger"
                  : syncState === "saving"
                  ? "bg-surface-soft text-violet-deep"
                  : "bg-success-bg text-success"
              }`}
            >
              {syncState === "saving"
                ? "Saving…"
                : syncState === "error"
                ? "Couldn’t save"
                : "Saved"}
            </span>
            {syncState === "error" ? (
              <button
                type="button"
                onClick={retrySave}
                className="press-tactile inline-flex min-h-11 items-center rounded-full border border-danger/50 bg-white px-3 text-[0.8125rem] font-extrabold text-danger cursor-pointer"
              >
                Retry
              </button>
            ) : null}
          </div>
        </div>

        <input
          type="text"
          maxLength={100}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            markDirty();
          }}
          aria-label="List title"
          className="mt-3 min-h-12 w-full rounded-xl border border-surface-border-strong bg-white px-3.5 py-2 text-[1rem] font-extrabold text-ink-primary focus:border-violet-brand focus:outline-none"
        />

        {/* Theme swatches */}
        <div
          className="mt-3 flex items-center gap-2 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Board theme"
        >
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
                className={`press-tactile inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-[0.8125rem] font-extrabold cursor-pointer ${
                  active
                    ? "border-ink-primary bg-ink-primary text-white"
                    : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ background: item.previewCss }}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Helper caption */}
        <p className="mt-3 text-[0.8125rem] font-semibold text-ink-secondary">
          {rankingMode
            ? "Drag handle or tap arrows to reorder. Tap ••• for more."
            : "Tap any movie to move or remove it. Drag works too."}
        </p>

        {/* Live Themed Board Frame */}
        <div
          className="mt-2 rounded-2xl p-2 shadow-[var(--shadow-note)] transition-all"
          style={{ background: activeTheme.previewCss }}
        >
          <div className="flex flex-col gap-2 rounded-xl bg-black/55 p-2">
            {rankingMode ? (
              (tiers[0]?.items || []).length === 0 ? (
                <p className="py-8 text-center text-[0.9375rem] font-semibold text-white/85">
                  Add movies below to start your #1 ranking.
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
                  const totalItems = tiers[0]?.items.length || 0;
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
                      className={`rounded-xl bg-white/14 p-2.5 select-none cursor-grab active:cursor-grabbing ${
                        isDragging ? "opacity-45 ring-2 ring-amber-brand" : ""
                      }`}
                    >
                      {/* Row 1: Rank number, poster, and full-width title/year (never wraps vertically) */}
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[1rem] font-extrabold"
                          style={{
                            backgroundColor:
                              idx === 0
                                ? "#F5C451"
                                : idx === 1
                                ? "#E2E8F0"
                                : idx === 2
                                ? "#FB923C"
                                : "rgba(255,255,255,0.22)",
                            color: idx <= 2 ? "#181126" : "#FFFFFF",
                          }}
                        >
                          {idx + 1}
                        </span>
                        {pUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={pUrl}
                            alt={item.title}
                            draggable={false}
                            className="pointer-events-none h-14 w-10 shrink-0 rounded-md object-cover"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 break-words text-[0.9375rem] leading-[1.25] font-extrabold text-white">
                            {item.title}
                          </p>
                          {item.year ? (
                            <p className="mt-0.5 text-[0.8125rem] font-semibold text-white/75">
                              {item.year}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {/* Row 2: Drag handle + large 44px reorder/menu buttons */}
                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/15 pt-2">
                        <span
                          aria-hidden="true"
                          className="inline-flex min-h-11 items-center gap-1.5 px-1 text-[0.8125rem] font-bold text-white/75"
                          title="Drag to reorder"
                        >
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                            <circle cx="5" cy="4" r="1.4" />
                            <circle cx="11" cy="4" r="1.4" />
                            <circle cx="5" cy="8" r="1.4" />
                            <circle cx="11" cy="8" r="1.4" />
                            <circle cx="5" cy="12" r="1.4" />
                            <circle cx="11" cy="12" r="1.4" />
                          </svg>
                          <span>Drag</span>
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Move ${item.title} up`}
                            disabled={idx === 0}
                            onClick={() => nudgeItem(item.id, RANKING_ROW_ID, -1, false)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/18 text-[1rem] font-bold text-white disabled:opacity-30 cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${item.title} down`}
                            disabled={idx === totalItems - 1}
                            onClick={() => nudgeItem(item.id, RANKING_ROW_ID, 1, false)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/18 text-[1rem] font-bold text-white disabled:opacity-30 cursor-pointer"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            aria-label={`More actions for ${item.title}`}
                            onClick={() =>
                              setSelected({ itemId: item.id, from: RANKING_ROW_ID })
                            }
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/18 text-[1rem] font-extrabold text-white cursor-pointer"
                          >
                            ⋯
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              <>
                {tiers.map((row) => (
                  <div key={row.id} className="flex flex-col gap-1">
                    <div
                      data-drop-zone={row.id}
                      className={`flex min-h-[84px] items-stretch overflow-hidden rounded-xl bg-white/10 transition-all ${
                        dropTarget === row.id ? "ring-2 ring-amber-brand bg-white/20" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setEditingTierId(row.id)}
                        aria-label={`Edit tier ${row.label}`}
                        className="flex w-14 shrink-0 flex-col items-center justify-center gap-1 px-1 text-center text-[0.9375rem] font-extrabold text-ink-primary cursor-pointer"
                        style={{ backgroundColor: row.color }}
                      >
                        <span className="max-w-full truncate">{row.label}</span>
                        <svg
                          aria-hidden="true"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="opacity-75"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                      </button>
                      <div className="flex flex-1 flex-wrap items-center gap-2 p-2">
                        {row.items.length === 0 ? (
                          <span className="pointer-events-none px-1 text-[0.8125rem] font-semibold text-white/65">
                            Empty tier
                          </span>
                        ) : (
                          row.items.map((item, itemIdx) =>
                            renderPosterTile(item, row.id, itemIdx)
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {tiers.length < 8 ? (
                  <button
                    type="button"
                    onClick={addCustomTier}
                    className="mt-1 min-h-11 rounded-xl border border-dashed border-white/50 text-[0.8125rem] font-extrabold text-white hover:bg-white/10 cursor-pointer"
                  >
                    + Add tier
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* Undo banner when a movie is removed */}
        {undoState ? (
          <div
            role="status"
            aria-live="polite"
            className="animate-pop-badge mt-3 flex items-center justify-between gap-2 rounded-2xl border border-ink-primary/15 bg-ink-primary px-3.5 py-2 text-white"
          >
            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-bold">
              Removed “{undoState.item.title}”.
            </span>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="press-tactile inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-4 text-[0.8125rem] font-extrabold text-ink-primary cursor-pointer"
            >
              Undo
            </button>
          </div>
        ) : null}

        {/* Unranked Pool (only shown in Tier List mode) */}
        {!rankingMode ? (
          <div
            data-drop-zone="unranked"
            className={`mt-3 min-h-[88px] rounded-2xl border border-dashed p-3 transition-colors ${
              dropTarget === "unranked"
                ? "border-violet-brand bg-violet-brand/10"
                : "border-surface-border-strong bg-surface-soft"
            }`}
          >
            <p className="mb-2 text-[0.8125rem] font-extrabold text-ink-secondary">
              Unranked ({unranked.length}) · tap a movie to place it
            </p>
            <div className="flex flex-wrap gap-2">
              {unranked.length === 0 ? (
                <span className="text-[0.8125rem] font-semibold text-ink-muted">
                  Add movies below to start sorting.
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
        <details className="mt-3 rounded-2xl border border-surface-border bg-surface-soft">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3.5 py-2 text-[0.8125rem] font-extrabold text-ink-primary">
            <span>
              More options · {countTierMovies(tiers, unranked)} movies
            </span>
            <span className="text-ink-muted" aria-hidden="true">▾</span>
          </summary>
          <div className="space-y-3 border-t border-surface-border px-3.5 py-3">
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
              className="min-h-11 w-full rounded-xl border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-semibold text-ink-primary focus:border-violet-brand focus:outline-none"
            />
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.875rem] font-bold text-ink-primary">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => {
                  setIsPublic(e.target.checked);
                  markDirty();
                }}
                className="h-5 w-5 accent-violet-brand"
              />
              <span>Public share link</span>
            </label>
          </div>
        </details>

        {/* Share & Export actions (1 main CTA + quieter secondary actions) */}
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            fullWidth
            onClick={() => setStoryOpen(true)}
          >
            {rankingMode ? "Share ranking story" : "Share tier list story"}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleCopyShare}
            >
              {copied ? "Copied!" : "Copy link"}
            </Button>
            <Link
              href={`/t/${activeList.slug}`}
              className={buttonClasses({ variant: "secondary", size: "md" })}
            >
              <LinkPendingLabel>View public</LinkPendingLabel>
            </Link>
          </div>
          {confirmDeleteList ? (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setConfirmDeleteList(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                onClick={handleDeleteActive}
              >
                Confirm delete
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="md"
              fullWidth
              onClick={() => setConfirmDeleteList(true)}
            >
              Delete this list
            </Button>
          )}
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
          <h2 className="text-[1.125rem] font-extrabold text-ink-primary">
            Add movies
          </h2>
          <div className="flex gap-1.5" role="tablist" aria-label="TMDB movie list">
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
                  className={`press-tactile min-h-11 rounded-full px-3 text-[0.8125rem] font-extrabold cursor-pointer ${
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
          <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
            {trending.map((m) => (
              <button
                key={`tt-${m.tmdb_id}`}
                type="button"
                onClick={() => addMovie(m)}
                className="press-tactile flex w-[76px] shrink-0 flex-col gap-1 text-left cursor-pointer"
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
                <span className="truncate text-[0.8125rem] font-bold text-ink-primary">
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
          aria-label="Search TMDB movies"
          className="mt-3 min-h-12 w-full rounded-xl border border-surface-border-strong bg-white px-3.5 py-2 text-[1rem] font-semibold text-ink-primary placeholder:text-ink-muted/75 focus:border-violet-brand focus:outline-none"
        />
        {searching ? (
          <p className="mt-1.5 text-[0.8125rem] text-ink-muted">Searching…</p>
        ) : null}
        {results.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1.5 rounded-xl border border-surface-border bg-surface-soft p-2">
            {results.map((m) => (
              <li key={m.tmdb_id}>
                <button
                  type="button"
                  onClick={() => addMovie(m)}
                  className="flex min-h-12 w-full items-center gap-2.5 rounded-lg bg-white px-2.5 py-1.5 text-left hover:bg-[#eee8f9] cursor-pointer"
                >
                  {m.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${m.poster_path}`}
                      alt=""
                      className="h-10 w-7 shrink-0 rounded object-cover"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-[0.875rem] font-bold text-ink-primary">
                    {m.title} {m.year ? `(${m.year})` : ""}
                  </span>
                  <span className="shrink-0 text-[0.8125rem] font-extrabold text-violet-deep">
                    + Add
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <details className="mt-3 rounded-xl border border-surface-border bg-surface-soft">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3.5 py-2 text-[0.8125rem] font-extrabold text-ink-primary">
            <span>+ Add custom movie / upload poster</span>
            <span className="text-ink-muted" aria-hidden="true">▾</span>
          </summary>
          <div className="border-t border-surface-border p-3">
            <div className="grid grid-cols-[1fr_84px] gap-2">
              <input
                type="text"
                maxLength={100}
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Movie title"
                aria-label="Custom movie title"
                className="min-h-11 rounded-lg border border-surface-border-strong bg-white px-3 py-2 text-[1rem] font-semibold text-ink-primary"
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
                aria-label="Custom movie year"
                className="min-h-11 rounded-lg border border-surface-border-strong bg-white px-2.5 py-2 text-[1rem] font-semibold text-ink-primary"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="press-tactile min-h-11 rounded-full border border-surface-border-strong bg-white px-4 text-[0.8125rem] font-extrabold text-violet-deep cursor-pointer"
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
                className="press-tactile min-h-11 rounded-full bg-ink-primary px-4 text-[0.8125rem] font-extrabold text-white cursor-pointer"
              >
                Add title
              </button>
            </div>
          </div>
        </details>
      </Card>
      </>
      ) : null}

      {/* Bottom Sheet: Move / Remove Movie (Tier & Ranking modes) */}
      <dialog
        ref={itemSheetRef}
        className="bottom-sheet"
        aria-labelledby="move-movie-title"
        onClose={() => setSelected(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setSelected(null);
        }}
      >
        {selectedItem && selected ? (
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {(() => {
                  const url = getPosterDisplayUrl(
                    selectedItem.item.poster_path,
                    selectedItem.item.custom_poster_url,
                    "w185"
                  );
                  return url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={url}
                      alt=""
                      className="h-14 w-10 shrink-0 rounded-md object-cover"
                    />
                  ) : null;
                })()}
                <div className="min-w-0">
                  <h2
                    id="move-movie-title"
                    className="truncate text-[1.125rem] font-extrabold text-ink-primary"
                  >
                    {selectedItem.item.title}
                  </h2>
                  {selectedItem.item.year ? (
                    <p className="text-[0.8125rem] font-semibold text-ink-secondary">
                      {selectedItem.item.year}
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary cursor-pointer"
              >
                ×
              </button>
            </div>

            {!rankingMode ? (
              <div className="mt-4">
                <p className="mb-2 text-[0.8125rem] font-extrabold text-ink-secondary">
                  Move to tier
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {tiers.map((row) => (
                    <button
                      key={`sheet-mv-${row.id}`}
                      type="button"
                      onClick={() => {
                        moveItem(selected.itemId, selected.from, row.id, undefined, false);
                      }}
                      className="press-tactile min-h-12 rounded-xl px-3 text-[0.9375rem] font-extrabold text-ink-primary cursor-pointer"
                      style={{ backgroundColor: row.color }}
                    >
                      {row.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      moveItem(selected.itemId, selected.from, "unranked", undefined, false);
                    }}
                    className="press-tactile min-h-12 rounded-xl border border-surface-border-strong bg-surface-soft px-3 text-[0.8125rem] font-extrabold text-ink-primary cursor-pointer"
                  >
                    Unranked
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <p className="mb-2 text-[0.8125rem] font-extrabold text-ink-secondary">
                  Position #{selectedItem.index + 1} of {selectedItem.total}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={selectedItem.index === 0}
                    onClick={() => {
                      moveItem(selected.itemId, selected.from, selected.from, 0, false);
                    }}
                    className="press-tactile min-h-11 rounded-xl border border-surface-border-strong bg-surface-soft px-3 text-[0.8125rem] font-extrabold text-ink-primary disabled:opacity-40 cursor-pointer"
                  >
                    Move to #1
                  </button>
                  <button
                    type="button"
                    disabled={selectedItem.index === selectedItem.total - 1}
                    onClick={() => {
                      moveItem(
                        selected.itemId,
                        selected.from,
                        selected.from,
                        selectedItem.total - 1,
                        false
                      );
                    }}
                    className="press-tactile min-h-11 rounded-xl border border-surface-border-strong bg-surface-soft px-3 text-[0.8125rem] font-extrabold text-ink-primary disabled:opacity-40 cursor-pointer"
                  >
                    Move to last
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={selectedItem.index === 0}
                onClick={() => nudgeItem(selected.itemId, selected.from, -1, true)}
                className="press-tactile min-h-11 rounded-xl border border-surface-border-strong bg-white px-3 text-[0.8125rem] font-extrabold text-ink-primary disabled:opacity-40 cursor-pointer"
              >
                {rankingMode ? "↑ Move up" : "← Move left"}
              </button>
              <button
                type="button"
                disabled={selectedItem.index === selectedItem.total - 1}
                onClick={() => nudgeItem(selected.itemId, selected.from, 1, true)}
                className="press-tactile min-h-11 rounded-xl border border-surface-border-strong bg-white px-3 text-[0.8125rem] font-extrabold text-ink-primary disabled:opacity-40 cursor-pointer"
              >
                {rankingMode ? "↓ Move down" : "Move right →"}
              </button>
            </div>

            <div className="mt-3">
              <Button
                type="button"
                variant="danger"
                size="md"
                fullWidth
                onClick={() => removeItemById(selected.itemId, selected.from)}
              >
                Remove from list
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>

      {/* Bottom Sheet: Edit Tier (rename, color, reorder, delete) */}
      <dialog
        ref={tierSheetRef}
        className="bottom-sheet"
        aria-labelledby="edit-tier-title"
        onClose={() => setEditingTierId(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setEditingTierId(null);
        }}
      >
        {editingTier ? (
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="edit-tier-title"
                className="text-[1.125rem] font-extrabold text-ink-primary"
              >
                Edit tier
              </h2>
              <button
                type="button"
                onClick={() => setEditingTierId(null)}
                aria-label="Close tier editor"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-soft text-[1.125rem] font-bold text-ink-primary cursor-pointer"
              >
                ×
              </button>
            </div>

            <label className="mt-4 block text-[0.8125rem] font-extrabold text-ink-secondary">
              Tier name
              <input
                type="text"
                maxLength={10}
                value={editingTier.label}
                onChange={(e) => renameTier(editingTier.id, e.target.value)}
                className="mt-1.5 min-h-12 w-full rounded-xl border border-surface-border-strong bg-white px-3.5 text-[1rem] font-extrabold text-ink-primary focus:border-violet-brand focus:outline-none"
              />
            </label>

            <div className="mt-4">
              <p className="mb-2 text-[0.8125rem] font-extrabold text-ink-secondary">
                Tier color
              </p>
              <div className="flex flex-wrap gap-2">
                {TIER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Set tier color ${c}`}
                    aria-pressed={editingTier.color === c}
                    onClick={() => recolorTier(editingTier.id, c)}
                    className={`h-11 w-11 rounded-full cursor-pointer ${
                      editingTier.color === c
                        ? "ring-3 ring-ink-primary ring-offset-2"
                        : "border border-black/15"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={editingTierIdx <= 0}
                onClick={() => moveTierRow(editingTierIdx, -1)}
              >
                ↑ Move row up
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={editingTierIdx >= tiers.length - 1}
                onClick={() => moveTierRow(editingTierIdx, 1)}
              >
                ↓ Move row down
              </Button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="danger"
                size="md"
                disabled={tiers.length <= 1}
                onClick={() => deleteTierRow(editingTier.id)}
              >
                Delete tier
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => setEditingTierId(null)}
              >
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>

      {activeList ? (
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
      ) : null}
    </div>
  );
}
