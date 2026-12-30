import { BRAND_NAME } from "@/lib/brand";

export type StoryThemeId =
  | "sunset"
  | "berry"
  | "citrus"
  | "midnight"
  | "ocean"
  | "newyear";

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
  stickerTopBg: string;
  stickerTopInk: string;
  stickerBottomBg: string;
  stickerBottomInk: string;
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
    stickerTopBg: "#F3FAD8",
    stickerTopInk: "#181126",
    stickerBottomBg: "#1F2937",
    stickerBottomInk: "#FFFFFF",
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
    stickerTopBg: "#FCE7F3",
    stickerTopInk: "#181126",
    stickerBottomBg: "#2E1065",
    stickerBottomInk: "#FFFFFF",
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
    stickerTopBg: "#FEF9C3",
    stickerTopInk: "#181126",
    stickerBottomBg: "#1E293B",
    stickerBottomInk: "#FFFFFF",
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
    stickerTopBg: "#EEF2FF",
    stickerTopInk: "#181126",
    stickerBottomBg: "#1E293B",
    stickerBottomInk: "#FFFFFF",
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
    stickerTopBg: "#E0F2FE",
    stickerTopInk: "#0F172A",
    stickerBottomBg: "#0F172A",
    stickerBottomInk: "#FFFFFF",
    previewCss: "linear-gradient(135deg, #1D4ED8 0%, #0EA5E9 55%, #2DD4BF 100%)",
  },
  {
    id: "newyear",
    label: "New Year",
    stops: ["#090814", "#1E1B4B", "#78350F"],
    badgeColor: "#B45309",
    footerInk: "rgba(254, 243, 199, 0.92)",
    guideBg: "rgba(245, 196, 81, 0.18)",
    guideBorder: "rgba(245, 196, 81, 0.8)",
    replyBg: "#F5C451",
    replyInk: "#181126",
    stickerTopBg: "#FEF3C7",
    stickerTopInk: "#181126",
    stickerBottomBg: "#181126",
    stickerBottomInk: "#FDE68A",
    previewCss: "linear-gradient(145deg, #090814 0%, #1E1B4B 52%, #92400E 100%)",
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

function drawTopRoundedRect(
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
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBottomRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const srcRatio = img.width / img.height;
  const dstRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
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

export interface StoryCardOptions {
  kind: "share" | "reply";
  username: string;
  /** Main text: prompt for share, anonymous message for reply */
  text: string;
  /** Creator's original question shown on top during reply mode */
  questionText?: string;
  /** Optional creator reply bubble under the card */
  replyText?: string;
  theme?: StoryThemeId;
  promptImageUrl?: string | null;
  /** Custom user photo URL/objectURL rendered full-bleed behind the sticker */
  backgroundImageUrl?: string | null;
  /** Background dim overlay opacity (0..0.65) */
  backgroundDim?: number;
  /** Export sticker on transparent background for pasting into Instagram/Snapchat */
  transparentBg?: boolean;
  /** Normalized card center position inside the 9:16 canvas (0.12..0.88) */
  posX?: number;
  posY?: number;
  /** Scale multiplier (0.75..1.25) */
  cardScale?: number;
  /** Classic centered layout vs compact two-tone movable sticker */
  stickerStyle?: "sticker" | "classic";
}

async function loadImageSafe(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      if (!url.startsWith("data:") && !url.startsWith("blob:")) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = url;
    });
  } catch {
    return null;
  }
}

export async function renderStoryCardBlob(options: StoryCardOptions): Promise<Blob> {
  const [iconImage, bgImage] = await Promise.all([
    options.kind === "share" ? loadImageSafe(options.promptImageUrl) : Promise.resolve(null),
    options.transparentBg ? Promise.resolve(null) : loadImageSafe(options.backgroundImageUrl),
  ]);

  const width = 1080;
  const height = 1920;
  const theme = getStoryTheme(options.theme || "sunset");
  const isDarkTheme = theme.id === "midnight" || theme.id === "newyear";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");

  // Background layer
  if (!options.transparentBg) {
    if (bgImage) {
      drawImageCover(ctx, bgImage, 0, 0, width, height);
      const dim = Math.max(0, Math.min(0.65, options.backgroundDim ?? 0.2));
      if (dim > 0) {
        ctx.fillStyle = `rgba(12, 10, 22, ${dim})`;
        ctx.fillRect(0, 0, width, height);
      }
    } else {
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
    }
  }

  // Two-tone draggable Q&A Sticker card
  const posX = Math.max(0.18, Math.min(0.82, options.posX ?? 0.5));
  const posY = Math.max(0.18, Math.min(0.82, options.posY ?? 0.42));
  const scale = Math.max(0.7, Math.min(1.3, options.cardScale ?? 1));

  const cardW = 760;
  const topQuestion =
    options.kind === "reply"
      ? (options.questionText || "Ask me anything!").trim()
      : options.text.trim();
  const bottomText =
    options.kind === "reply"
      ? options.text.trim()
      : "Tap the link to send an anon note ✨";
  const cleanReply = (options.replyText || "").trim();

  ctx.save();
  ctx.translate(posX * width, posY * height);
  ctx.scale(scale, scale);

  // Measure top question block
  ctx.font = "800 42px 'Plus Jakarta Sans', system-ui, sans-serif";
  const qLines = wrapLines(ctx, topQuestion, cardW - 110, 4);
  const qLineH = 54;
  const topH = Math.max(180, (iconImage ? 176 : 112) + qLines.length * qLineH);

  // Measure bottom body block
  ctx.font = "700 38px 'Plus Jakarta Sans', system-ui, sans-serif";
  const bLines = wrapLines(ctx, bottomText, cardW - 104, 6);
  const bLineH = 50;
  const bottomH = Math.max(168, 92 + bLines.length * bLineH);

  // Optional creator reply pill underneath
  let replyH = 0;
  let rLines: string[] = [];
  if (cleanReply) {
    ctx.font = "700 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    rLines = wrapLines(ctx, cleanReply, cardW - 100, 4);
    replyH = 88 + rLines.length * 46;
  }

  const totalH = topH + bottomH + (cleanReply ? 22 + replyH : 0);
  const startX = -cardW / 2;
  const startY = -totalH / 2;

  // Card drop shadow
  ctx.shadowColor = "rgba(12, 10, 22, 0.34)";
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = theme.stickerTopBg;
  drawRoundedRect(ctx, startX, startY, cardW, topH + bottomH, 42);
  ctx.fill();
  ctx.shadowColor = "transparent";

  // Top header block (Question)
  ctx.save();
  drawTopRoundedRect(ctx, startX, startY, cardW, topH, 42);
  ctx.fillStyle = theme.stickerTopBg;
  ctx.fill();
  ctx.clip();

  // Original playful soft accent squares (subtle QNA confettis)
  const accents: Array<[number, number, number, string]> = [
    [startX + 46, startY + 24, 18, "rgba(124, 58, 237, 0.28)"],
    [startX + cardW - 76, startY + 28, 20, "rgba(255, 94, 126, 0.32)"],
    [startX + cardW - 44, startY + 62, 14, "rgba(245, 196, 81, 0.42)"],
    [startX + 124, startY + topH - 28, 16, "rgba(16, 185, 129, 0.28)"],
  ];
  for (const [ax, ay, as, color] of accents) {
    ctx.fillStyle = color;
    drawRoundedRect(ctx, ax, ay, as, as, 5);
    ctx.fill();
  }
  ctx.restore();

  let qOffsetY = startY + 40;
  if (iconImage) {
    const imgSize = 72;
    ctx.save();
    drawRoundedRect(ctx, -imgSize / 2, startY + 28, imgSize, imgSize, 20);
    ctx.clip();
    ctx.drawImage(iconImage, -imgSize / 2, startY + 28, imgSize, imgSize);
    ctx.restore();
    qOffsetY = startY + 114;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.stickerTopInk;
  ctx.font = "800 42px 'Plus Jakarta Sans', system-ui, sans-serif";
  const qCenterY = qOffsetY + (startY + topH - qOffsetY - 12) / 2;
  const qFirstY = qCenterY - ((qLines.length - 1) * qLineH) / 2;
  qLines.forEach((line, i) => ctx.fillText(line, 0, qFirstY + i * qLineH));

  // Bottom block (Friend's Reply / CTA)
  const bY = startY + topH;
  ctx.fillStyle = theme.stickerBottomBg;
  drawBottomRoundedRect(ctx, startX, bY, cardW, bottomH, 42);
  ctx.fill();

  ctx.fillStyle = theme.stickerBottomInk;
  ctx.font = "700 38px 'Plus Jakarta Sans', system-ui, sans-serif";
  const bCenterY = bY + bottomH / 2;
  const bFirstY = bCenterY - ((bLines.length - 1) * bLineH) / 2;
  bLines.forEach((line, i) => ctx.fillText(line, 0, bFirstY + i * bLineH));

  // Optional 3rd box: Creator's reply underneath
  if (cleanReply) {
    const rY = bY + bottomH + 22;
    ctx.shadowColor = "rgba(12, 10, 22, 0.28)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, startX + 24, rY, cardW - 48, replyH, 34);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 22px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`@${options.username}`, 0, rY + 34);

    ctx.fillStyle = "#181126";
    ctx.font = "700 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    const rBodyCenterY = rY + 54 + (replyH - 68) / 2;
    const rFirstY = rBodyCenterY - ((rLines.length - 1) * 46) / 2;
    rLines.forEach((line, i) => ctx.fillText(line, 0, rFirstY + i * 46));
  }

  ctx.restore();

  // Subtle corner watermark when not transparent
  if (!options.transparentBg) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = bgImage
      ? "rgba(255, 255, 255, 0.85)"
      : isDarkTheme
      ? theme.footerInk
      : "rgba(24, 17, 38, 0.8)";
    ctx.font = "700 26px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`@${options.username} · ${BRAND_NAME}`, width / 2, 1810);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export PNG blob."));
    }, "image/png");
  });
}
