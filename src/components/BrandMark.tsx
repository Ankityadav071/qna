import { BRAND_NAME } from "@/lib/brand";

interface BrandMarkProps {
  tone?: "light" | "dark";
  size?: "sm" | "md";
}

/**
 * Original geometric mark: a rounded folded paper note with an amber spark.
 * Designed independently of NGL or Instagram branding.
 */
export function BrandMark({ tone = "light", size = "md" }: BrandMarkProps) {
  const iconSize = size === "sm" ? 32 : 38;
  const glyphSize = size === "sm" ? 20 : 24;
  const wordClass = tone === "light" ? "text-white" : "text-ink-primary";
  const badgeClass =
    tone === "light"
      ? "bg-white text-violet-brand shadow-[0_6px_16px_-6px_rgb(24_17_38/0.35)]"
      : "bg-ink-primary text-white shadow-[0_6px_16px_-6px_rgb(24_17_38/0.25)]";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-2xl ${badgeClass}`}
        style={{ width: iconSize, height: iconSize }}
        aria-hidden="true"
      >
        <svg
          width={glyphSize}
          height={glyphSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3.5 6.8C3.5 4.97746 4.97746 3.5 6.8 3.5H17.2C19.0225 3.5 20.5 4.97746 20.5 6.8V14.4C20.5 16.2225 19.0225 17.7 17.2 17.7H12L6.9 21.1C6.24 21.54 5.35 21.07 5.35 20.27V17.7H6.8C4.97746 17.7 3.5 16.2225 3.5 14.4V6.8Z"
            fill="currentColor"
          />
          <path
            d="M14.7 5.6L15.8 8.4L18.6 9.5L15.8 10.6L14.7 13.4L13.6 10.6L10.8 9.5L13.6 8.4L14.7 5.6Z"
            fill="#FFB443"
          />
          <circle cx="8.6" cy="11.2" r="1.6" fill={tone === "light" ? "#FFFFFF" : "#FF5E7E"} />
        </svg>
      </span>
      <span
        className={`font-extrabold tracking-[-0.03em] ${
          size === "sm" ? "text-[1.0625rem]" : "text-[1.25rem]"
        } ${wordClass}`}
      >
        {BRAND_NAME}
      </span>
    </span>
  );
}
