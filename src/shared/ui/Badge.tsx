"use client";

import React from "react";
import type { SemanticRole } from "@/shared/types/domain";

const ROLE_STYLES: Record<SemanticRole, string> = {
  focus:
    "bg-[var(--role-focus-bg)] text-[var(--role-focus)] border border-[var(--role-focus)]/25",
  work: "bg-[var(--role-work-bg)] text-[var(--role-work)] border border-[var(--role-work)]/25",
  personal:
    "bg-[var(--role-personal-bg)] text-[var(--role-personal)] border border-[var(--role-personal)]/25",
  habit:
    "bg-[var(--role-habit-bg)] text-[var(--role-habit)] border border-[var(--role-habit)]/25",
  done: "bg-[var(--surface-dark-elevated)] text-[var(--role-done)] border border-[var(--surface-dark-border)]",
  urgent:
    "bg-[var(--role-urgent-bg)] text-[var(--role-urgent)] border border-[var(--role-urgent)]/25",
};

interface BadgeProps {
  role?: SemanticRole;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ role, children, className = "" }: BadgeProps) {
  const style = role
    ? ROLE_STYLES[role]
    : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] border border-[var(--surface-dark-border)]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${style} ${className}`}
    >
      {children}
    </span>
  );
}
