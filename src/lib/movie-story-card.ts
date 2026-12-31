import { BRAND_NAME } from "@/lib/brand";
import {
  getPosterCanvasUrl,
  type RoundHistoryEntry,
} from "@/lib/movie-games";
import { getStoryTheme, type StoryThemeId } from "@/lib/story-card";

export type MovieStoryLayout = "grid" | "vs" | "list" | "winner" | "round";

export interface MovieStoryOption {
  id?: string;
  title: string;
  year: string | null;
  poster_path: string | null;
  custom_poster_url?: string | null;
  vote_count?: number;
  eliminated_in_round?: number | null;
}

export interface MovieStoryOptions {
  username: string;
  title: string;
  description?: string | null;
  categoryLabel?: string;
  mode?: "poll" | "battle";
  currentRound?: number;
  winnerOptionId?: string | null;
  roundHistory?: RoundHistoryEntry[];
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

function drawSparkles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  color = "rgba(245, 196, 81, 0.85)"
) {
  const dots = [
    [110, 180, 7],
    [940, 210, 9],
    [160, 1460, 6],
    [920, 1520, 8],
    [220, 1690, 5],
    [870, 1680, 6],
    [70, 840, 6],
    [1010, 760, 7],
    [860, 120, 5],
    [200, 110, 5],
  ];
  ctx.fillStyle = color;
  for (const [x, y, r] of dots) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  void width;
  void height;
}

async function loadPoster(
  posterPath: string | null,
  customUrl?: string | null
): Promise<HTMLImageElement | null> {
  const url = getPosterCanvasUrl(posterPath, customUrl);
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
  mode = "poll",
  currentRound = 1,
  winnerOptionId = null,
  roundHistory = [],
  options,
  layout = "grid",
  theme: themeId = "sunset",
  showVotes = false,
}: MovieStoryOptions): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const theme = getStoryTheme(themeId);
  const isDarkTheme = theme.isDark;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: Boolean(theme.isTransparent) });
  if (!ctx) throw new Error("Canvas unavailable.");

  // Backdrop gradient (or true transparent PNG sticker background)
  if (theme.isTransparent) {
    ctx.clearRect(0, 0, width, height);
  } else {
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
  }

  if (theme.sparkleColor || layout === "winner") {
    drawSparkles(ctx, width, height, theme.sparkleColor);
  }

  const displayOptions = options.slice(0, 12);
  const isClassicList = layout === "list";
  const listCount = displayOptions.length;
  const listRowH = listCount <= 4 ? 148 : listCount <= 6 ? 128 : Math.max(82, Math.floor(860 / listCount));
  const listRowGap = listCount <= 4 ? 24 : listCount <= 6 ? 18 : 12;
  const listContentH = listCount > 0 ? listCount * listRowH + (listCount - 1) * listRowGap : 148;
  const hasDesc = Boolean(description && description.trim());

  // Classic List mode uses the original compact white card hugging the movie rows (matching ba14cea)
  const cardX = isClassicList ? 80 : 64;
  const cardW = width - cardX * 2;
  const classicHeaderH = hasDesc ? 268 : 230;
  const classicCardH = Math.min(1180, Math.max(540, classicHeaderH + listContentH + 62));
  const cardH = isClassicList ? classicCardH : 1190;
  const cardY = isClassicList
    ? Math.max(296, Math.round((1390 - classicCardH) / 2) + 120)
    : 242;

  const pillY = isClassicList ? Math.max(120, cardY - 110) : 162;

  // Top brand pill
  ctx.font = isClassicList
    ? "800 36px 'Plus Jakarta Sans', system-ui, sans-serif"
    : "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
  const pillText =
    layout === "winner"
      ? `${BRAND_NAME} · Champion`
      : layout === "round"
      ? `${BRAND_NAME} · Battle Round ${currentRound}`
      : mode === "battle"
      ? `${BRAND_NAME} · Vote Out · R${currentRound}`
      : isClassicList && categoryLabel === "Movie Night"
      ? `${BRAND_NAME} · Movie Vote`
      : `${BRAND_NAME} · ${categoryLabel}`;
  const pillH = isClassicList ? 84 : 78;
  const pillW = Math.max(360, ctx.measureText(pillText).width + 88);
  const pillX = (width - pillW) / 2;
  ctx.fillStyle = layout === "winner" ? "#F5C451" : "#FFFFFF";
  drawRoundedRect(ctx, pillX, pillY - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = "#181126";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, width / 2, pillY + 1);

  // Main white board card
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.fillStyle = theme.badgeColor;
  ctx.font = isClassicList
    ? "800 30px 'Plus Jakarta Sans', system-ui, sans-serif"
    : "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    layout === "winner"
      ? `@${username} · Final Winner`
      : mode === "battle"
      ? `@${username} · Elimination Battle`
      : `@${username} asks`,
    width / 2,
    cardY + (isClassicList ? 74 : 60)
  );

  ctx.fillStyle = "#181126";
  ctx.font = isClassicList
    ? "800 48px 'Plus Jakarta Sans', system-ui, sans-serif"
    : "800 44px 'Plus Jakarta Sans', system-ui, sans-serif";
  const titleLines = wrapLines(ctx, title, cardW - 96, isClassicList ? 1 : 2);
  const titleStartY = cardY + (isClassicList ? 142 : 116);
  if (isClassicList && titleLines.length === 1) {
    ctx.fillText(truncateText(ctx, title, cardW - 100), width / 2, titleStartY);
  } else {
    titleLines.forEach((line, i) =>
      ctx.fillText(line, width / 2, titleStartY + i * 54)
    );
  }

  let headerBottomY = titleStartY + (isClassicList ? 54 : titleLines.length * 54) + 4;
  if (hasDesc) {
    ctx.fillStyle = "#5D5172";
    ctx.font = "600 26px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(
      truncateText(ctx, description!.trim(), cardW - 104),
      width / 2,
      headerBottomY + 12
    );
    headerBottomY += 42;
  }

  const totalVotes = displayOptions.reduce(
    (sum, o) => sum + (o.eliminated_in_round ? 0 : o.vote_count || 0),
    0
  );
  const maxVotes = Math.max(
    0,
    ...displayOptions.map((o) => (o.eliminated_in_round ? 0 : o.vote_count || 0))
  );
  const posters = await Promise.all(
    displayOptions.map((o) => loadPoster(o.poster_path, o.custom_poster_url))
  );

  const areaX = cardX + (isClassicList ? 48 : 44);
  const areaY = isClassicList ? cardY + classicHeaderH : headerBottomY + 24;
  const areaW = cardW - (isClassicList ? 96 : 88);
  const areaH = cardY + cardH - areaY - (isClassicList ? 52 : 46);

  if (layout === "winner") {
    // Pick winner by explicit winnerOptionId, else survivor (battle), else top vote count
    let winnerIdx = winnerOptionId
      ? displayOptions.findIndex((o) => o.id === winnerOptionId)
      : -1;
    if (winnerIdx < 0 && mode === "battle") {
      winnerIdx = displayOptions.findIndex((o) => !o.eliminated_in_round);
    }
    if (winnerIdx < 0) {
      let best = -1;
      displayOptions.forEach((o, idx) => {
        if ((o.vote_count || 0) > best) {
          best = o.vote_count || 0;
          winnerIdx = idx;
        }
      });
    }
    if (winnerIdx < 0) winnerIdx = 0;

    const winner = displayOptions[winnerIdx];
    const winnerPoster = posters[winnerIdx];
    const wPosterW = 460;
    const wPosterH = 660;
    const wx = (width - wPosterW) / 2;
    const wy = areaY + 14;

    // Gold trophy ring glow behind winner poster
    ctx.fillStyle = "#F5C451";
    drawRoundedRect(ctx, wx - 12, wy - 12, wPosterW + 24, wPosterH + 24, 42);
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, wx, wy, wPosterW, wPosterH, 34);
    ctx.fillStyle = "#181126";
    ctx.fill();
    ctx.clip();
    if (winnerPoster) {
      drawImageCover(ctx, winnerPoster, wx, wy, wPosterW, wPosterH);
    } else {
      ctx.fillStyle = theme.badgeColor;
      ctx.fillRect(wx, wy, wPosterW, wPosterH);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 44px 'Plus Jakarta Sans', system-ui, sans-serif";
      wrapLines(ctx, winner.title, wPosterW - 56, 3).forEach((ln, i, arr) =>
        ctx.fillText(ln, width / 2, wy + wPosterH / 2 + (i - (arr.length - 1) / 2) * 54)
      );
    }
    ctx.restore();

    // Champion badge overlay
    ctx.fillStyle = "#F5C451";
    drawRoundedRect(ctx, width / 2 - 140, wy - 30, 280, 60, 30);
    ctx.fill();
    ctx.fillStyle = "#181126";
    ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("★ WINNER ★", width / 2, wy);

    ctx.fillStyle = "#181126";
    ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(
      truncateText(ctx, winner.title, areaW - 32),
      width / 2,
      wy + wPosterH + 62
    );

    const wVotes = winner.vote_count || 0;
    const wPct = totalVotes > 0 ? Math.round((wVotes / totalVotes) * 100) : 0;
    ctx.fillStyle = theme.badgeColor;
    ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
    const subline =
      mode === "battle"
        ? `Last movie standing · ${roundHistory.length} rounds`
        : totalVotes > 0
        ? `${wPct}% of votes (${wVotes}/${totalVotes})`
        : winner.year || "Champion pick";
    ctx.fillText(subline, width / 2, wy + wPosterH + 114);

    // Runner-up note
    if (mode === "battle" && roundHistory.length > 0) {
      const lastOut = roundHistory[roundHistory.length - 1];
      ctx.fillStyle = "#5D5172";
      ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(
        `Runner-up: ${truncateText(ctx, lastOut.eliminated_title, 480)} (out R${lastOut.round})`,
        width / 2,
        wy + wPosterH + 162
      );
    } else if (displayOptions.length > 1) {
      const runnerUp = [...displayOptions]
        .filter((_, idx) => idx !== winnerIdx)
        .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))[0];
      if (runnerUp) {
        const rPct =
          totalVotes > 0 ? Math.round(((runnerUp.vote_count || 0) / totalVotes) * 100) : 0;
        ctx.fillStyle = "#5D5172";
        ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(
          totalVotes > 0
            ? `Runner-up: ${truncateText(ctx, runnerUp.title, 440)} · ${rPct}%`
            : `Over ${displayOptions.length - 1} other picks`,
          width / 2,
          wy + wPosterH + 162
        );
      }
    }
  } else if (layout === "round") {
    const lastOut = roundHistory[roundHistory.length - 1] ?? null;
    const survivors = displayOptions
      .map((o, i) => ({ opt: o, poster: posters[i] }))
      .filter((x) => !x.opt.eliminated_in_round);

    if (lastOut) {
      const outPoster = await loadPoster(
        lastOut.eliminated_poster_path,
        lastOut.eliminated_custom_poster_url
      );

      // Eliminated banner card
      const boxH = 260;
      ctx.fillStyle = "#FFF1F4";
      ctx.strokeStyle = "#C81E46";
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, areaX, areaY, areaW, boxH, 32);
      ctx.fill();
      ctx.stroke();

      if (outPoster) {
        ctx.save();
        drawRoundedRect(ctx, areaX + 26, areaY + 26, 138, 208, 18);
        ctx.clip();
        ctx.globalAlpha = 0.65;
        drawImageCover(ctx, outPoster, areaX + 26, areaY + 26, 138, 208);
        ctx.restore();
      } else {
        ctx.fillStyle = "#C81E46";
        drawRoundedRect(ctx, areaX + 26, areaY + 26, 138, 208, 18);
        ctx.fill();
      }

      ctx.textAlign = "left";
      ctx.fillStyle = "#C81E46";
      ctx.font = "800 26px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(
        `ROUND ${lastOut.round} · VOTED OUT`,
        areaX + 194,
        areaY + 72
      );
      ctx.fillStyle = "#181126";
      ctx.font = "800 40px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(
        truncateText(ctx, lastOut.eliminated_title, areaW - 224),
        areaX + 194,
        areaY + 132
      );
      ctx.fillStyle = "#5D5172";
      ctx.font = "700 26px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(
        lastOut.total_votes > 0
          ? `${lastOut.votes}/${lastOut.total_votes} votes to eliminate`
          : "Eliminated in round " + lastOut.round,
        areaX + 194,
        areaY + 186
      );
      ctx.textAlign = "center";
    }

    const survY = lastOut ? areaY + 322 : areaY + 10;
    ctx.fillStyle = "#181126";
    ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(
      `Still alive (${survivors.length}) — vote who leaves next!`,
      width / 2,
      survY
    );

    const gridTop = survY + 38;
    const gridH = cardY + cardH - gridTop - 44;
    const count = survivors.length;
    const cols = count <= 4 ? 2 : count <= 6 ? 2 : 3;
    const rows = Math.max(1, Math.ceil(count / cols));
    const gap = count > 6 ? 14 : 20;
    const cellW = Math.floor((areaW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((gridH - gap * (rows - 1)) / rows);

    survivors.forEach(({ opt, poster }, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = areaX + col * (cellW + gap);
      const y = gridTop + row * (cellH + gap);

      ctx.save();
      drawRoundedRect(ctx, x, y, cellW, cellH, count > 6 ? 18 : 24);
      ctx.fillStyle = "#F7F4FC";
      ctx.fill();
      ctx.clip();
      if (poster) {
        drawImageCover(ctx, poster, x, y, cellW, cellH);
      } else {
        ctx.fillStyle = i % 2 === 0 ? theme.badgeColor : "#FF5E7E";
        ctx.fillRect(x, y, cellW, cellH);
      }
      const scrim = ctx.createLinearGradient(0, y + cellH * 0.5, 0, y + cellH);
      scrim.addColorStop(0, "rgba(24,17,38,0)");
      scrim.addColorStop(1, "rgba(24,17,38,0.88)");
      ctx.fillStyle = scrim;
      ctx.fillRect(x, y, cellW, cellH);

      ctx.textAlign = "left";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${count > 6 ? 20 : 26}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, opt.title, cellW - 24), x + 12, y + cellH - 22);
      ctx.textAlign = "center";
      ctx.restore();
    });
  } else if (layout === "vs" && displayOptions.length >= 2) {
    const aliveIndices = displayOptions
      .map((o, i) => ({ o, i }))
      .filter(({ o }) => !o.eliminated_in_round);
    const sourceIdx =
      aliveIndices.length >= 2
        ? aliveIndices.map((x) => x.i)
        : displayOptions.map((_, i) => i);

    const rankedIdx = [...sourceIdx]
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
        ctx.fillStyle = mode === "battle" ? "#C81E46" : "#FFB443";
        drawRoundedRect(ctx, x + 18, y + 18, 150, 42, 21);
        ctx.fill();
        ctx.fillStyle = mode === "battle" ? "#FFFFFF" : "#181126";
        ctx.font = "800 21px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(mode === "battle" ? "AT RISK" : "LEAD", x + 93, y + 40);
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
    const gap = listRowGap;
    const rowH = listRowH;
    const thumbW = count <= 4 ? 82 : Math.round(rowH * 0.6);
    const thumbH = count <= 4 ? 120 : rowH - 20;
    const thumbYPad = Math.round((rowH - thumbH) / 2);

    displayOptions.forEach((opt, i) => {
      const y = areaY + i * (rowH + gap);
      const isOut = Boolean(opt.eliminated_in_round);
      const votes = opt.vote_count || 0;
      const pct = totalVotes > 0 && !isOut ? Math.round((votes / totalVotes) * 100) : 0;
      const isWinner = showVotes && !isOut && maxVotes > 0 && votes === maxVotes;

      ctx.fillStyle = isOut ? "#F3F0F7" : isWinner ? "#FFF1F4" : "#F7F4FC";
      drawRoundedRect(ctx, areaX, y, areaW, rowH, 28);
      ctx.fill();

      const poster = posters[i];
      ctx.save();
      if (isOut) ctx.globalAlpha = 0.45;
      if (poster) {
        drawRoundedRect(ctx, areaX + 16, y + thumbYPad, thumbW, thumbH, 14);
        ctx.clip();
        drawImageCover(ctx, poster, areaX + 16, y + thumbYPad, thumbW, thumbH);
      } else {
        ctx.fillStyle = isOut ? "#8B7DA6" : i % 2 === 0 ? theme.badgeColor : "#FF5E7E";
        drawRoundedRect(ctx, areaX + 16, y + thumbYPad, thumbW, thumbH, 14);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 ${Math.max(20, Math.round(rowH * 0.24))}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), areaX + 16 + thumbW / 2, y + rowH / 2 + 1);
      }
      ctx.restore();

      const textX = areaX + thumbW + 42;
      const textMaxW = areaW - thumbW - (showVotes || isOut ? 190 : 62);
      ctx.textAlign = "left";
      ctx.fillStyle = isOut ? "#5D5172" : "#181126";
      ctx.font = `800 ${count <= 4 ? 34 : count <= 6 ? 30 : 25}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText(
        truncateText(ctx, opt.title, textMaxW),
        textX,
        showVotes && !isOut
          ? y + rowH * 0.36
          : opt.year
          ? y + (count <= 4 ? 60 : rowH * 0.38)
          : y + rowH / 2
      );

      if (isOut) {
        ctx.textAlign = "right";
        ctx.fillStyle = "#C81E46";
        ctx.font = `800 ${count > 7 ? 20 : 24}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(`OUT R${opt.eliminated_in_round}`, areaX + areaW - 24, y + rowH / 2);
      } else if (showVotes) {
        ctx.textAlign = "right";
        ctx.fillStyle = isWinner ? "#C81E46" : theme.badgeColor;
        ctx.font = `800 ${count > 7 ? 22 : 28}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(`${pct}%`, areaX + areaW - 24, y + rowH * 0.36);

        const barW = areaW - thumbW - 66;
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
        ctx.font = `700 ${count <= 4 ? 26 : count <= 6 ? 24 : 20}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(opt.year, textX, y + (count <= 4 ? 104 : rowH * 0.69));
      }

      ctx.textAlign = "center";
    });
  } else {
    // Poster Grid layout (auto-sizes for 2..12 movies with centered last row)
    const count = displayOptions.length;
    const cols = count <= 4 ? 2 : count <= 6 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const gap = count > 6 ? 16 : 22;
    const cellW = Math.floor((areaW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((areaH - gap * (rows - 1)) / rows);

    displayOptions.forEach((opt, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const itemsInRow = row === rows - 1 ? count - row * cols : cols;
      const rowW = itemsInRow * cellW + (itemsInRow - 1) * gap;
      const rowStartX = areaX + Math.round((areaW - rowW) / 2);
      const x = rowStartX + col * (cellW + gap);
      const y = areaY + row * (cellH + gap);
      const poster = posters[i];
      const isOut = Boolean(opt.eliminated_in_round);
      const votes = opt.vote_count || 0;
      const pct = totalVotes > 0 && !isOut ? Math.round((votes / totalVotes) * 100) : 0;
      const isWinner = showVotes && !isOut && maxVotes > 0 && votes === maxVotes;

      ctx.save();
      drawRoundedRect(ctx, x, y, cellW, cellH, count > 6 ? 18 : 26);
      ctx.fillStyle = i % 2 === 0 ? "#EDE9FE" : "#FFE4EC";
      ctx.fill();
      ctx.clip();

      if (poster) {
        if (isOut) ctx.globalAlpha = 0.4;
        drawImageCover(ctx, poster, x, y, cellW, cellH);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = isOut ? "#64748B" : i % 2 === 0 ? theme.badgeColor : "#FF5E7E";
        ctx.fillRect(x, y, cellW, cellH);
      }

      const scrim = ctx.createLinearGradient(0, y + cellH * 0.48, 0, y + cellH);
      scrim.addColorStop(0, "rgba(24, 17, 38, 0)");
      scrim.addColorStop(1, "rgba(24, 17, 38, 0.9)");
      ctx.fillStyle = scrim;
      ctx.fillRect(x, y, cellW, cellH);

      const badgeSize = count > 6 ? 34 : 44;
      if (isOut) {
        ctx.fillStyle = "#C81E46";
        drawRoundedRect(ctx, x + 12, y + 12, 98, badgeSize, badgeSize / 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 ${count > 6 ? 16 : 20}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(`OUT R${opt.eliminated_in_round}`, x + 61, y + 12 + badgeSize / 2 + 1);
      } else {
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
      }

      if (showVotes && !isOut) {
        const pillTextV = `${pct}%`;
        ctx.font = `800 ${count > 6 ? 18 : 22}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        const pw = Math.max(58, ctx.measureText(pillTextV).width + 24);
        ctx.fillStyle = isWinner ? "#FF5E7E" : "#FFFFFF";
        drawRoundedRect(ctx, x + cellW - pw - 12, y + 12, pw, badgeSize, badgeSize / 2);
        ctx.fill();
        ctx.fillStyle = isWinner ? "#FFFFFF" : "#181126";
        ctx.fillText(pillTextV, x + cellW - pw / 2 - 12, y + 12 + badgeSize / 2 + 1);
      }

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
  const stickerH = isClassicList ? 136 : 128;
  const stickerY = isClassicList
    ? Math.min(1530, cardY + cardH + 92)
    : 1495;
  ctx.save();
  ctx.setLineDash([16, 14]);
  ctx.strokeStyle = theme.guideBorder;
  ctx.lineWidth = 5;
  ctx.fillStyle = theme.guideBg;
  drawRoundedRect(ctx, 190, stickerY, 700, stickerH, stickerH / 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = isDarkTheme ? "#FFFFFF" : "#181126";
  ctx.font = isClassicList
    ? "800 34px 'Plus Jakarta Sans', system-ui, sans-serif"
    : "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    layout === "winner"
      ? "Official Winner · Made with " + BRAND_NAME
      : layout === "round"
      ? `Round ${currentRound} live · Paste Link sticker`
      : showVotes
      ? `Live results · ${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`
      : "Paste your vote Link sticker here",
    width / 2,
    stickerY + stickerH / 2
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
