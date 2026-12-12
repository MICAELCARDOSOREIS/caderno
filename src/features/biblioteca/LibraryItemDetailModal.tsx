"use client";

import { Reading } from "./Reading";
import React, { useEffect, useState } from "react";
import {
  ExternalLink,
  Pencil,
  Presentation,
  Printer,
} from "lucide-react";
import {
  Badge,
  Button,
  Modal,
  SlidesPreviewModal,
} from "@/shared/ui";
import {
  buildDocumentHtml,
  parseContentToSlides,
  printHtmlAsPdf,
} from "@/shared/lib/artifact-export";
import type { LibraryItem, SemanticRole } from "@/shared/types/domain";

const TYPE_ROLE_MAP: Record<LibraryItem["type"], SemanticRole> = {
  Documento: "work",
  Livro: "personal",
  Link: "habit",
};

interface LibraryItemDetailModalProps {
  item: LibraryItem | null;
  readerUrl?: string;
  onClose: () => void;
  onUpdate?: (itemId: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
}

export function LibraryItemDetailModal({
  item,
  readerUrl,
  onClose,
  onUpdate,
}: LibraryItemDetailModalProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [type, setType] = useState<LibraryItem["type"]>("Documento");
  const [url, setUrl] = useState("");
  const [content, setContent] = useState("");
  const [slidesOpen, setSlidesOpen] = useState(false);

  useEffect(() => {
    if (item?.id) {
      setEditing(false);
      setSlidesOpen(false);
      setTitle(item.title);
      setSubtitle(item.subtitle);
      setType(item.type);
      setUrl(item.url ?? "");
      setContent(item.content ?? "");
    }
  }, [item?.id, item?.title, item?.subtitle, item?.type, item?.url, item?.content]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !title.trim() || !onUpdate) return;
    onUpdate(item.id, {
      title: title.trim(),
      subtitle: subtitle.trim(),
      type,
      url: url.trim() || undefined,
      content: content.trim() || undefined,
    });
    setEditing(false);
    onClose();
  };

  const readableContent = item?.content || item?.subtitle || "";

  return (
    <Modal
      drawer
      open={item !== null}
      onClose={onClose}
      title={item?.title ?? ""}
      subtitle={item ? `Adicionado em ${item.addedLabel}` : undefined}
    >
      {item ? (
        editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                Título
              </span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                Descrição
              </span>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
              />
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
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                URL (opcional)
              </span>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                Conteúdo (Markdown opcional)
              </span>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Texto completo, tópicos ou roteiro de slides..."
                className="w-full resize-y rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditing(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Salvar alterações
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge role={TYPE_ROLE_MAP[item.type]}>{item.type}</Badge>
              {onUpdate ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditing(true)}
                  className="gap-1.5"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </Button>
              ) : null}
            </div>

            {item.subtitle && item.subtitle !== "Material salvo na biblioteca" && (
              <p className="text-sm text-[var(--text-dark-secondary)]">{item.subtitle}</p>
            )}
            {item.url && /^https?:\/\//i.test(item.url) ? (
              <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] p-3.5">
                <p className="text-xs text-[var(--text-dark-secondary)]">
                  Abrir link externo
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

            {readerUrl && (
              <a href={readerUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-black">
                Ler em nova aba <ExternalLink size={15} aria-hidden="true" />
              </a>
            )}
            {onUpdate && <Reading key={item.id} item={item} />}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {readableContent ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setSlidesOpen(true)}
                      className="gap-1.5"
                    >
                      <Presentation
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Ver Slides</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        printHtmlAsPdf(
                          buildDocumentHtml(
                            item.title,
                            readableContent,
                            "editorial",
                          ),
                        )
                      }
                      className="gap-1.5"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>PDF</span>
                    </Button>
                  </>
                ) : null}
              </div>
              <Button variant="primary" onClick={onClose}>
                Fechar
              </Button>
            </div>
          </div>
        )
      ) : null}

      {item ? (
        <>
          <SlidesPreviewModal
            open={slidesOpen}
            onClose={() => setSlidesOpen(false)}
            title={item.title}
            slides={parseContentToSlides(item.title, readableContent)}
          />
        </>
      ) : null}
    </Modal>
  );
}
