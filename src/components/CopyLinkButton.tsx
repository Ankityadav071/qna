"use client";

import { useState } from "react";
import { buttonClasses } from "@/components/Button";

export function CopyLinkButton({
  label = "Share link",
  copiedLabel = "Link copied!",
  variant = "secondary",
}: {
  label?: string;
  copiedLabel?: string;
  variant?: "primary" | "secondary" | "ghost";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={buttonClasses({ variant, size: "md", fullWidth: true })}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}
