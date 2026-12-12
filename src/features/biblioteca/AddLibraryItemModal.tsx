"use client";

import React, { useState } from "react";
import { Button, Modal, SpaceLinkSelect } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";

import { attach } from "./files";
import { duplicate } from "./library";
import styles from "./library.module.css";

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
  const { state } = useCaderno();
  const [type, setType] = useState<LibraryType>("Documento");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [url, setUrl] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState("");

  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  function resetAndClose() {
    if (busy) return;
    setFile(undefined);
    clear();
  }
  function clear() {
    setType("Documento");
    setTitle("");
    setSubtitle("");
    setUrl("");
    setSpaceId("");
    setError("");
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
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

    const data = new FormData(e.currentTarget as HTMLFormElement);
    const collection = String(data.get("collection") || "").trim();
    const tags = String(data.get("tags") || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (
      state.library.some((i) =>
        duplicate(i, { title: trimmedTitle, url: trimmedUrl }),
      ) &&
      !window.confirm(
        "Já existe um material com esse título ou URL. Salvar outra cópia?",
      )
    )
      return;
    let attachment = {};
    if (file) {
      setBusy(true);
      try {
        attachment = await attach(file, state.user.email);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Falha ao importar.");
        return;
      } finally {
        setBusy(false);
      }
    }
    onAdd({
      ...attachment,
      collection,
      tags,
      type,
      title: trimmedTitle,
      subtitle: trimmedSubtitle,
      ...(trimmedUrl ? { url: trimmedUrl } : {}),
      ...(spaceId ? { spaceId } : {}),
    });

    setFile(undefined);
    clear();
  }

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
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

        <div className={styles.fields}>
          <label>
            Anexar arquivo (opcional, até 15 MB)
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md,.markdown"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setFile(f);
                if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ""));
              }}
            />
            <span className="mt-1 block text-xs">PDF, DOCX, TXT ou Markdown</span>
          </label>
        </div>
        {busy && <p role="status">Processando arquivo…</p>}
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
          spaces={state.spaces}
          value={spaceId}
          onChange={setSpaceId}
        />

        </details>

        {error ? (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={resetAndClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={busy} variant="primary">
            Salvar material
          </Button>
        </div>
      </form>
    </Modal>
  );
}
