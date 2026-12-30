/**
 * Shared mobile-reliable Story export, Copy Image, & Web Share helper.
 *
 * Why Instagram Web Share sometimes opens blank on Android:
 * Chrome's `navigator.share({ files })` shares a temporary FileProvider URI.
 * Several Android Instagram builds open Stories from that intent without
 * reading the image URI. Providing 1-tap **Save image → Open Instagram**
 * (plus **Copy image** for pasting directly in Story and a long-pressable
 * rendered `<img>`) gives creators a 100% reliable path on every phone.
 */

export async function blobToShareFile(
  blob: Blob,
  baseFilename: string,
  keepPng: boolean
): Promise<File> {
  const stem = baseFilename.replace(/\.(png|jpe?g|webp)$/i, "");

  if (keepPng) {
    return new File([blob], `${stem}.png`, {
      type: "image/png",
      lastModified: Date.now(),
    });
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
        return new File([jpegBlob], `${stem}.jpg`, {
          type: "image/jpeg",
          lastModified: Date.now(),
        });
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall back to original PNG blob if JPEG transcoding fails
  }

  return new File([blob], `${stem}.png`, {
    type: "image/png",
    lastModified: Date.now(),
  });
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

export async function copyImageToClipboard(pngBlob: Blob): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": pngBlob }),
    ]);
    return true;
  } catch {
    return false;
  }
}

export type ShareOutcome =
  | { status: "shared" }
  | { status: "aborted" }
  | { status: "retry_ready" }
  | { status: "downloaded" }
  | { status: "error"; message: string };

/**
 * Calls `navigator.share({ files: [freshFile] })` immediately without awaiting
 * anything beforehand. Always clones a fresh File instance with a current
 * timestamp so Chromium doesn't pass a stale backing handle on repeat shares.
 */
export async function shareStoryFileSync(
  file: File,
  fallbackDownloadBlob?: Blob
): Promise<ShareOutcome> {
  const freshFile = new File([file], file.name, {
    type: file.type || "image/jpeg",
    lastModified: Date.now(),
  });

  if (canShareFile(freshFile)) {
    try {
      await navigator.share({ files: [freshFile] });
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

  triggerBlobDownload(fallbackDownloadBlob ?? freshFile, freshFile.name);
  return { status: "downloaded" };
}
