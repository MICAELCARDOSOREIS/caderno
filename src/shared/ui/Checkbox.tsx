"use client";

import React from "react";
import { Check } from "lucide-react";

interface CheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  accent?: "default" | "habit";
}

export function Checkbox({
  checked,
  onChange,
  label,
  accent = "default",
}: CheckboxProps) {
  const checkedStyle =
    accent === "habit"
      ? "bg-[var(--role-habit)] border-[var(--role-habit)] text-[#111111]"
      : "bg-[var(--role-done)] border-[var(--role-done)] text-[#111111]";

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
        checked
          ? checkedStyle
          : "border-[var(--surface-dark-border)] bg-transparent hover:border-[var(--text-dark-secondary)]"
      }`}
    >
      {checked ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : null}
    </button>
  );
}
