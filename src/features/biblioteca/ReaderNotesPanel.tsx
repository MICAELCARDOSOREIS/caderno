"use client";

import React, { useState } from "react";
import { Plus, StickyNote, Trash2, X } from "lucide-react";
import { getShortDateLabel } from "@/shared/lib/date";
import type { StickyNoteItem } from "@/shared/types/domain";

const NOTE_COLORS: {
  id: StickyNoteItem["color"];
  label: string;
  dot: string;
  card: string;
}[] = [
  {
    id: "focus",
    label: "Âmbar",
    dot: "bg-[var(--role-focus)]",
    card: "border-[var(--role-focus)]/40 bg-[var(--role-focus-bg)]",
  },
  {
    id: "habit",
    label: "Celeste",
    dot: "bg-[var(--role-habit)]",
    card: "border-[var(--role-habit)]/40 bg-[var(--role-habit-bg)]",
  },
  {
    id: "personal",
    label: "Violeta",
    dot: "bg-[var(--role-personal)]",
    card: "border-[var(--role-personal)]/40 bg-[var(--role-personal-bg)]",
  },
  {
    id: "work",
    label: "Azul",
    dot: "bg-[var(--role-work)]",
    card: "border-[var(--role-work)]/40 bg-[var(--role-work-bg)]",
  },
];

interface ReaderNotesPanelProps {
  stickyNotes: StickyNoteItem[];
  generalNotes: string;
  selectedText: string;
  onChangeStickyNotes: (next: StickyNoteItem[]) => void;
  onChangeGeneralNotes: (next: string) => void;
  onClose: () => void;
}

export function ReaderNotesPanel({
  stickyNotes,
  generalNotes,
  selectedText,
  onChangeStickyNotes,
  onChangeGeneralNotes,
  onClose,
}: ReaderNotesPanelProps) {
  const [draft, setDraft] = useState("");
  const [color, setColor] = useState<StickyNoteItem["color"]>("focus");
  const [attachQuote, setAttachQuote] = useState(true);

  const cleanQuote = selectedText.trim().slice(0, 180);

  const handleAddSticky = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const item: StickyNoteItem = {
      id: `sticky-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      color,
      createdAt: getShortDateLabel(),
      ...(attachQuote && cleanQuote ? { quote: cleanQuote } : {}),
    };
    onChangeStickyNotes([item, ...stickyNotes]);
    setDraft("");
  };

  const handleRemoveSticky = (id: string) => {
    onChangeStickyNotes(stickyNotes.filter((n) => n.id !== id));
  };

  return (
    <aside
      aria-label="Post-its e notas do documento"
      className="flex min-h-0 max-h-[45dvh] w-full flex-col border-t border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] md:h-full md:max-h-none md:w-[22rem] md:shrink-0 md:border-l md:border-t-0"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <StickyNote size={16} aria-hidden />
          <h2 className="text-sm font-semibold">Post-its & Notas</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar Post-its"
          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <form onSubmit={handleAddSticky} className="space-y-2.5">
          <label
            htmlFor="sticky-note-draft"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Novo post-it
          </label>
          <textarea
            id="sticky-note-draft"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Anote um lembrete, dúvida ou resumo rápido…"
            className="w-full resize-none rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-2.5 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />

          {cleanQuote && (
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-2 text-[11px] text-[var(--text-dark-secondary)]">
              <input
                type="checkbox"
                checked={attachQuote}
                onChange={(e) => setAttachQuote(e.target.checked)}
                className="mt-0.5 size-3.5 accent-white"
              />
              <span className="line-clamp-2">
                Anexar trecho: “{cleanQuote}”
              </span>
            </label>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Cor do post-it">
              {NOTE_COLORS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={color === opt.id}
                  aria-label={`Cor ${opt.label}`}
                  title={opt.label}
                  onClick={() => setColor(opt.id)}
                  className={`h-5 w-5 rounded-full transition-transform cursor-pointer ${opt.dot} ${
                    color === opt.id ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--surface-dark-card)] scale-110" : "opacity-65 hover:opacity-100"
                  }`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={!draft.trim()}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-40 cursor-pointer"
            >
              <Plus size={13} aria-hidden />
              <span>Fixar post-it</span>
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          {stickyNotes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--surface-dark-border)] p-3 text-center text-xs text-[var(--text-dark-muted)]">
              Nenhum post-it fixado ainda.
            </p>
          ) : (
            stickyNotes.map((note) => {
              const style =
                NOTE_COLORS.find((c) => c.id === note.color) ?? NOTE_COLORS[0];
              return (
                <div
                  key={note.id}
                  className={`rounded-xl border p-3 text-xs ${style.card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-dark-secondary)]">
                      {note.createdAt}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSticky(note.id)}
                      aria-label="Remover post-it"
                      className="rounded p-0.5 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                    >
                      <Trash2 size={12} aria-hidden />
                    </button>
                  </div>
                  {note.quote && (
                    <p className="mt-1.5 border-l-2 border-white/30 pl-2 text-[11px] italic text-[var(--text-dark-secondary)]">
                      “{note.quote}”
                    </p>
                  )}
                  <p className="mt-1.5 whitespace-pre-wrap text-[var(--text-dark-primary)]">
                    {note.text}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-[var(--surface-dark-border)] pt-3">
          <label
            htmlFor="reader-general-notes"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Notas gerais do material
          </label>
          <textarea
            id="reader-general-notes"
            rows={4}
            value={generalNotes}
            onChange={(e) => onChangeGeneralNotes(e.target.value)}
            placeholder="Anotações livres sobre este material…"
            className="mt-1.5 w-full resize-y rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-2.5 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>
      </div>
    </aside>
  );
}
