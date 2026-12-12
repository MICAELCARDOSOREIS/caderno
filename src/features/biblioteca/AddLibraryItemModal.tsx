"use client";

import React, { useState } from "react";
import { Button, Modal } from "@/shared/ui";
import type { LibraryItem } from "@/shared/types/domain";

type LibraryType = LibraryItem["type"];

const LIBRARY_TYPES: LibraryType[] = ["Documento", "Livro", "Link"];

interface AddLibraryItemModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (input: Omit<LibraryItem, "id" | "addedLabel">) => void;
}

export function AddLibraryItemModal({
  open,
  onClose,
  onAdd,
}: AddLibraryItemModalProps) {
  const [type, setType] = useState<LibraryType>("Documento");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  function resetAndClose() {
    setType("Documento");
    setTitle("");
    setSubtitle("");
    setUrl("");
    setError("");
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Informe um título para o material.");
      return;
    }

    const trimmedSubtitle = subtitle.trim() || "Material salvo na biblioteca";
    const trimmedUrl = url.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setError("Use um endereço que comece com https:// ou http://.");
      return;
    }

    onAdd({
      type,
      title: trimmedTitle,
      subtitle: trimmedSubtitle,
      ...(trimmedUrl ? { url: trimmedUrl } : {}),
    });

    resetAndClose();
  }

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Adicionar item"
      subtitle="Salve um documento, livro ou link de referência."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className="block text-xs font-medium text-[var(--text-dark-secondary)]">
            Tipo de material
          </span>
          <div
            className="mt-2 grid grid-cols-3 gap-2"
            role="group"
            aria-label="Tipo de material"
          >
            {LIBRARY_TYPES.map((itemType) => {
              const selected = type === itemType;
              return (
                <button
                  key={itemType}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setType(itemType)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    selected
                      ? "border-white bg-[#f5f5f5] text-[#111111]"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  {itemType}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="library-item-title"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Título
          </label>
          <input
            id="library-item-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError("");
            }}
            placeholder="Ex.: Guia de arquitetura"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="library-item-subtitle"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Descrição ou autor
          </label>
          <input
            id="library-item-subtitle"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ex.: Escopo, autor ou resumo curto"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="library-item-url"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Link (opcional)
          </label>
          <input
            id="library-item-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://exemplo.com/material"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>

        {error ? (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={resetAndClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Salvar material
          </Button>
        </div>
      </form>
    </Modal>
  );
}
