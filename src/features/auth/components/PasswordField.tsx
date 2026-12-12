"use client";

import React, { useState } from "react";

interface PasswordFieldProps {
  id: string;
  label?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  hint?: string;
  error?: string;
}

/**
 * Campo de senha com alternância acessível entre Mostrar e Ocultar.
 */
export function PasswordField({
  id,
  label = "Senha",
  placeholder,
  value,
  onChange,
  autoComplete,
  hint,
  error,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--text-light-primary)] mb-2"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`w-full border bg-[var(--surface-light-bg)] px-4 py-3 pr-20 text-sm text-[var(--text-light-primary)] placeholder:text-[var(--text-light-secondary)] rounded-[2px] transition-colors focus:outline-none focus:border-[#111111] ${
            error
              ? "border-[var(--role-urgent)]"
              : "border-[var(--surface-light-border)]"
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-pressed={visible}
          className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-1 text-xs font-medium text-[var(--text-light-primary)] hover:opacity-70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {hint && (
        <p
          id={hintId}
          className="mt-2 text-xs text-[var(--text-light-secondary)]"
        >
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs text-[var(--role-urgent)]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
