"use client";

import React from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "focus" | "habit";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#f5f5f5] text-[#111111] hover:bg-white font-medium",
  secondary:
    "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)] border border-[var(--surface-dark-border)] hover:bg-[#2a2a2a]",
  ghost:
    "bg-transparent text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)]",
  focus:
    "bg-[var(--role-focus)] text-[#111111] hover:brightness-105 font-medium",
  habit:
    "bg-[var(--role-habit)] text-[#111111] hover:brightness-105 font-medium",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const sizeClass =
    size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${sizeClass} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}
