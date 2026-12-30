import { getPromptIconMeta } from "@/lib/prompt-icons";

interface PromptBadgeProps {
  icon?: string | null;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
  alt?: string;
}

function renderGlyph(id: string) {
  switch (id) {
    case "heart":
      return (
        <path
          d="M12 20s-7-4.4-9-8.7C1.5 8 3.6 4.8 7 4.8c2 0 3.4 1.1 5 2.8 1.6-1.7 3-2.8 5-2.8 3.4 0 5.5 3.2 4 6.5C19 15.6 12 20 12 20Z"
          fill="currentColor"
        />
      );
    case "music":
      return (
        <path
          d="M10 17.5a2.5 2.5 0 1 1-2-2.45V6.5l10-2v8.55a2.5 2.5 0 1 1-2-2.45V7.9l-6 1.2v8.4Z"
          fill="currentColor"
        />
      );
    case "coffee":
      return (
        <path
          d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Zm11 1.5h1.5a2.5 2.5 0 0 1 0 5H16v-5ZM8.5 5.5c0-1 1-1.5 1-2.5M12.5 5.5c0-1 1-1.5 1-2.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      );
    case "moon":
      return (
        <path
          d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z"
          fill="currentColor"
        />
      );
    case "bolt":
      return (
        <path d="M13 2 5 13h6l-1 9 9-12h-6l0-8Z" fill="currentColor" />
      );
    case "smile":
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.1" fill="none" />
          <circle cx="9" cy="10" r="1.3" fill="currentColor" />
          <circle cx="15" cy="10" r="1.3" fill="currentColor" />
          <path d="M8.5 14.3c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case "star":
      return (
        <path
          d="m12 3.2 2.6 5.4 6 .8-4.4 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.4-4.2 6-.8L12 3.2Z"
          fill="currentColor"
        />
      );
    default:
      return (
        <path
          d="M12 3 14.4 9.1 20.5 11.5 14.4 13.9 12 20 9.6 13.9 3.5 11.5 9.6 9.1 12 3Z"
          fill="currentColor"
        />
      );
  }
}

export function PromptBadge({
  icon,
  imageUrl,
  size = "md",
  alt = "Question icon",
}: PromptBadgeProps) {
  const meta = getPromptIconMeta(icon);
  const boxSize = size === "sm" ? 36 : size === "lg" ? 56 : 44;
  const glyphSize = size === "sm" ? 18 : size === "lg" ? 28 : 22;

  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={alt}
        width={boxSize}
        height={boxSize}
        className="shrink-0 rounded-2xl border border-surface-border object-cover"
        style={{ width: boxSize, height: boxSize }}
      />
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-2xl"
      style={{
        width: boxSize,
        height: boxSize,
        backgroundColor: meta.bg,
        color: meta.fg,
      }}
      aria-hidden="true"
    >
      <svg width={glyphSize} height={glyphSize} viewBox="0 0 24 24" fill="none">
        {renderGlyph(meta.id)}
      </svg>
    </span>
  );
}
