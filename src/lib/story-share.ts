/**
 * Shared mobile-reliable Story export & Web Share helper.
 *
 * Why this exists:
 * 1. Android Instagram Stories handles lightweight `image/jpeg` files much more
 *    reliably than large RGBA PNGs (alpha PNGs can open blank or silently fail).
 *    Transparent theme keeps `image/png` so alpha cutouts stay intact.
 * 2. Calling `navigator.share({ files: [file] })` asynchronously after fetching
 *    posters/rendering canvas loses transient user activation on Chrome/Safari.
 *    Modals pre-render `readyFile` in the background so Share fires synchronously
 *    inside the tap gesture, passing `{ files: [file] }` only (no extra `title`).
 */

export async function blobToShareFile(
  blob: Blob,
  baseFilename: string,
  keepPng: boolean
): Promise<File> {
  const stem = baseFilename.replace(/\.(png|jpe?g|webp)$/i, "");

  if (keepPng) {
    return new File([blob], `${stem}.png`, { type: "image/png" });
  }

  try {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = objectUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || 1080;
      canvas.height = img.naturalHeight || 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.fillStyle = "#181126";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const jpegBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92);
      });

      if (jpegBlob && jpegBlob.size > 0) {
        return new File([jpegBlob], `${stem}.jpg`, { type: "image/jpeg" });
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall back to original PNG blob if JPEG transcoding fails
  }

  return new File([blob], `${stem}.png`, { type: "image/png" });
}

export function isLikelyInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger/i.test(
    navigator.userAgent || ""
  );
}

export function canShareFile(file: File): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return true;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function triggerBlobDownload(blob: Blob | File, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export type ShareOutcome =
  | { status: "shared" }
  | { status: "aborted" }
  | { status: "retry_ready" }
  | { status: "downloaded" }
  | { status: "error"; message: string };

/**
 * Calls `navigator.share({ files: [file] })` immediately without awaiting anything
 * beforehand when a pre-rendered `File` is supplied.
 */
export async function shareStoryFileSync(
  file: File,
  fallbackDownloadBlob?: Blob
): Promise<ShareOutcome> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file] });
      return { status: "shared" };
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "AbortError") {
        return { status: "aborted" };
      }
      if (name === "NotAllowedError") {
        return { status: "retry_ready" };
      }
    }
  }

  triggerBlobDownload(fallbackDownloadBlob ?? file, file.name);
  return { status: "downloaded" };
}
