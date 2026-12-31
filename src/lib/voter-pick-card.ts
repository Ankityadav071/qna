import { BRAND_NAME } from "@/lib/brand";
import { getPosterCanvasUrl } from "@/lib/movie-games";

export interface VoterPickCardOptions {
  pollTitle: string;
  username: string;
  pickedTitle: string;
  pickedYear?: string | null;
  pickedPosterPath?: string | null;
  pickedCustomPosterUrl?: string | null;
  pickedPercent: number;
  totalVotes: number;
  isBattle: boolean;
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
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines;
}

async function loadPoster(
  posterPath?: string | null,
  customPosterUrl?: string | null
): Promise<HTMLImageElement | null> {
  const url = getPosterCanvasUrl(posterPath, customPosterUrl);
  if (!url) return null;
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Poster load failed"));
      img.src = url;
    });
  } catch {
    return null;
  }
}

export async function renderVoterPickBlob({
  pollTitle,
  username,
  pickedTitle,
  pickedYear,
  pickedPosterPath,
  pickedCustomPosterUrl,
  pickedPercent,
  totalVotes,
  isBattle,
}: VoterPickCardOptions): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas unavailable.");

  // Signature QNA gradient backdrop (opaque RGB PNG)
  const grad = ctx.createLinearGradient(0, 0, 140, height);
  grad.addColorStop(0, "#7C3AED");
  grad.addColorStop(0.55, "#FF5E7E");
  grad.addColorStop(1, "#FFB443");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(200, 260, 40, 200, 260, 560);
  glow.addColorStop(0, "rgba(255,255,255,0.22)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Top brand pill inside Instagram Story safe zone
  ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
  const pillText = isBattle ? `${BRAND_NAME} · My Vote Out` : `${BRAND_NAME} · My Pick`;
  const pillW = Math.max(360, ctx.measureText(pillText).width + 92);
  const pillH = 82;
  const pillY = 260;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, (width - pillW) / 2, pillY - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = "#181126";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, width / 2, pillY + 2);

  // Main white card
  const cardX = 96;
  const cardY = 360;
  const cardW = width - cardX * 2;
  const cardH = 1080;

  ctx.shadowColor = "rgba(24, 17, 38, 0.24)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.fillStyle = "#6D28D9";
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`@${username}’s ${isBattle ? "battle" : "poll"}`, width / 2, cardY + 72);

  ctx.fillStyle = "#181126";
  ctx.font = "800 44px 'Plus Jakarta Sans', system-ui, sans-serif";
  const titleLines = wrapLines(ctx, pollTitle, cardW - 108, 2);
  const titleStartY = cardY + 132;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, titleStartY + i * 56);
  });

  // Poster
  const poster = await loadPoster(pickedPosterPath, pickedCustomPosterUrl);
  const posterW = 340;
  const posterH = 510;
  const posterX = (width - posterW) / 2;
  const posterY = cardY + 240;

  ctx.save();
  ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 28);
  ctx.fillStyle = isBattle ? "#C81E46" : "#7C3AED";
  ctx.fill();
  ctx.restore();

  if (poster) {
    ctx.save();
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 28);
    ctx.clip();
    drawImageCover(ctx, poster, posterX, posterY, posterW, posterH);
    ctx.restore();
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 42px 'Plus Jakarta Sans', system-ui, sans-serif";
    const fallbackLines = wrapLines(ctx, pickedTitle, posterW - 48, 3);
    const fy = posterY + posterH / 2 - ((fallbackLines.length - 1) * 52) / 2;
    fallbackLines.forEach((line, i) => ctx.fillText(line, width / 2, fy + i * 52));
  }

  // Pick label badge overlapping bottom of poster
  const tagText = isBattle ? "VOTED OUT" : "MY PICK";
  ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  const tagW = ctx.measureText(tagText).width + 60;
  ctx.fillStyle = isBattle ? "#C81E46" : "#181126";
  drawRoundedRect(ctx, (width - tagW) / 2, posterY + posterH - 30, tagW, 60, 30);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(tagText, width / 2, posterY + posterH);

  // Picked title + year
  ctx.fillStyle = "#181126";
  ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
  const pickLines = wrapLines(ctx, pickedTitle, cardW - 108, 2);
  const pickStartY = posterY + posterH + 86;
  pickLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, pickStartY + i * 58);
  });

  if (pickedYear) {
    ctx.fillStyle = "#5D5172";
    ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(pickedYear, width / 2, pickStartY + pickLines.length * 56 + 10);
  }

  // Vote percent pill
  const statY = cardY + cardH - 86;
  const statText = `${pickedPercent}% · ${totalVotes} ${totalVotes === 1 ? "vote" : "votes"} so far`;
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  const statW = Math.max(380, ctx.measureText(statText).width + 72);
  ctx.fillStyle = isBattle ? "#FFF1F4" : "#F7F4FC";
  drawRoundedRect(ctx, (width - statW) / 2, statY - 34, statW, 68, 34);
  ctx.fill();
  ctx.fillStyle = isBattle ? "#C81E46" : "#6D28D9";
  ctx.fillText(statText, width / 2, statY + 1);

  // Bottom guide pill
  ctx.save();
  ctx.setLineDash([16, 14]);
  ctx.strokeStyle = "rgba(24, 17, 38, 0.58)";
  ctx.lineWidth = 5;
  ctx.fillStyle = "rgba(255, 255, 255, 0.44)";
  drawRoundedRect(ctx, 190, 1500, 700, 128, 64);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#181126";
  ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Paste poll Link sticker to vote!", width / 2, 1565);

  ctx.fillStyle = "rgba(24, 17, 38, 0.85)";
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`18+ · ${BRAND_NAME}`, width / 2, 1742);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export pick card."));
    }, "image/png");
  });
}
