import { BRAND_NAME } from "@/lib/brand";

export type StoryThemeId = "sunset" | "berry" | "citrus";

export interface StoryTheme {
  id: StoryThemeId;
  label: string;
  stops: [string, string, string];
  badgeColor: string;
  previewCss: string;
}

export const STORY_THEMES: readonly StoryTheme[] = [
  {
    id: "sunset",
    label: "Sunset",
    stops: ["#7C3AED", "#FF5E7E", "#FFB443"],
    badgeColor: "#6D28D9",
    previewCss: "linear-gradient(135deg, #7C3AED 0%, #FF5E7E 56%, #FFB443 100%)",
  },
  {
    id: "berry",
    label: "Berry",
    stops: ["#5B21B6", "#EC4899", "#FB7185"],
    badgeColor: "#5B21B6",
    previewCss: "linear-gradient(135deg, #5B21B6 0%, #EC4899 54%, #FB7185 100%)",
  },
  {
    id: "citrus",
    label: "Citrus",
    stops: ["#FF5E7E", "#FB923C", "#FACC15"],
    badgeColor: "#B45309",
    previewCss: "linear-gradient(135deg, #FF5E7E 0%, #FB923C 52%, #FACC15 100%)",
  },
] as const;

function getTheme(themeId: StoryThemeId): StoryTheme {
  return STORY_THEMES.find((t) => t.id === themeId) ?? STORY_THEMES[0];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines;
}

function drawBrandBadge(ctx: CanvasRenderingContext2D, width: number, badgeColor: string) {
  ctx.font = "800 40px 'Plus Jakarta Sans', system-ui, sans-serif";
  const textWidth = ctx.measureText(BRAND_NAME).width;
  const iconWidth = 44;
  const gap = 18;
  const padX = 48;
  const pillW = Math.max(248, Math.round(padX * 2 + iconWidth + gap + textWidth));
  const pillH = 92;
  const pillX = (width - pillW) / 2;
  const pillY = 216;

  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 46);
  ctx.fill();
  ctx.shadowColor = "transparent";

  // Small original note emblem inside pill
  const iconX = pillX + padX;
  const iconY = pillY + 23;
  ctx.fillStyle = badgeColor;
  drawRoundedRect(ctx, iconX, iconY, iconWidth, 34, 10);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(iconX + 10, iconY + 34);
  ctx.lineTo(iconX + 10, iconY + 45);
  ctx.lineTo(iconX + 24, iconY + 34);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFB443";
  ctx.beginPath();
  ctx.arc(iconX + 31, iconY + 13, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(iconX + 15, iconY + 18, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#181126";
  ctx.font = "800 40px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(BRAND_NAME, iconX + iconWidth + gap, pillY + pillH / 2 + 2);
}

function drawCanvasBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: StoryTheme
) {
  const grad = ctx.createLinearGradient(0, 0, 140, height);
  grad.addColorStop(0, theme.stops[0]);
  grad.addColorStop(0.55, theme.stops[1]);
  grad.addColorStop(1, theme.stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const glowTop = ctx.createRadialGradient(180, 220, 40, 180, 220, 560);
  glowTop.addColorStop(0, "rgba(255,255,255,0.2)");
  glowTop.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  drawBrandBadge(ctx, width, theme.badgeColor);
}

export interface StoryCardOptions {
  kind: "share" | "reply";
  username: string;
  text: string;
  theme?: StoryThemeId;
  promptImageUrl?: string | null;
}

async function loadImageSafe(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = url;
    });
  } catch {
    return null;
  }
}

export function renderStoryCardCanvas({
  kind,
  username,
  text,
  theme: themeId = "sunset",
}: StoryCardOptions, iconImage?: HTMLImageElement | null): HTMLCanvasElement {
  const width = 1080;
  const height = 1920;
  const theme = getTheme(themeId);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");

  drawCanvasBackdrop(ctx, width, height, theme);

  const cardX = 96;
  const cardW = width - cardX * 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (kind === "share") {
    const cardY = 550;
    const cardH = iconImage ? 700 : 620;

    ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 56);
    ctx.fill();
    ctx.shadowColor = "transparent";

    let contentOffset = cardY;
    if (iconImage) {
      const imgSize = 112;
      const imgX = (width - imgSize) / 2;
      const imgY = cardY + 64;
      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 28);
      ctx.clip();
      ctx.drawImage(iconImage, imgX, imgY, imgSize, imgSize);
      ctx.restore();
      contentOffset = cardY + 96;
    }

    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`@${username}`, width / 2, contentOffset + 114);

    ctx.fillStyle = "#181126";
    ctx.font = "800 56px 'Plus Jakarta Sans', system-ui, sans-serif";
    const lines = wrapLines(ctx, text, cardW - 128, 3);
    const lineHeight = 74;
    const startY = contentOffset + 258 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * lineHeight));

    ctx.strokeStyle = "#E5DDF2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cardX + 96, cardY + cardH - 158);
    ctx.lineTo(cardX + cardW - 96, cardY + cardH - 158);
    ctx.stroke();

    ctx.fillStyle = "#5D5172";
    ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Anonymous messages · No account needed", width / 2, cardY + cardH - 90);

    ctx.save();
    ctx.setLineDash([16, 14]);
    ctx.strokeStyle = "rgba(24, 17, 38, 0.58)";
    ctx.lineWidth = 5;
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    drawRoundedRect(ctx, 210, 1340, 660, 140, 70);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#181126";
    ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Add your Link sticker here", width / 2, 1412);
  } else {
    ctx.font = "800 50px 'Plus Jakarta Sans', system-ui, sans-serif";
    const lines = wrapLines(ctx, text, cardW - 128, 7);
    const lineHeight = 68;
    const cardH = Math.max(480, 260 + lines.length * lineHeight);
    const cardY = Math.round((height - cardH) / 2 - 110);

    ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 56);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`anon note for @${username}`, width / 2, cardY + 86);

    ctx.strokeStyle = "#E5DDF2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cardX + 96, cardY + 132);
    ctx.lineTo(cardX + cardW - 96, cardY + 132);
    ctx.stroke();

    ctx.fillStyle = "#181126";
    ctx.font = "800 50px 'Plus Jakarta Sans', system-ui, sans-serif";
    const bodyCenterY = cardY + 150 + (cardH - 190) / 2;
    const startY = bodyCenterY - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * lineHeight));

    ctx.fillStyle = "rgba(24, 17, 38, 0.85)";
    ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Reply right below this card", width / 2, cardY + cardH + 100);
  }

  ctx.fillStyle = "rgba(24, 17, 38, 0.82)";
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`18+ · ${BRAND_NAME}`, width / 2, 1730);

  return canvas;
}

export function renderShareStoryCard({
  username,
  prompt,
  theme = "sunset",
}: {
  username: string;
  prompt: string;
  theme?: StoryThemeId;
}): string {
  return renderStoryCardCanvas({ kind: "share", username, text: prompt, theme }).toDataURL(
    "image/png"
  );
}

export function renderReplyStoryCard({
  username,
  messageText,
  theme = "sunset",
}: {
  username: string;
  messageText: string;
  theme?: StoryThemeId;
}): string {
  return renderStoryCardCanvas({ kind: "reply", username, text: messageText, theme }).toDataURL(
    "image/png"
  );
}

export async function renderStoryCardBlob(options: StoryCardOptions): Promise<Blob> {
  const iconImage =
    options.kind === "share" ? await loadImageSafe(options.promptImageUrl) : null;
  const canvas = renderStoryCardCanvas(options, iconImage);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export PNG blob."));
    }, "image/png");
  });
}
