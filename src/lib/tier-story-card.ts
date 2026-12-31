import { BRAND_NAME } from "@/lib/brand";
import { getPosterCanvasUrl } from "@/lib/movie-games";
import { getStoryTheme, type StoryThemeId } from "@/lib/story-card";
import { isRankingList, type TierMovieItem, type TierRow } from "@/lib/tier-list";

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

async function loadPoster(item: TierMovieItem): Promise<HTMLImageElement | null> {
  const url = getPosterCanvasUrl(item.poster_path, item.custom_poster_url);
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

export async function renderTierListBlob({
  username,
  title,
  subtitle,
  tiers,
  theme: themeId = "newyear",
}: {
  username: string;
  title: string;
  subtitle?: string | null;
  tiers: TierRow[];
  theme?: StoryThemeId;
}): Promise<Blob> {
  const rankingMode = isRankingList(tiers);
  const width = 1080;
  const height = 1920;
  const theme = getStoryTheme(themeId);
  const isDark = theme.isDark;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: Boolean(theme.isTransparent) });
  if (!ctx) throw new Error("Canvas unavailable.");

  // Full vibrant theme gradient backdrop (or true transparent PNG sticker)
  if (theme.isTransparent) {
    ctx.clearRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 140, height);
    grad.addColorStop(0, theme.stops[0]);
    grad.addColorStop(0.55, theme.stops[1]);
    grad.addColorStop(1, theme.stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (theme.sparkleColor) {
    ctx.fillStyle = theme.sparkleColor;
    for (const [dx, dy, r] of [
      [110, 160, 6],
      [960, 180, 8],
      [160, 1720, 6],
      [920, 1700, 7],
      [82, 860, 5],
      [998, 920, 6],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Brand pill (safe below Instagram top chrome & Suggested audio bar)
  ctx.fillStyle = theme.accentPillBg ?? "#FFFFFF";
  drawRoundedRect(ctx, 290, 216, 500, 72, 36);
  ctx.fill();
  ctx.fillStyle = "#181126";
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `${BRAND_NAME} · ${rankingMode ? "Top Ranking" : "Tier List"}`,
    width / 2,
    253
  );

  // Title header (with frosted pill on Transparent theme so text stays readable over any photo)
  if (theme.isTransparent) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    drawRoundedRect(ctx, 96, 304, width - 192, 128, 34);
    ctx.fill();
  }
  ctx.fillStyle = isDark ? "#FFFFFF" : "#181126";
  ctx.font = "800 50px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(truncateText(ctx, title, width - 140), width / 2, 350);

  ctx.fillStyle = theme.footerInk;
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    subtitle && subtitle.trim()
      ? truncateText(ctx, subtitle.trim(), width - 160)
      : `Ranked by @${username}`,
    width / 2,
    402
  );

  const boardX = 56;
  const boardY = 446;
  const boardW = width - boardX * 2;
  const boardH = 1236;

  // Board container (translucent dark card so theme shines around & subtly through)
  ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.88)" : "rgba(24, 17, 38, 0.86)";
  ctx.shadowColor = "rgba(0,0,0,0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, boardX, boardY, boardW, boardH, 36);
  ctx.fill();
  ctx.shadowColor = "transparent";

  if (rankingMode) {
    const items = (tiers[0]?.items || []).slice(0, 10);
    const posterMap = new Map<string, HTMLImageElement | null>();
    await Promise.all(
      items.map(async (item) => {
        posterMap.set(item.id, await loadPoster(item));
      })
    );

    const pad = 26;
    const gap = 14;
    const count = Math.max(1, items.length);
    const rowH = Math.min(
      148,
      Math.floor((boardH - pad * 2 - gap * (count - 1)) / count)
    );

    items.forEach((item, idx) => {
      const ry = boardY + pad + idx * (rowH + gap);
      const badgeColor =
        idx === 0
          ? "#F5C451"
          : idx === 1
          ? "#E2E8F0"
          : idx === 2
          ? "#FB923C"
          : "rgba(255,255,255,0.16)";
      const badgeInk = idx <= 2 ? "#181126" : "#FFFFFF";

      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      drawRoundedRect(ctx, boardX + pad, ry, boardW - pad * 2, rowH, 22);
      ctx.fill();

      // Rank pill (#1, #2, #3...)
      ctx.fillStyle = badgeColor;
      drawRoundedRect(ctx, boardX + pad + 14, ry + (rowH - 64) / 2, 78, 64, 16);
      ctx.fill();

      ctx.fillStyle = badgeInk;
      ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`#${idx + 1}`, boardX + pad + 53, ry + rowH / 2 + 1);

      // Poster
      const pH = rowH - 22;
      const pW = Math.round(pH * 0.67);
      const px = boardX + pad + 112;
      const py = ry + 11;
      const img = posterMap.get(item.id);
      ctx.save();
      drawRoundedRect(ctx, px, py, pW, pH, 12);
      ctx.fillStyle = "#334155";
      ctx.fill();
      ctx.clip();
      if (img) {
        drawImageCover(ctx, img, px, py, pW, pH);
      }
      ctx.restore();

      // Movie title & year
      const tx = px + pW + 24;
      const maxTW = boardX + boardW - pad - tx - 20;
      ctx.textAlign = "left";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(
        truncateText(ctx, item.title, maxTW),
        tx,
        item.year ? ry + rowH / 2 - 14 : ry + rowH / 2
      );
      if (item.year) {
        ctx.fillStyle = "rgba(255,255,255,0.68)";
        ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(item.year, tx, ry + rowH / 2 + 22);
      }
    });
  } else {
    // Classic Tier List grid
    const visibleTiers = tiers.slice(0, 8);
    const posterMap = new Map<string, HTMLImageElement | null>();
    await Promise.all(
      visibleTiers.flatMap((row) =>
        row.items.slice(0, 7).map(async (item) => {
          const img = await loadPoster(item);
          posterMap.set(item.id, img);
        })
      )
    );

    const pad = 22;
    const gap = 14;
    const count = Math.max(1, visibleTiers.length);
    const rowH = Math.min(
      236,
      Math.floor((boardH - pad * 2 - gap * (count - 1)) / count)
    );
    const labelW = 138;

    visibleTiers.forEach((row, idx) => {
      const ry = boardY + pad + idx * (rowH + gap);

      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      drawRoundedRect(ctx, boardX + pad, ry, boardW - pad * 2, rowH, 20);
      ctx.fill();

      ctx.fillStyle = row.color || "#FF5E7E";
      drawRoundedRect(ctx, boardX + pad, ry, labelW, rowH, 20);
      ctx.fill();
      ctx.fillRect(boardX + pad + labelW - 20, ry, 20, rowH);

      ctx.fillStyle = "#181126";
      ctx.font = `800 ${row.label.length > 3 ? 28 : 48}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(
        truncateText(ctx, row.label, labelW - 18),
        boardX + pad + labelW / 2,
        ry + rowH / 2 + 2
      );

      const items = row.items.slice(0, 7);
      const itemsAreaX = boardX + pad + labelW + 16;
      const itemsAreaW = boardW - pad * 2 - labelW - 32;
      const itemGap = 12;
      const pH = rowH - 22;
      const maxPW = Math.round(pH * 0.67);
      const pW =
        items.length > 0
          ? Math.min(
              maxPW,
              Math.floor((itemsAreaW - itemGap * (items.length - 1)) / items.length)
            )
          : maxPW;

      items.forEach((item, i) => {
        const ix = itemsAreaX + i * (pW + itemGap);
        const iy = ry + 11;
        const img = posterMap.get(item.id);
        ctx.save();
        drawRoundedRect(ctx, ix, iy, pW, pH, 12);
        ctx.fillStyle = "#334155";
        ctx.fill();
        ctx.clip();
        if (img) {
          drawImageCover(ctx, img, ix, iy, pW, pH);
        } else {
          ctx.fillStyle = "#475569";
          ctx.fillRect(ix, iy, pW, pH);
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            truncateText(ctx, item.title, pW - 10),
            ix + pW / 2,
            iy + pH / 2
          );
        }
        ctx.restore();
      });
    });
  }

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = theme.footerInk;
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`@${username} · Create yours on ${BRAND_NAME}`, width / 2, 1762);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export tier list PNG."));
    }, "image/png");
  });
}
