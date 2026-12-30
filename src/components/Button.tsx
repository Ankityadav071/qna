import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "surface";
export type ButtonSize = "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-ink-primary text-white shadow-[var(--shadow-button)] hover:bg-[#2a1d42] hover:shadow-[var(--shadow-button-hover)]",
  secondary:
    "bg-surface-soft text-ink-primary border border-surface-border-strong hover:bg-[#eee8f9]",
  surface:
    "bg-white text-ink-primary shadow-[var(--shadow-note)] hover:bg-[#fcfaff]",
  ghost:
    "bg-transparent text-ink-secondary hover:bg-surface-soft hover:text-ink-primary",
  danger:
    "bg-danger-bg text-danger border border-danger/65 hover:bg-[#ffe1e8]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: "min-h-12 px-5 py-2.5 text-[0.9375rem]",
  lg: "min-h-14 px-7 py-3.5 text-[1.0625rem]",
};

export function buttonClasses({
  variant = "primary",
  size = "lg",
  fullWidth = false,
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}) {
  return [
    "press-tactile inline-flex items-center justify-center gap-2 rounded-full font-bold leading-snug tracking-[-0.01em] text-center cursor-pointer select-none disabled:opacity-55 disabled:pointer-events-none",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "lg",
  fullWidth = false,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...props}
    >
      {children}
    </button>
  );
}
