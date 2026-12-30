"use client";

import { useRef, useState } from "react";
import { PromptBadge } from "@/components/PromptBadge";
import {
  PROMPT_ICONS,
  resizePromptImage,
  type PromptIconId,
} from "@/lib/prompt-icons";
import { createClient } from "@/lib/supabase/client";

interface PromptPickerProps {
  selectedIcon: PromptIconId;
  onSelectIcon: (icon: PromptIconId) => void;
  imageUrl?: string | null;
  onChangeImageUrl?: (url: string | null) => void;
  userId?: string;
  disabled?: boolean;
  compact?: boolean;
}

export function PromptPicker({
  selectedIcon,
  onSelectIcon,
  imageUrl = null,
  onChangeImageUrl,
  userId,
  disabled = false,
  compact = false,
}: PromptPickerProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId || !onChangeImageUrl) return;
    setUploadError("");
    setUploading(true);
    try {
      const { blob, ext, contentType } = await resizePromptImage(file);
      const path = `${userId}/icon-${Date.now()}.${ext}`;
      const supabase = createClient();
      const { error } = await supabase.storage
        .from("prompt-icons")
        .upload(path, blob, { contentType, upsert: true });

      if (error) {
        setUploadError("Could not upload image. Try a PNG, JPEG, or WebP.");
        return;
      }

      const { data: pub } = supabase.storage
        .from("prompt-icons")
        .getPublicUrl(path);
      onChangeImageUrl(pub.publicUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not process image."
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const canUpload = Boolean(userId && onChangeImageUrl);

  return (
    <div className={compact ? "space-y-2.5" : "space-y-3"}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.875rem] font-bold text-ink-primary">
          Badge icon
        </span>
        <div className="flex items-center gap-1.5">
          {imageUrl && onChangeImageUrl ? (
            <button
              type="button"
              onClick={() => onChangeImageUrl(null)}
              disabled={disabled || uploading}
              className="min-h-10 rounded-full px-2.5 text-[0.75rem] font-bold text-danger hover:bg-danger-bg cursor-pointer"
            >
              Remove
            </button>
          ) : null}
          {canUpload ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="sr-only"
                id={compact ? "setup-prompt-image-input" : "prompt-image-input"}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={disabled || uploading}
                className="press-tactile inline-flex min-h-10 items-center gap-1.5 rounded-full border border-surface-border-strong bg-surface-soft px-3 text-[0.75rem] font-extrabold text-violet-deep hover:bg-[#eee8f9] cursor-pointer"
              >
                <span aria-hidden="true">+</span>
                <span>
                  {uploading ? "Uploading…" : imageUrl ? "Change photo" : "Photo"}
                </span>
              </button>
            </>
          ) : null}
        </div>
      </div>

      {uploadError ? (
        <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
          {uploadError}
        </p>
      ) : null}

      <div
        className={
          compact
            ? "no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 snap-x"
            : "grid grid-cols-4 gap-2"
        }
        role="radiogroup"
        aria-label="Choose a question icon"
      >
        {PROMPT_ICONS.map((icon) => {
          const isSelected = !imageUrl && selectedIcon === icon.id;
          return (
            <button
              key={icon.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={icon.label}
              disabled={disabled || uploading}
              onClick={() => {
                onSelectIcon(icon.id);
                if (imageUrl && onChangeImageUrl) onChangeImageUrl(null);
              }}
              className={`press-tactile flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border cursor-pointer ${
                compact ? "h-14 w-14 p-1.5" : "p-2"
              } ${
                isSelected
                  ? "border-ink-primary bg-surface-soft ring-2 ring-ink-primary/20"
                  : "border-surface-border bg-white hover:bg-surface-soft/70"
              }`}
            >
              <PromptBadge icon={icon.id} size="sm" />
              {!compact ? (
                <span className="text-[0.6875rem] font-bold text-ink-secondary">
                  {icon.label}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
