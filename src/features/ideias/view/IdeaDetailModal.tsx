"use client";

import React, { useState } from "react";
import { Pin, PinOff } from "lucide-react";
import { Badge, Button, Modal } from "@/shared/ui";
import type { IdeaItem, TaskCategory } from "@/shared/types/domain";
import { useIdeiasViewModel } from "../viewmodel/useIdeiasViewModel";

interface IdeaDetailModalProps {
  idea: IdeaItem | null;
  onClose: () => void;
}

export function IdeaDetailModal({ idea, onClose }: IdeaDetailModalProps) {
  if (!idea) return null;

  return (
    <Modal
      open={Boolean(idea)}
      onClose={onClose}
      title="Editar ideia"
      subtitle={`Criada em ${idea.dateLabel}`}
    >
      <IdeaDetailForm key={idea.id} idea={idea} onClose={onClose} />
    </Modal>
  );
}

function IdeaDetailForm({
  idea,
  onClose,
}: {
  idea: IdeaItem;
  onClose: () => void;
}) {
  const [{ formError }, { updateIdea, togglePinIdea, clearFormError }] =
    useIdeiasViewModel();
  const [title, setTitle] = useState(idea.title);
  const [content, setContent] = useState(idea.content);
  const [category, setCategory] = useState<TaskCategory>(idea.category);
  const [draft, setDraft] = useState(idea.draft);

  const handleClose = () => {
    clearFormError();
    onClose();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateIdea(idea.id, {
      title,
      content,
      category,
      draft,
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Badge role={category === "work" ? "work" : "personal"}>
          {category === "work" ? "Trabalho" : "Pessoal"}
        </Badge>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => togglePinIdea(idea.id)}
        >
          {idea.pinned ? (
            <>
              <PinOff className="h-3.5 w-3.5" />
              Desafixar
            </>
          ) : (
            <>
              <Pin className="h-3.5 w-3.5" />
              Fixar
            </>
          )}
        </Button>
      </div>

      <div>
        <label
          htmlFor="edit-idea-title"
          className="block text-xs font-medium text-[var(--text-dark-secondary)]"
        >
          Título
        </label>
        <input
          id="edit-idea-title"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (formError) clearFormError();
          }}
          required
          className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] focus:border-white/40 focus:outline-none"
        />
        {formError ? (
          <p role="alert" className="mt-1.5 text-xs text-[var(--role-urgent)]">
            {formError}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="edit-idea-content"
          className="block text-xs font-medium text-[var(--text-dark-secondary)]"
        >
          Conteúdo
        </label>
        <textarea
          id="edit-idea-content"
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="mt-1.5 w-full resize-none rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] focus:border-white/40 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCategory("work")}
            aria-pressed={category === "work"}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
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
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              category === "personal"
                ? "bg-[var(--role-personal-bg)] text-[var(--role-personal)] border border-[var(--role-personal)]/40"
                : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] border border-[var(--surface-dark-border)] hover:text-white"
            }`}
          >
            Pessoal
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-dark-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={draft}
            onChange={(e) => setDraft(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] accent-white"
          />
          Rascunho
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={handleClose}>
          Fechar
        </Button>
        <Button type="submit" variant="primary">
          Salvar alterações
        </Button>
      </div>
    </form>
  );
}
