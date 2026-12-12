import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
}

export function Card({
  elevated = false,
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[var(--surface-dark-border)] ${
        elevated
          ? "bg-[var(--surface-dark-elevated)]"
          : "bg-[var(--surface-dark-card)]"
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
