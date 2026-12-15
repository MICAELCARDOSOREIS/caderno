"use client";

import type { ReaderOutlineItem } from "../model/libraryTypes";

export function ReaderOutlinePanel({
  outline,
  onJumpToOffset,
}: {
  outline: ReaderOutlineItem[];
  onJumpToOffset: (offset: number) => void;
}) {
  return (
    <aside
      aria-label="Sumário do documento"
      className="w-full shrink-0 border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 lg:w-64 lg:overflow-y-auto lg:border-b-0 lg:border-r"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
        Sumário
      </p>
      {outline.length === 0 ? (
        <p className="mt-3 text-xs text-[var(--text-dark-muted)]">
          Use <code>#</code> ou <code>##</code> para criar seções navegáveis aqui.
        </p>
      ) : (
        <nav aria-label="Seções do documento" className="mt-3 space-y-1">
          {outline.map((entry, idx) => (
            <button
              key={`${entry.offset}-${idx}`}
              type="button"
              onClick={() => onJumpToOffset(entry.offset)}
              style={{ paddingLeft: `${(entry.level - 1) * 12 + 10}px` }}
              className="block w-full cursor-pointer truncate rounded-lg py-1.5 pr-2 text-left text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white"
            >
              {entry.text}
            </button>
          ))}
        </nav>
      )}
    </aside>
  );
}
