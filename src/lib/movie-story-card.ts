import { BRAND_NAME } from "@/lib/brand";

export interface MovieStoryOption {
  title: string;
  year: string | null;
  poster_path: string | null;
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

async function loadPoster(posterPath: string | null): Promise<HTMLImageElement | null> {
  if (!posterPath) return null;
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Poster load failed"));
      img.src = `https://image.tmdb.org/t/p/w500${posterPath}`;
    });
  } catch {
    return null;
  }
}

export async function renderMovieBattleBlob({
  username,
  title,
  options,
}: {
  username: string;
  title: string;
  options: MovieStoryOption[];
}): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  const grad = ctx.createLinearGradient(0, 0, 140, height);
  grad.addColorStop(0, "#7C3AED");
  grad.addColorStop(0.56, "#FF5E7E");
  grad.addColorStop(1, "#FFB443");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Top brand pill
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, 360, 190, 360, 86, 43);
  ctx.fill();
  ctx.fillStyle = "#181126";
  ctx.font = "800 38px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${BRAND_NAME} · Movie Vote`, width / 2, 234);

  // Main white board card
  const cardX = 80;
  const cardY = 340;
  const cardW = width - cardX * 2;
  const cardH = 980;
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(24, 17, 38, 0.22)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.fillStyle = "#6D28D9";
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`@${username} asks`, width / 2, cardY + 76);

  ctx.fillStyle = "#181126";
  ctx.font = "800 50px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(truncateText(ctx, title, cardW - 100), width / 2, cardY + 146);

  const posters = await Promise.all(options.map((o) => loadPoster(o.poster_path)));
  const count = Math.min(options.length, 4);

  if (count === 2) {
    const pW = 340;
    const pH = 510;
    const gap = 52;
    const startX = (width - (pW * 2 + gap)) / 2;
    const y = cardY + 235;

    for (let i = 0; i < 2; i++) {
      const x = startX + i * (pW + gap);
      const poster = posters[i];
      ctx.save();
      drawRoundedRect(ctx, x, y, pW, pH, 32);
      ctx.fillStyle = "#F7F4FC";
      ctx.fill();
      ctx.clip();
      if (poster) {
        ctx.drawImage(poster, x, y, pW, pH);
      } else {
        ctx.fillStyle = i === 0 ? "#EDE9FE" : "#FFE4EC";
        ctx.fillRect(x, y, pW, pH);
        ctx.fillStyle = "#181126";
        ctx.font = "800 36px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(truncateText(ctx, options[i].title, pW - 40), x + pW / 2, y + pH / 2);
      }
      ctx.restore();

      ctx.fillStyle = "#181126";
      ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(truncateText(ctx, options[i].title, pW), x + pW / 2, y + pH + 46);
      if (options[i].year) {
        ctx.fillStyle = "#5D5172";
        ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(options[i].year!, x + pW / 2, y + pH + 86);
      }
    }

    // Crisp VS pill
    ctx.fillStyle = "#181126";
    ctx.beginPath();
    ctx.arc(width / 2, y + pH / 2, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("VS", width / 2, y + pH / 2 + 2);
  } else {
    const rowH = 148;
    const rowGap = 24;
    const startY = cardY + 230;
    const rowW = cardW - 96;
    const rowX = cardX + 48;

    for (let i = 0; i < count; i++) {
      const y = startY + i * (rowH + rowGap);
      ctx.fillStyle = "#F7F4FC";
      drawRoundedRect(ctx, rowX, y, rowW, rowH, 28);
      ctx.fill();

      const poster = posters[i];
      if (poster) {
        ctx.save();
        drawRoundedRect(ctx, rowX + 16, y + 14, 82, 120, 14);
        ctx.clip();
        ctx.drawImage(poster, rowX + 16, y + 14, 82, 120);
        ctx.restore();
      } else {
        ctx.fillStyle = i % 2 === 0 ? "#7C3AED" : "#FF5E7E";
        drawRoundedRect(ctx, rowX + 16, y + 24, 72, 100, 14);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), rowX + 52, y + 76);
      }

      ctx.textAlign = "left";
      ctx.fillStyle = "#181126";
      ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(truncateText(ctx, options[i].title, rowW - 150), rowX + 124, y + 60);
      if (options[i].year) {
        ctx.fillStyle = "#5D5172";
        ctx.font = "700 26px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(options[i].year!, rowX + 124, y + 104);
      }
      ctx.textAlign = "center";
    }
  }

  // Link sticker guide pill
  ctx.save();
  ctx.setLineDash([16, 14]);
  ctx.strokeStyle = "rgba(24, 17, 38, 0.58)";
  ctx.lineWidth = 5;
  ctx.fillStyle = "rgba(255, 255, 255, 0.44)";
  drawRoundedRect(ctx, 190, 1410, 700, 136, 68);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#181126";
  ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Paste your vote Link sticker here", width / 2, 1478);

  ctx.fillStyle = "rgba(24, 17, 38, 0.8)";
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`18+ · ${BRAND_NAME}`, width / 2, 1740);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export movie story card."));
    }, "image/png");
  });
}
