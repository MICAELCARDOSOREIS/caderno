"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Pencil } from "lucide-react";
import { Badge, Button, Modal } from "@/shared/ui";
import type { LibraryItem, SemanticRole } from "@/shared/types/domain";

const TYPE_ROLE_MAP: Record<LibraryItem["type"], SemanticRole> = {
  Documento: "work",
  Livro: "personal",
  Link: "habit",
};

interface LibraryItemDetailModalProps {
  item: LibraryItem | null;
  onClose: () => void;
  onUpdate?: (itemId: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
}

export function LibraryItemDetailModal({
  item,
  onClose,
  onUpdate,
}: LibraryItemDetailModalProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [type, setType] = useState<LibraryItem["type"]>("Documento");
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (item) {
      setEditing(false);
      setTitle(item.title);
      setSubtitle(item.subtitle);
      setType(item.type);
      setUrl(item.url ?? "");
    }
  }, [item]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !title.trim() || !onUpdate) return;
    onUpdate(item.id, {
      title: title.trim(),
      subtitle: subtitle.trim(),
      type,
      url: url.trim() || undefined,
    });
    setEditing(false);
    onClose();
  };

  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      title={item?.title ?? ""}
      subtitle={item ? `Adicionado em ${item.addedLabel}` : undefined}
    >
      {item ? (
        editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Título</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Descrição</span>
              <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                Tipo
              </span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as LibraryItem["type"])}
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
              >
                <option value="Documento">Documento</option>
                <option value="Livro">Livro</option>
                <option value="Link">Link</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">URL (opcional)</span>
              <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Salvar alterações
              </Button>
            </div>
          </form>
        ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Badge role={TYPE_ROLE_MAP[item.type]}>{item.type}</Badge>
            {onUpdate ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(true)} className="gap-1.5">
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Editar</span>
              </Button>
            ) : null}
          </div>

          <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
            <p className="text-xs uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Detalhes do material
            </p>
            <p className="mt-1.5 text-sm text-[var(--text-dark-primary)]">
              {item.subtitle}
            </p>
          </div>

          {item.url && /^https?:\/\//i.test(item.url) ? (
            <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] p-3.5">
              <p className="text-xs text-[var(--text-dark-secondary)]">
                Referência externa
              </p>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--role-habit)] hover:underline break-all"
              >
                <span>{item.url}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          ) : null}

          <div className="flex justify-end pt-1">
            <Button variant="primary" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
        )
      ) : null}
    </Modal>
  );
}
