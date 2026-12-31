"use client";

import { useState } from "react";
import { buttonClasses } from "@/components/Button";

export function CopyLinkButton({
  label = "Share link",
  copiedLabel = "Link copied!",
  shareTitle,
  variant = "secondary",
}: {
  label?: string;
  copiedLabel?: string;
  shareTitle?: string;
  variant?: "primary" | "secondary" | "ghost";
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function handleShareOrCopy() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          url,
          title: shareTitle || document.title,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 1800);
    } catch {
      setStatus("error");
      window.setTimeout(() => setStatus("idle"), 2400);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShareOrCopy}
      className={buttonClasses({ variant, size: "md", fullWidth: true })}
    >
      {status === "copied"
        ? copiedLabel
        : status === "error"
        ? "Could not copy link"
        : label}
    </button>
  );
}
