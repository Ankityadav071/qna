export const PROMPT_ICON_IDS = [
  "spark",
  "heart",
  "music",
  "coffee",
  "moon",
  "bolt",
  "smile",
  "star",
] as const;

export type PromptIconId = (typeof PROMPT_ICON_IDS)[number];

export interface PromptIconMeta {
  id: PromptIconId;
  label: string;
  bg: string;
  fg: string;
}

export const PROMPT_ICONS: readonly PromptIconMeta[] = [
  { id: "spark", label: "Spark", bg: "#EDE9FE", fg: "#6D28D9" },
  { id: "heart", label: "Heart", bg: "#FFE4EC", fg: "#BE123C" },
  { id: "music", label: "Music", bg: "#E0F2FE", fg: "#0369A1" },
  { id: "coffee", label: "Coffee", bg: "#FEF3C7", fg: "#92400E" },
  { id: "moon", label: "Night", bg: "#E0E7FF", fg: "#3730A3" },
  { id: "bolt", label: "Bolt", bg: "#FFEDD5", fg: "#C2410C" },
  { id: "smile", label: "Vibe", bg: "#DCFCE7", fg: "#15803D" },
  { id: "star", label: "Star", bg: "#FEF9C3", fg: "#854D0E" },
] as const;

export function getPromptIconMeta(id?: string | null): PromptIconMeta {
  return PROMPT_ICONS.find((icon) => icon.id === id) ?? PROMPT_ICONS[0];
}

/**
 * Resizes and center-crops a user-selected image to a compact 160x160 square WebP/PNG
 * so icons upload quickly and never slow down the page.
 */
export async function resizePromptImage(file: File): Promise<{ blob: Blob; ext: string; contentType: string }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (PNG, JPEG, or WebP).");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Please choose an image smaller than 5 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image."));
      el.src = objectUrl;
    });

    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");

    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - minSide) / 2;
    const sy = ((img.naturalHeight || img.height) - minSide) / 2;

    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.85)
    );
    if (webpBlob && webpBlob.type === "image/webp") {
      return { blob: webpBlob, ext: "webp", contentType: "image/webp" };
    }

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!pngBlob) throw new Error("Could not encode that image.");
    return { blob: pngBlob, ext: "png", contentType: "image/png" };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
