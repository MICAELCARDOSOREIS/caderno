"use client";

import React from "react";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal, SpaceLinkSelect } from "@/shared/ui";
import styles from "../library.module.css";
import { LIBRARY_TYPES } from "../model/boardConstants";
import { useAddLibraryItemViewModel } from "../viewmodel/useAddLibraryItemViewModel";

interface AddLibraryItemModalProps {
  open: boolean;
  initialFile?:File;
  onClose: () => void;
  onAdd: (input: Omit<LibraryItem, "id" | "addedLabel">) => void;
}

export function AddLibraryItemModal({
  open, initialFile,
  onClose,
  onAdd,
}: AddLibraryItemModalProps) {
  const [vm, actions] = useAddLibraryItemViewModel(onAdd, onClose,undefined,initialFile);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = new FormData(e.currentTarget as HTMLFormElement);
    await actions.submit({
      collection: String(data.get("collection") || ""),
      tagsRaw: String(data.get("tags") || ""),
    });
  }

  return (
    <Modal
      open={open}
      onClose={actions.resetAndClose}
      title="Adicionar item"
      subtitle="Só o título é obrigatório. Se anexar um arquivo, usamos o nome dele como título."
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
              const selected = vm.type === itemType;
              return (
                <button
                  key={itemType}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => actions.setType(itemType)}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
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
            value={vm.title}
            onChange={(e) => actions.setTitle(e.target.value)}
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
            value={vm.subtitle}
            onChange={(e) => actions.setSubtitle(e.target.value)}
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
            value={vm.url}
            onChange={(e) => actions.setUrl(e.target.value)}
            placeholder="https://exemplo.com/material"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>

        <div className={styles.fields}>
          <label>
            Anexar arquivo (opcional, até 15 MB)
            <input
              aria-label="Escolher arquivo"
              type="file"
              accept=".pdf,.docx,.txt,.md,.markdown"
              onChange={(e) => actions.handleFileChange(e.target.files?.[0])}
            />
            {vm.fileName && <small>{vm.fileName}</small>}
            <span className="mt-1 block text-xs">PDF, DOCX, TXT ou Markdown</span>
          </label>
        </div>
        {vm.busy && <p role="status">Processando arquivo…</p>}
        <details className={styles.disclosure}>
          <summary>Organizar em coleção, etiquetas ou espaço</summary>
          <div className={styles.fields}>
            <label>
              Coleção
              <input
                name="collection"
                list="existing-collections"
                placeholder="Nova ou existente"
              />
            </label>
            <label>
              Etiquetas
              <input name="tags" placeholder="Estudo, Trabalho" />
            </label>
          </div>
          <SpaceLinkSelect
            id="library-item-space"
            spaces={vm.spaces}
            value={vm.spaceId}
            onChange={actions.setSpaceId}
          />
        </details>

        {vm.error ? (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {vm.error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={actions.resetAndClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={vm.busy} variant="primary">
            Salvar material
          </Button>
        </div>
      </form>
    </Modal>
  );
}
