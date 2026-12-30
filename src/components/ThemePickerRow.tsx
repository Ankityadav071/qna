"use client";

import { STORY_THEMES, type StoryThemeId } from "@/lib/story-card";

interface ThemePickerRowProps {
  value: StoryThemeId;
  onChange: (theme: StoryThemeId) => void;
  ariaLabel?: string;
  compact?: boolean;
}

/**
 * Shared horizontally scrollable theme rail supporting all 12 QNA themes
 * plus a one-tap shuffle button for fast discovery on mobile.
 */
export function ThemePickerRow({
  value,
  onChange,
  ariaLabel = "Story card theme",
  compact = false,
}: ThemePickerRowProps) {
  function pickRandomTheme() {
    const others = STORY_THEMES.filter((t) => t.id !== value);
    const pool = others.length > 0 ? others : STORY_THEMES;
    const next = pool[Math.floor(Math.random() * pool.length)];
    onChange(next.id);
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={pickRandomTheme}
        aria-label="Pick a random theme"
        title="Random theme"
        className={`press-tactile inline-flex shrink-0 items-center justify-center rounded-full border border-surface-border-strong bg-surface-soft font-extrabold text-ink-primary hover:bg-[#eee8f9] cursor-pointer ${
          compact ? "h-9 w-9 text-[0.875rem]" : "h-11 w-11 text-[1rem]"
        }`}
      >
        ↻
      </button>
      <div
        className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 snap-x"
        role="radiogroup"
        aria-label={ariaLabel}
      >
        {STORY_THEMES.map((item) => {
          const selected = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(item.id)}
              className={`press-tactile inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full border font-extrabold cursor-pointer ${
                compact
                  ? "min-h-9 px-2.5 text-[0.6875rem]"
                  : "min-h-11 px-3 text-[0.8125rem]"
              } ${
                selected
                  ? "border-ink-primary bg-ink-primary text-white shadow-xs"
                  : "border-surface-border-strong bg-surface-soft text-ink-primary hover:bg-[#eee8f9]"
              }`}
            >
              <span
                className={`rounded-full shadow-xs ${
                  compact ? "h-3 w-3" : "h-3.5 w-3.5"
                } ${
                  item.isTransparent
                    ? "border border-ink-primary/40"
                    : "border border-white/80"
                }`}
                style={{ background: item.previewCss }}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
