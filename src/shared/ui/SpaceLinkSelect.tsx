"use client";

import React from "react";

interface SpaceOption {
  id: string;
  name: string;
}

interface SpaceLinkSelectProps {
  id: string;
  spaces: SpaceOption[];
  value: string;
  onChange: (spaceId: string) => void;
}

/**
 * Seletor opcional para associar um item a um Espaço customizado.
 */
export function SpaceLinkSelect({
  id,
  spaces,
  value,
  onChange,
}: SpaceLinkSelectProps) {
  if (spaces.length === 0) return null;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]"
      >
        Espaço (opcional)
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2 text-sm text-[var(--text-dark-primary)] focus:border-white focus:outline-none"
      >
        <option value="">Nenhum espaço</option>
        {spaces.map((space) => (
          <option key={space.id} value={space.id}>
            {space.name}
          </option>
        ))}
      </select>
    </div>
  );
}
