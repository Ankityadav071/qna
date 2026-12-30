import { BRAND_NAME } from "@/lib/brand";

export type StoryThemeId = "sunset" | "berry" | "citrus" | "midnight" | "ocean";

export interface StoryTheme {
  id: StoryThemeId;
  label: string;
  stops: [string, string, string];
  badgeColor: string;
  footerInk: string;
  guideBg: string;
  guideBorder: string;
  replyBg: string;
  replyInk: string;
  previewCss: string;
}

export const STORY_THEMES: readonly StoryTheme[] = [
  {
    id: "sunset",
    label: "Sunset",
    stops: ["#7C3AED", "#FF5E7E", "#FFB443"],
    badgeColor: "#6D28D9",
    footerInk: "rgba(24, 17, 38, 0.85)",
    guideBg: "rgba(255, 255, 255, 0.44)",
    guideBorder: "rgba(24, 17, 38, 0.58)",
    replyBg: "#181126",
    replyInk: "#FFFFFF",
    previewCss: "linear-gradient(135deg, #7C3AED 0%, #FF5E7E 56%, #FFB443 100%)",
  },
  {
    id: "berry",
    label: "Berry",
    stops: ["#5B21B6", "#EC4899", "#FB7185"],
    badgeColor: "#5B21B6",
    footerInk: "rgba(24, 17, 38, 0.86)",
    guideBg: "rgba(255, 255, 255, 0.46)",
    guideBorder: "rgba(24, 17, 38, 0.58)",
    replyBg: "#2E1065",
    replyInk: "#FFFFFF",
    previewCss: "linear-gradient(135deg, #5B21B6 0%, #EC4899 54%, #FB7185 100%)",
  },
  {
    id: "citrus",
    label: "Citrus",
    stops: ["#FF5E7E", "#FB923C", "#FACC15"],
    badgeColor: "#B45309",
    footerInk: "rgba(24, 17, 38, 0.86)",
    guideBg: "rgba(255, 255, 255, 0.48)",
    guideBorder: "rgba(24, 17, 38, 0.58)",
    replyBg: "#181126",
    replyInk: "#FFFFFF",
    previewCss: "linear-gradient(135deg, #FF5E7E 0%, #FB923C 52%, #FACC15 100%)",
  },
  {
    id: "midnight",
    label: "Midnight",
    stops: ["#0F172A", "#312E81", "#6D28D9"],
    badgeColor: "#4338CA",
    footerInk: "rgba(255, 255, 255, 0.88)",
    guideBg: "rgba(255, 255, 255, 0.14)",
    guideBorder: "rgba(255, 255, 255, 0.65)",
    replyBg: "#FFFFFF",
    replyInk: "#181126",
    previewCss: "linear-gradient(135deg, #0F172A 0%, #312E81 55%, #6D28D9 100%)",
  },
  {
    id: "ocean",
    label: "Ocean",
    stops: ["#1D4ED8", "#0EA5E9", "#2DD4BF"],
    badgeColor: "#0369A1",
    footerInk: "rgba(15, 23, 42, 0.88)",
    guideBg: "rgba(255, 255, 255, 0.42)",
    guideBorder: "rgba(15, 23, 42, 0.55)",
    replyBg: "#0F172A",
    replyInk: "#FFFFFF",
    previewCss: "linear-gradient(135deg, #1D4ED8 0%, #0EA5E9 55%, #2DD4BF 100%)",
  },
] as const;

export function getStoryTheme(themeId: StoryThemeId): StoryTheme {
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
  const pillY = 196;

  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 46);
  ctx.fill();
  ctx.shadowColor = "transparent";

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
  glowTop.addColorStop(0, "rgba(255,255,255,0.18)");
  glowTop.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  const glowBottom = ctx.createRadialGradient(900, 1620, 40, 900, 1620, 520);
  glowBottom.addColorStop(0, "rgba(255,255,255,0.14)");
  glowBottom.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glowBottom;
  ctx.fillRect(0, 0, width, height);

  drawBrandBadge(ctx, width, theme.badgeColor);
}

export interface StoryCardOptions {
  kind: "share" | "reply";
  username: string;
  text: string;
  replyText?: string;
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

export function renderStoryCardCanvas(
  {
    kind,
    username,
    text,
    replyText,
    theme: themeId = "sunset",
  }: StoryCardOptions,
  iconImage?: HTMLImageElement | null
): HTMLCanvasElement {
  const width = 1080;
  const height = 1920;
  const theme = getStoryTheme(themeId);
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
    const cardY = 530;
    const cardH = iconImage ? 720 : 630;

    ctx.shadowColor = "rgba(24, 17, 38, 0.24)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 56);
    ctx.fill();
    ctx.shadowColor = "transparent";

    let contentOffset = cardY;
    if (iconImage) {
      const imgSize = 120;
      const imgX = (width - imgSize) / 2;
      const imgY = cardY + 60;
      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 32);
      ctx.clip();
      ctx.drawImage(iconImage, imgX, imgY, imgSize, imgSize);
      ctx.restore();
      contentOffset = cardY + 104;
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
    ctx.strokeStyle = theme.guideBorder;
    ctx.lineWidth = 5;
    ctx.fillStyle = theme.guideBg;
    drawRoundedRect(ctx, 210, 1348, 660, 138, 69);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = theme.id === "midnight" ? "#FFFFFF" : "#181126";
    ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Add your Link sticker here", width / 2, 1418);
  } else {
    const cleanReply = (replyText || "").trim();
    const hasReply = cleanReply.length > 0;

    ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
    const noteLines = wrapLines(ctx, text, cardW - 128, hasReply ? 5 : 7);
    const noteLineH = 66;
    const noteCardH = Math.max(380, 236 + noteLines.length * noteLineH);

    let replyCardH = 0;
    let replyLines: string[] = [];
    const replyLineH = 60;
    if (hasReply) {
      ctx.font = "700 44px 'Plus Jakarta Sans', system-ui, sans-serif";
      replyLines = wrapLines(ctx, cleanReply, cardW - 128, 6);
      replyCardH = Math.max(240, 168 + replyLines.length * replyLineH);
    }

    const gap = hasReply ? 36 : 0;
    const totalStackH = noteCardH + gap + replyCardH;
    const cardY = Math.round((height - totalStackH) / 2 - 20);

    // Anonymous note card
    ctx.shadowColor = "rgba(24, 17, 38, 0.24)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, cardX, cardY, cardW, noteCardH, 52);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`anon note for @${username}`, width / 2, cardY + 78);

    ctx.strokeStyle = "#E5DDF2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cardX + 96, cardY + 124);
    ctx.lineTo(cardX + cardW - 96, cardY + 124);
    ctx.stroke();

    ctx.fillStyle = "#181126";
    ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
    const bodyCenterY = cardY + 136 + (noteCardH - 172) / 2;
    const startY = bodyCenterY - ((noteLines.length - 1) * noteLineH) / 2;
    noteLines.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * noteLineH));

    if (hasReply) {
      const replyY = cardY + noteCardH + gap;

      // Subtle connector dot between note and reply
      ctx.fillStyle = theme.replyBg;
      ctx.beginPath();
      ctx.arc(width / 2, cardY + noteCardH + gap / 2, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
      ctx.shadowBlur = 38;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = theme.replyBg;
      drawRoundedRect(ctx, cardX, replyY, cardW, replyCardH, 48);
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.fillStyle =
        theme.id === "midnight" ? theme.badgeColor : "#FFB443";
      ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(`@${username} replies`, width / 2, replyY + 62);

      ctx.fillStyle = theme.replyInk;
      ctx.font = "700 44px 'Plus Jakarta Sans', system-ui, sans-serif";
      const rBodyCenter = replyY + 98 + (replyCardH - 122) / 2;
      const rStartY = rBodyCenter - ((replyLines.length - 1) * replyLineH) / 2;
      replyLines.forEach((line, i) =>
        ctx.fillText(line, width / 2, rStartY + i * replyLineH)
      );
    } else {
      ctx.fillStyle = theme.footerInk;
      ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Reply right below this card", width / 2, cardY + noteCardH + 92);
    }
  }

  ctx.fillStyle = theme.footerInk;
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`18+ · ${BRAND_NAME}`, width / 2, 1742);

  return canvas;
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
