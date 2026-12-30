import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "article";
  padding?: "sm" | "md" | "lg";
  children: ReactNode;
}

const PADDING_CLASSES = {
  sm: "p-4",
  md: "p-6",
  lg: "px-6 py-7",
};

export function Card({
  as: Tag = "div",
  padding = "lg",
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <Tag
      className={`brand-card ${PADDING_CLASSES[padding]} ${className}`.trim()}
      {...props}
    >
      {children}
    </Tag>
  );
}
