import { BRAND_NAME } from "@/lib/brand";
import { getPosterCanvasUrl } from "@/lib/movie-games";
import { getStoryTheme, type StoryThemeId } from "@/lib/story-card";

export type MovieStoryLayout = "grid" | "vs" | "list";

export interface MovieStoryOption {
  title: string;
  year: string | null;
  poster_path: string | null;
  custom_poster_url?: string | null;
  vote_count?: number;
}

export interface MovieStoryOptions {
  username: string;
  title: string;
  description?: string | null;
  categoryLabel?: string;
  options: MovieStoryOption[];
  layout?: MovieStoryLayout;
  theme?: StoryThemeId;
  showVotes?: boolean;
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

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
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

async function loadPoster(option: MovieStoryOption): Promise<HTMLImageElement | null> {
  const url = getPosterCanvasUrl(option.poster_path, option.custom_poster_url);
  if (!url) return null;
  try {
    return await new Promise((resolve, reject) => {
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

export async function renderMovieBattleBlob({
  username,
  title,
  description,
  categoryLabel = "Movie Vote",
  options,
  layout = "grid",
  theme: themeId = "sunset",
  showVotes = false,
}: MovieStoryOptions): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const theme = getStoryTheme(themeId);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  // Backdrop gradient
  const grad = ctx.createLinearGradient(0, 0, 140, height);
  grad.addColorStop(0, theme.stops[0]);
  grad.addColorStop(0.56, theme.stops[1]);
  grad.addColorStop(1, theme.stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(200, 180, 30, 200, 180, 560);
  glow.addColorStop(0, "rgba(255,255,255,0.18)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Top brand pill
  ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
  const pillText = `${BRAND_NAME} · ${categoryLabel}`;
  const pillW = Math.max(360, ctx.measureText(pillText).width + 88);
  const pillX = (width - pillW) / 2;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, pillX, 126, pillW, 78, 39);
  ctx.fill();
  ctx.fillStyle = "#181126";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, width / 2, 166);

  // Main white board card
  const cardX = 64;
  const cardY = 248;
  const cardW = width - cardX * 2;
  const cardH = 1170;
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(24, 17, 38, 0.24)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.fillStyle = theme.badgeColor;
  ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`@${username} asks`, width / 2, cardY + 62);

  ctx.fillStyle = "#181126";
  ctx.font = "800 44px 'Plus Jakarta Sans', system-ui, sans-serif";
  const titleLines = wrapLines(ctx, title, cardW - 96, 2);
  const titleStartY = cardY + 118;
  titleLines.forEach((line, i) =>
    ctx.fillText(line, width / 2, titleStartY + i * 54)
  );

  let headerBottomY = titleStartY + titleLines.length * 54 + 6;
  if (description && description.trim()) {
    ctx.fillStyle = "#5D5172";
    ctx.font = "600 26px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(truncateText(ctx, description.trim(), cardW - 104), width / 2, headerBottomY + 16);
    headerBottomY += 44;
  }

  const displayOptions = options.slice(0, 12);
  const totalVotes = displayOptions.reduce((sum, o) => sum + (o.vote_count || 0), 0);
  const maxVotes = Math.max(0, ...displayOptions.map((o) => o.vote_count || 0));
  const posters = await Promise.all(displayOptions.map((o) => loadPoster(o)));

  const areaX = cardX + 44;
  const areaY = headerBottomY + 24;
  const areaW = cardW - 88;
  const areaH = cardY + cardH - areaY - 46;

  if (layout === "vs" && displayOptions.length >= 2) {
    // Pick top 2 by vote count when showVotes is on, otherwise first 2
    const rankedIdx = displayOptions
      .map((_, i) => i)
      .sort((a, b) =>
        showVotes
          ? (displayOptions[b].vote_count || 0) - (displayOptions[a].vote_count || 0)
          : a - b
      )
      .slice(0, 2);

    const gap = 36;
    const pW = Math.floor((areaW - gap) / 2);
    const pH = Math.min(620, areaH - 180);
    const y = areaY + 16;

    rankedIdx.forEach((optIdx, pos) => {
      const opt = displayOptions[optIdx];
      const poster = posters[optIdx];
      const x = areaX + pos * (pW + gap);
      const votes = opt.vote_count || 0;
      const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
      const isWinner = showVotes && maxVotes > 0 && votes === maxVotes;

      ctx.save();
      drawRoundedRect(ctx, x, y, pW, pH, 30);
      ctx.fillStyle = "#F7F4FC";
      ctx.fill();
      ctx.clip();
      if (poster) {
        drawImageCover(ctx, poster, x, y, pW, pH);
      } else {
        ctx.fillStyle = pos === 0 ? "#EDE9FE" : "#FFE4EC";
        ctx.fillRect(x, y, pW, pH);
        ctx.fillStyle = "#181126";
        ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
        const fallbackLines = wrapLines(ctx, opt.title, pW - 40, 3);
        fallbackLines.forEach((ln, li) =>
          ctx.fillText(ln, x + pW / 2, y + pH / 2 + (li - (fallbackLines.length - 1) / 2) * 44)
        );
      }
      ctx.restore();

      if (isWinner) {
        ctx.fillStyle = "#FFB443";
        drawRoundedRect(ctx, x + 18, y + 18, 128, 42, 21);
        ctx.fill();
        ctx.fillStyle = "#181126";
        ctx.font = "800 22px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText("LEAD", x + 82, y + 40);
      }

      ctx.fillStyle = "#181126";
      ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(truncateText(ctx, opt.title, pW - 8), x + pW / 2, y + pH + 44);
      if (showVotes) {
        ctx.fillStyle = isWinner ? "#C81E46" : theme.badgeColor;
        ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(`${pct}% · ${votes}`, x + pW / 2, y + pH + 88);
        ctx.fillStyle = "#EFEAF7";
        drawRoundedRect(ctx, x + 12, y + pH + 112, pW - 24, 18, 9);
        ctx.fill();
        if (pct > 0) {
          ctx.fillStyle = isWinner ? "#FF5E7E" : theme.badgeColor;
          drawRoundedRect(
            ctx,
            x + 12,
            y + pH + 112,
            Math.max(18, ((pW - 24) * pct) / 100),
            18,
            9
          );
          ctx.fill();
        }
      } else if (opt.year) {
        ctx.fillStyle = "#5D5172";
        ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(opt.year, x + pW / 2, y + pH + 84);
      }
    });

    ctx.fillStyle = "#181126";
    ctx.beginPath();
    ctx.arc(width / 2, y + pH / 2, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("VS", width / 2, y + pH / 2 + 2);
  } else if (layout === "list") {
    const count = displayOptions.length;
    const gap = count > 8 ? 10 : count > 5 ? 14 : 20;
    const rowH = Math.min(138, Math.floor((areaH - gap * (count - 1)) / count));
    const thumbW = Math.round(rowH * 0.62);
    const thumbH = rowH - 18;

    displayOptions.forEach((opt, i) => {
      const y = areaY + i * (rowH + gap);
      const votes = opt.vote_count || 0;
      const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
      const isWinner = showVotes && maxVotes > 0 && votes === maxVotes;

      ctx.fillStyle = isWinner ? "#FFF1F4" : "#F7F4FC";
      drawRoundedRect(ctx, areaX, y, areaW, rowH, 22);
      ctx.fill();

      const poster = posters[i];
      if (poster) {
        ctx.save();
        drawRoundedRect(ctx, areaX + 12, y + 9, thumbW, thumbH, 12);
        ctx.clip();
        drawImageCover(ctx, poster, areaX + 12, y + 9, thumbW, thumbH);
        ctx.restore();
      } else {
        ctx.fillStyle = i % 2 === 0 ? theme.badgeColor : "#FF5E7E";
        drawRoundedRect(ctx, areaX + 12, y + 9, thumbW, thumbH, 12);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 ${Math.max(18, Math.round(rowH * 0.28))}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), areaX + 12 + thumbW / 2, y + rowH / 2 + 1);
      }

      const textX = areaX + thumbW + 30;
      const textMaxW = areaW - thumbW - (showVotes ? 170 : 50);
      ctx.textAlign = "left";
      ctx.fillStyle = "#181126";
      ctx.font = `800 ${count > 7 ? 24 : 30}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText(
        truncateText(ctx, opt.title, textMaxW),
        textX,
        showVotes ? y + rowH * 0.36 : y + rowH / 2 - (opt.year ? 10 : 0)
      );

      if (showVotes) {
        ctx.textAlign = "right";
        ctx.fillStyle = isWinner ? "#C81E46" : theme.badgeColor;
        ctx.font = `800 ${count > 7 ? 22 : 28}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(`${pct}%`, areaX + areaW - 22, y + rowH * 0.36);

        const barW = areaW - thumbW - 52;
        const barY = y + rowH * 0.64;
        ctx.fillStyle = "#FFFFFF";
        drawRoundedRect(ctx, textX, barY, barW, 14, 7);
        ctx.fill();
        if (pct > 0) {
          ctx.fillStyle = isWinner ? "#FF5E7E" : theme.badgeColor;
          drawRoundedRect(ctx, textX, barY, Math.max(14, (barW * pct) / 100), 14, 7);
          ctx.fill();
        }
      } else if (opt.year) {
        ctx.fillStyle = "#5D5172";
        ctx.font = `700 ${count > 7 ? 18 : 22}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(opt.year, textX, y + rowH / 2 + 18);
      }

      ctx.textAlign = "center";
    });
  } else {
    // Poster Grid layout (auto-sizes for 2..12 movies!)
    const count = displayOptions.length;
    const cols = count <= 4 ? 2 : count <= 6 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const gap = count > 6 ? 16 : 22;
    const cellW = Math.floor((areaW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((areaH - gap * (rows - 1)) / rows);

    displayOptions.forEach((opt, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = areaX + col * (cellW + gap);
      const y = areaY + row * (cellH + gap);
      const poster = posters[i];
      const votes = opt.vote_count || 0;
      const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
      const isWinner = showVotes && maxVotes > 0 && votes === maxVotes;

      ctx.save();
      drawRoundedRect(ctx, x, y, cellW, cellH, count > 6 ? 18 : 26);
      ctx.fillStyle = i % 2 === 0 ? "#EDE9FE" : "#FFE4EC";
      ctx.fill();
      ctx.clip();

      if (poster) {
        drawImageCover(ctx, poster, x, y, cellW, cellH);
      } else {
        ctx.fillStyle = i % 2 === 0 ? theme.badgeColor : "#FF5E7E";
        ctx.fillRect(x, y, cellW, cellH);
      }

      // Bottom dark scrim for crystal-clear title readability
      const scrim = ctx.createLinearGradient(0, y + cellH * 0.48, 0, y + cellH);
      scrim.addColorStop(0, "rgba(24, 17, 38, 0)");
      scrim.addColorStop(1, "rgba(24, 17, 38, 0.88)");
      ctx.fillStyle = scrim;
      ctx.fillRect(x, y, cellW, cellH);

      // Rank or winner pill top-left
      const badgeSize = count > 6 ? 34 : 44;
      ctx.fillStyle = isWinner ? "#FFB443" : "rgba(24, 17, 38, 0.78)";
      drawRoundedRect(ctx, x + 12, y + 12, badgeSize + (isWinner ? 18 : 0), badgeSize, badgeSize / 2);
      ctx.fill();
      ctx.fillStyle = isWinner ? "#181126" : "#FFFFFF";
      ctx.font = `800 ${count > 6 ? 18 : 22}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText(
        isWinner ? `★ #${i + 1}` : `#${i + 1}`,
        x + 12 + (badgeSize + (isWinner ? 18 : 0)) / 2,
        y + 12 + badgeSize / 2 + 1
      );

      // Live vote badge top-right
      if (showVotes) {
        const pillTextV = `${pct}%`;
        ctx.font = `800 ${count > 6 ? 18 : 22}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        const pw = Math.max(58, ctx.measureText(pillTextV).width + 24);
        ctx.fillStyle = isWinner ? "#FF5E7E" : "#FFFFFF";
        drawRoundedRect(ctx, x + cellW - pw - 12, y + 12, pw, badgeSize, badgeSize / 2);
        ctx.fill();
        ctx.fillStyle = isWinner ? "#FFFFFF" : "#181126";
        ctx.fillText(pillTextV, x + cellW - pw / 2 - 12, y + 12 + badgeSize / 2 + 1);
      }

      // Movie title at bottom of cell
      ctx.textAlign = "left";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${count > 6 ? 20 : count > 4 ? 24 : 28}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText(
        truncateText(ctx, opt.title, cellW - 28),
        x + 14,
        y + cellH - (opt.year && count <= 6 ? 40 : 24)
      );
      if (opt.year && count <= 6) {
        ctx.fillStyle = "rgba(255,255,255,0.82)";
        ctx.font = `700 ${count > 4 ? 18 : 20}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(opt.year, x + 14, y + cellH - 16);
      }
      ctx.textAlign = "center";
      ctx.restore();

      if (isWinner) {
        ctx.strokeStyle = "#FFB443";
        ctx.lineWidth = 6;
        drawRoundedRect(ctx, x, y, cellW, cellH, count > 6 ? 18 : 26);
        ctx.stroke();
      }
    });
  }

  // Link sticker guide pill
  ctx.save();
  ctx.setLineDash([16, 14]);
  ctx.strokeStyle = theme.guideBorder;
  ctx.lineWidth = 5;
  ctx.fillStyle = theme.guideBg;
  drawRoundedRect(ctx, 190, 1480, 700, 132, 66);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = theme.id === "midnight" ? "#FFFFFF" : "#181126";
  ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    showVotes ? `Live results · ${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}` : "Paste your vote Link sticker here",
    width / 2,
    1547
  );

  ctx.fillStyle = theme.footerInk;
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`18+ · ${BRAND_NAME}`, width / 2, 1742);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export movie story card."));
    }, "image/png");
  });
}
