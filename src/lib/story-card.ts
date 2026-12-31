import { BRAND_NAME } from "@/lib/brand";

export type StoryThemeId =
  | "sunset"
  | "berry"
  | "citrus"
  | "midnight"
  | "ocean"
  | "newyear"
  | "emerald"
  | "aurora"
  | "sakura"
  | "lava"
  | "cyber"
  | "graphite"
  | "transparent";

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
  replyLabelColor: string;
  isDark: boolean;
  isTransparent?: boolean;
  accentPillBg?: string;
  sparkleColor?: string;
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
    replyLabelColor: "#FFB443",
    isDark: false,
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
    replyLabelColor: "#FFB443",
    isDark: false,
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
    replyLabelColor: "#FACC15",
    isDark: false,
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
    replyLabelColor: "#4338CA",
    isDark: true,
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
    replyLabelColor: "#5EEAD4",
    isDark: false,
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
    replyLabelColor: "#181126",
    isDark: true,
    accentPillBg: "#F5C451",
    sparkleColor: "rgba(245, 196, 81, 0.85)",
    previewCss: "linear-gradient(145deg, #090814 0%, #1E1B4B 52%, #92400E 100%)",
  },
  {
    id: "emerald",
    label: "Emerald",
    stops: ["#064E3B", "#059669", "#34D399"],
    badgeColor: "#047857",
    footerInk: "rgba(236, 253, 245, 0.92)",
    guideBg: "rgba(236, 253, 245, 0.18)",
    guideBorder: "rgba(167, 243, 208, 0.72)",
    replyBg: "#ECFDF5",
    replyInk: "#064E3B",
    replyLabelColor: "#047857",
    isDark: true,
    previewCss: "linear-gradient(135deg, #064E3B 0%, #059669 55%, #34D399 100%)",
  },
  {
    id: "aurora",
    label: "Aurora",
    stops: ["#1E1B4B", "#0D9488", "#84CC16"],
    badgeColor: "#0F766E",
    footerInk: "rgba(240, 253, 244, 0.92)",
    guideBg: "rgba(163, 230, 53, 0.16)",
    guideBorder: "rgba(163, 230, 53, 0.72)",
    replyBg: "#0F172A",
    replyInk: "#FFFFFF",
    replyLabelColor: "#A3E635",
    isDark: true,
    sparkleColor: "rgba(163, 230, 53, 0.76)",
    previewCss: "linear-gradient(135deg, #1E1B4B 0%, #0D9488 56%, #84CC16 100%)",
  },
  {
    id: "sakura",
    label: "Sakura",
    stops: ["#FCE7F3", "#F472B6", "#C084FC"],
    badgeColor: "#BE185D",
    footerInk: "rgba(24, 17, 38, 0.86)",
    guideBg: "rgba(255, 255, 255, 0.5)",
    guideBorder: "rgba(74, 4, 78, 0.45)",
    replyBg: "#4A044E",
    replyInk: "#FFFFFF",
    replyLabelColor: "#F9A8D4",
    isDark: false,
    previewCss: "linear-gradient(135deg, #FCE7F3 0%, #F472B6 54%, #C084FC 100%)",
  },
  {
    id: "lava",
    label: "Lava",
    stops: ["#450A0A", "#DC2626", "#F97316"],
    badgeColor: "#B91C1C",
    footerInk: "rgba(255, 237, 213, 0.92)",
    guideBg: "rgba(255, 237, 213, 0.16)",
    guideBorder: "rgba(253, 186, 116, 0.72)",
    replyBg: "#FFFFFF",
    replyInk: "#450A0A",
    replyLabelColor: "#B91C1C",
    isDark: true,
    previewCss: "linear-gradient(135deg, #450A0A 0%, #DC2626 55%, #F97316 100%)",
  },
  {
    id: "cyber",
    label: "Cyber",
    stops: ["#090518", "#DB2777", "#06B6D4"],
    badgeColor: "#BE185D",
    footerInk: "rgba(236, 254, 255, 0.92)",
    guideBg: "rgba(34, 211, 238, 0.16)",
    guideBorder: "rgba(34, 211, 238, 0.72)",
    replyBg: "#0F172A",
    replyInk: "#FFFFFF",
    replyLabelColor: "#22D3EE",
    isDark: true,
    sparkleColor: "rgba(34, 211, 238, 0.78)",
    previewCss: "linear-gradient(135deg, #090518 0%, #DB2777 54%, #06B6D4 100%)",
  },
  {
    id: "graphite",
    label: "Graphite",
    stops: ["#09090B", "#27272A", "#52525B"],
    badgeColor: "#18181B",
    footerInk: "rgba(244, 244, 245, 0.9)",
    guideBg: "rgba(255, 255, 255, 0.14)",
    guideBorder: "rgba(228, 228, 231, 0.62)",
    replyBg: "#FFFFFF",
    replyInk: "#09090B",
    replyLabelColor: "#3F3F46",
    isDark: true,
    previewCss: "linear-gradient(135deg, #09090B 0%, #27272A 56%, #52525B 100%)",
  },
  {
    id: "transparent",
    label: "Transparent",
    stops: ["transparent", "transparent", "transparent"],
    badgeColor: "#6D28D9",
    footerInk: "rgba(24, 17, 38, 0.88)",
    guideBg: "rgba(255, 255, 255, 0.76)",
    guideBorder: "rgba(24, 17, 38, 0.62)",
    replyBg: "#181126",
    replyInk: "#FFFFFF",
    replyLabelColor: "#FFB443",
    isDark: false,
    isTransparent: true,
    previewCss:
      "repeating-conic-gradient(#d9d0e8 0% 25%, #ffffff 0% 50%) 0 0 / 16px 16px",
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

function drawBrandBadge(
  ctx: CanvasRenderingContext2D,
  width: number,
  badgeColor: string
) {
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
  theme: StoryTheme,
  bgImage?: HTMLImageElement | null,
  bgDim = 0.22
) {
  if (bgImage) {
    drawImageCover(ctx, bgImage, 0, 0, width, height);
    const dim = Math.max(0, Math.min(0.65, bgDim));
    if (dim > 0) {
      ctx.fillStyle = `rgba(12, 10, 22, ${dim})`;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (theme.isTransparent) {
    ctx.clearRect(0, 0, width, height);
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

    const glowBottom = ctx.createRadialGradient(900, 1620, 40, 900, 1620, 520);
    glowBottom.addColorStop(0, "rgba(255,255,255,0.14)");
    glowBottom.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glowBottom;
    ctx.fillRect(0, 0, width, height);
  }

  drawBrandBadge(ctx, width, theme.badgeColor);
}

export interface StoryCardOptions {
  kind: "share" | "reply";
  username: string;
  /** Main text: prompt for share, anonymous message for reply */
  text: string;
  /** Optional question line shown cleanly inside the card when replying */
  questionText?: string;
  /** Optional creator reply bubble under the card */
  replyText?: string;
  theme?: StoryThemeId;
  promptImageUrl?: string | null;
  /** Optional custom background photo behind the classic QNA card */
  backgroundImageUrl?: string | null;
  /** Background dim overlay opacity (0..0.65) */
  backgroundDim?: number;
  /** Normalized card center position inside the 9:16 canvas (0.18..0.82) */
  posX?: number;
  posY?: number;
  /** Scale multiplier (0.75..1.18) */
  cardScale?: number;
}

async function loadImageSafe(
  url?: string | null
): Promise<HTMLImageElement | null> {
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

export function renderStoryCardCanvas(
  {
    kind,
    username,
    text,
    questionText,
    replyText,
    theme: themeId = "sunset",
    backgroundDim = 0.22,
    posX = 0.5,
    posY = 0.48,
    cardScale = 1,
  }: StoryCardOptions,
  iconImage?: HTMLImageElement | null,
  bgImage?: HTMLImageElement | null
): HTMLCanvasElement {
  const width = 1080;
  const height = 1920;
  const theme = getStoryTheme(themeId);
  const isDarkTheme = theme.isDark;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: Boolean(theme.isTransparent) });
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");

  drawCanvasBackdrop(ctx, width, height, theme, bgImage, backgroundDim);

  const safeX = Math.max(0.24, Math.min(0.76, posX));
  const safeY = Math.max(0.24, Math.min(0.74, posY));
  const scale = Math.max(0.72, Math.min(1.18, cardScale));

  const cardW = 888;
  const halfW = cardW / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.save();
  ctx.translate(safeX * width, safeY * height);
  ctx.scale(scale, scale);

  if (kind === "share") {
    const cardH = iconImage ? 700 : 610;
    const cardY = -cardH / 2;

    ctx.shadowColor = "rgba(24, 17, 38, 0.24)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, -halfW, cardY, cardW, cardH, 56);
    ctx.fill();
    ctx.shadowColor = "transparent";

    let contentOffset = cardY;
    if (iconImage) {
      const imgSize = 120;
      ctx.save();
      drawRoundedRect(ctx, -imgSize / 2, cardY + 56, imgSize, imgSize, 32);
      ctx.clip();
      ctx.drawImage(iconImage, -imgSize / 2, cardY + 56, imgSize, imgSize);
      ctx.restore();
      contentOffset = cardY + 104;
    }

    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`@${username}`, 0, contentOffset + 108);

    ctx.fillStyle = "#181126";
    ctx.font = "800 54px 'Plus Jakarta Sans', system-ui, sans-serif";
    const lines = wrapLines(ctx, text.trim(), cardW - 128, 3);
    const lineHeight = 72;
    const startY = contentOffset + 252 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => ctx.fillText(line, 0, startY + i * lineHeight));

    ctx.strokeStyle = "#E5DDF2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-halfW + 96, cardY + cardH - 150);
    ctx.lineTo(halfW - 96, cardY + cardH - 150);
    ctx.stroke();

    ctx.fillStyle = "#5D5172";
    ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Anonymous messages · No account needed", 0, cardY + cardH - 84);
  } else {
    const cleanReply = (replyText || "").trim();
    const hasReply = cleanReply.length > 0;
    const cleanQ = (questionText || "").trim();
    const hasQ = cleanQ.length > 0;

    let qLines: string[] = [];
    const qLineH = 40;
    let qBlockH = 0;
    if (hasQ) {
      ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
      qLines = wrapLines(ctx, cleanQ, cardW - 140, 2);
      qBlockH = 44 + qLines.length * qLineH;
    }

    ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
    const noteLines = wrapLines(ctx, text.trim(), cardW - 128, hasReply ? 5 : 7);
    const noteLineH = 66;
    const noteCardH = Math.max(360, 212 + qBlockH + noteLines.length * noteLineH);

    let replyCardH = 0;
    let replyLines: string[] = [];
    const replyLineH = 58;
    if (hasReply) {
      ctx.font = "700 42px 'Plus Jakarta Sans', system-ui, sans-serif";
      replyLines = wrapLines(ctx, cleanReply, cardW - 128, 5);
      replyCardH = Math.max(220, 152 + replyLines.length * replyLineH);
    }

    const gap = hasReply ? 34 : 0;
    const totalStackH = noteCardH + gap + replyCardH;
    const cardY = -totalStackH / 2;

    // Classic white anonymous note card
    ctx.shadowColor = "rgba(24, 17, 38, 0.24)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, -halfW, cardY, cardW, noteCardH, 52);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`anon note for @${username}`, 0, cardY + 72);

    let dividerY = cardY + 116;
    if (hasQ) {
      ctx.fillStyle = "#5D5172";
      ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
      const qStart = cardY + 130;
      qLines.forEach((line, i) => ctx.fillText(line, 0, qStart + i * qLineH));
      dividerY = cardY + 132 + qLines.length * qLineH + 14;
    }

    ctx.strokeStyle = "#E5DDF2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-halfW + 96, dividerY);
    ctx.lineTo(halfW - 96, dividerY);
    ctx.stroke();

    ctx.fillStyle = "#181126";
    ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
    const bodyTop = dividerY + 18;
    const bodyCenterY = bodyTop + (cardY + noteCardH - 36 - bodyTop) / 2;
    const startY = bodyCenterY - ((noteLines.length - 1) * noteLineH) / 2;
    noteLines.forEach((line, i) => ctx.fillText(line, 0, startY + i * noteLineH));

    if (hasReply) {
      const replyY = cardY + noteCardH + gap;

      // Subtle connector dot between note and reply
      ctx.fillStyle = theme.replyBg;
      ctx.beginPath();
      ctx.arc(0, cardY + noteCardH + gap / 2, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
      ctx.shadowBlur = 38;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = theme.replyBg;
      drawRoundedRect(ctx, -halfW, replyY, cardW, replyCardH, 48);
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.fillStyle = theme.replyLabelColor;
      ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(`@${username} replies`, 0, replyY + 58);

      ctx.fillStyle = theme.replyInk;
      ctx.font = "700 42px 'Plus Jakarta Sans', system-ui, sans-serif";
      const rBodyCenter = replyY + 96 + (replyCardH - 120) / 2;
      const rStartY = rBodyCenter - ((replyLines.length - 1) * replyLineH) / 2;
      replyLines.forEach((line, i) =>
        ctx.fillText(line, 0, rStartY + i * replyLineH)
      );
    }
  }

  ctx.restore();

  // Bottom guide / footer (kept cleanly on the gradient background)
  if (kind === "share") {
    ctx.save();
    ctx.setLineDash([16, 14]);
    ctx.strokeStyle = theme.guideBorder;
    ctx.lineWidth = 5;
    ctx.fillStyle = theme.guideBg;
    drawRoundedRect(ctx, 210, 1480, 660, 134, 67);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = bgImage || isDarkTheme ? "#FFFFFF" : "#181126";
    ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Add your Link sticker here", width / 2, 1548);
  } else if (!(replyText || "").trim()) {
    ctx.fillStyle = bgImage ? "rgba(255,255,255,0.9)" : theme.footerInk;
    ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Reply right below this card", width / 2, 1548);
  }

  ctx.fillStyle = bgImage ? "rgba(255,255,255,0.88)" : theme.footerInk;
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`18+ · ${BRAND_NAME}`, width / 2, 1742);

  return canvas;
}

export async function renderStoryCardBlob(
  options: StoryCardOptions
): Promise<Blob> {
  const [iconImage, bgImage] = await Promise.all([
    options.kind === "share"
      ? loadImageSafe(options.promptImageUrl)
      : Promise.resolve(null),
    loadImageSafe(options.backgroundImageUrl),
  ]);
  const canvas = renderStoryCardCanvas(options, iconImage, bgImage);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export PNG blob."));
    }, "image/png");
  });
}
