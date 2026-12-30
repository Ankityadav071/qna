import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const BASE_FIELD_CLASSES =
  "w-full rounded-2xl border border-surface-border-strong bg-surface-soft px-4 py-3 text-[1rem] leading-[1.5] text-ink-primary placeholder:text-ink-muted transition-colors duration-150 focus:bg-white focus:border-ink-primary";

interface FieldTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string;
  label: string;
  maxLength?: number;
  currentLength?: number;
  error?: string;
}

/**
 * Uses 16px (1rem) text so iOS Safari / Instagram in-app WebView does not auto-zoom on focus.
 */
export function FieldTextarea({
  id,
  label,
  maxLength,
  currentLength,
  error,
  className = "",
  ...props
}: FieldTextareaProps) {
  const showCounter = typeof maxLength === "number" && typeof currentLength === "number";
  const nearLimit = showCounter && currentLength >= maxLength - 30;
  const descId = error ? `${id}-error` : showCounter ? `${id}-count` : undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-[0.875rem] font-bold text-ink-primary">
        {label}
      </label>
      <textarea
        id={id}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={descId}
        className={`${BASE_FIELD_CLASSES} mt-1.5 resize-none ${
          error ? "border-danger bg-danger-bg/50" : ""
        } ${className}`.trim()}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-danger">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
      {showCounter ? (
        <p
          id={`${id}-count`}
          aria-live="polite"
          className={`mt-1 text-right text-[0.75rem] font-semibold ${
            nearLimit ? "text-danger" : "text-ink-muted"
          }`}
        >
          {currentLength} / {maxLength} characters
        </p>
      ) : null}
    </div>
  );
}

interface FieldInputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
}

export function FieldInput({
  id,
  label,
  error,
  className = "",
  ...props
}: FieldInputProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-[0.875rem] font-bold text-ink-primary">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${BASE_FIELD_CLASSES} mt-1.5 min-h-12 ${
          error ? "border-danger bg-danger-bg/50" : ""
        } ${className}`.trim()}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-danger">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
