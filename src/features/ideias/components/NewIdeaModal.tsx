"use client";

import React, { useState } from "react";
import { Button, Modal, SpaceLinkSelect } from "@/shared/ui";
import type { TaskCategory } from "@/shared/types/domain";
import { useCaderno } from "@/shared/lib/caderno-store";

interface NewIdeaModalProps {
  open: boolean;
  onClose: () => void;
}

export function NewIdeaModal({ open, onClose }: NewIdeaModalProps) {
  const { state, addIdea } = useCaderno();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<TaskCategory>("work");
  const [draft, setDraft] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const resetAndClose = () => {
    setTitle("");
    setContent("");
    setCategory("work");
    setDraft(false);
    setPinned(false);
    setSpaceId("");
    setError(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Informe um título para a ideia.");
      return;
    }

    addIdea({
      title: trimmedTitle,
      content: content.trim(),
      category,
      draft,
      pinned,
      ...(spaceId ? { spaceId } : {}),
    });
    resetAndClose();
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Nova ideia"
      subtitle="Anote agora e organize quando estiver pronto."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="new-idea-title"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Título
          </label>
          <input
            id="new-idea-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Ex.: Checklist da reunião de sexta"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
          {error ? (
            <p role="alert" className="mt-1.5 text-xs text-[var(--role-urgent)]">
              {error}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="new-idea-content"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Conteúdo
          </label>
          <textarea
            id="new-idea-content"
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Descreva os pontos principais ou rascunhe livremente..."
            className="mt-1.5 w-full resize-none rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[var(--text-dark-secondary)]">
            Categoria
          </span>
          <div className="mt-1.5 flex gap-2">
            <button
              type="button"
              onClick={() => setCategory("work")}
              aria-pressed={category === "work"}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                category === "work"
                  ? "bg-[var(--role-work-bg)] text-[var(--role-work)] border border-[var(--role-work)]/40"
                  : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] border border-[var(--surface-dark-border)] hover:text-white"
              }`}
            >
              Trabalho
            </button>
            <button
              type="button"
              onClick={() => setCategory("personal")}
              aria-pressed={category === "personal"}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                category === "personal"
                  ? "bg-[var(--role-personal-bg)] text-[var(--role-personal)] border border-[var(--role-personal)]/40"
                  : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] border border-[var(--surface-dark-border)] hover:text-white"
              }`}
            >
              Pessoal
            </button>
          </div>
        </div>

        <SpaceLinkSelect
          id="new-idea-space"
          spaces={state.spaces}
          value={spaceId}
          onChange={setSpaceId}
        />

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-dark-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] accent-white"
            />
            Fixar ideia
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-dark-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={draft}
              onChange={(e) => setDraft(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] accent-white"
            />
            Salvar como rascunho
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={resetAndClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Salvar ideia
          </Button>
        </div>
      </form>
    </Modal>
  );
}
