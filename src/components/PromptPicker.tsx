"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/Button";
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
}

export function PromptPicker({
  selectedIcon,
  onSelectIcon,
  imageUrl = null,
  onChangeImageUrl,
  userId,
  disabled = false,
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
        setUploadError("Could not upload image. Please try a PNG, JPEG, or WebP.");
        return;
      }

      const { data: pub } = supabase.storage
        .from("prompt-icons")
        .getPublicUrl(path);
      onChangeImageUrl(pub.publicUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const canUpload = Boolean(userId && onChangeImageUrl);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.875rem] font-bold text-ink-primary">
          Icon or custom image
        </span>
        {imageUrl && onChangeImageUrl ? (
          <button
            type="button"
            onClick={() => onChangeImageUrl(null)}
            disabled={disabled || uploading}
            className="min-h-11 px-2 text-[0.8125rem] font-bold text-danger underline underline-offset-4 cursor-pointer"
          >
            Remove image
          </button>
        ) : null}
      </div>

      {canUpload ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-surface-border-strong bg-surface-soft p-3">
          <PromptBadge
            icon={selectedIcon}
            imageUrl={imageUrl}
            size="md"
            alt="Current question icon"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[0.875rem] font-bold text-ink-primary">
              {imageUrl ? "Custom image active" : "Upload a custom image"}
            </p>
            <p className="text-[0.75rem] text-ink-muted">
              PNG, JPG, or WebP · resized to 160×160
            </p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="sr-only"
            id="prompt-image-input"
          />
          <Button
            type="button"
            variant={imageUrl ? "secondary" : "primary"}
            size="md"
            onClick={() => fileRef.current?.click()}
            disabled={disabled || uploading}
          >
            {uploading ? "Uploading..." : imageUrl ? "Change image" : "Choose image"}
          </Button>
        </div>
      ) : null}

      {uploadError ? (
        <p role="alert" className="text-[0.8125rem] font-semibold text-danger">
          {uploadError}
        </p>
      ) : null}

      <p className="text-[0.75rem] font-bold text-ink-muted">
        Or pick a quick icon
      </p>

      <div
        className="grid grid-cols-4 gap-2"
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
              className={`press-tactile flex flex-col items-center justify-center gap-1 rounded-2xl border p-2 cursor-pointer ${
                isSelected
                  ? "border-ink-primary bg-surface-soft ring-2 ring-ink-primary/20"
                  : "border-surface-border bg-white hover:bg-surface-soft/70"
              }`}
            >
              <PromptBadge icon={icon.id} size="sm" />
              <span className="text-[0.6875rem] font-bold text-ink-secondary">
                {icon.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
