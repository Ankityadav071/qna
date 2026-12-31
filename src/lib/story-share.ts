/**
 * Direct 1-tap Story share helper matching QNA's original working Web Share flow:
 * - Always shares a crisp `image/png` File (no JPEG re-encoding).
 * - Pre-renders the PNG Blob in the background so `navigator.share()` fires
 *   synchronously inside the tap gesture without losing transient activation.
 * - Sends `{ files: [file], title }` (and falls back to `{ files: [file] }` if
 *   a browser rejects `title` alongside `files`).
 */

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
  | { status: "downloaded" };

/**
 * Calls `navigator.share({ files: [file], title })` synchronously with zero
 * awaits before the call, using a fresh `image/png` File from the rendered blob.
 */
export async function shareStoryPngSync(
  pngBlob: Blob,
  filename: string,
  title: string
): Promise<ShareOutcome> {
  const file = new File([pngBlob], filename, { type: "image/png" });

  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title });
      return { status: "shared" };
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "AbortError") {
        return { status: "aborted" };
      }
      if (name === "NotAllowedError") {
        return { status: "retry_ready" };
      }
      // Retry once without `title` if the browser rejected title + files together.
      if (name === "TypeError") {
        try {
          await navigator.share({ files: [file] });
          return { status: "shared" };
        } catch (retryErr) {
          const retryName = (retryErr as { name?: string })?.name;
          if (retryName === "AbortError") {
            return { status: "aborted" };
          }
          if (retryName === "NotAllowedError") {
            return { status: "retry_ready" };
          }
        }
      }
    }
  }

  triggerBlobDownload(pngBlob, filename);
  return { status: "downloaded" };
}
