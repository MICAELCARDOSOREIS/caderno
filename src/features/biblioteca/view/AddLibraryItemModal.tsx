"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, ChevronDown, FileText, Link2, UploadCloud, X } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal, SpaceLinkSelect } from "@/shared/ui";
import styles from "../library.module.css";
import s from "./import.module.css";
import { LIBRARY_TYPES } from "../model/boardConstants";
import { useAddLibraryItemViewModel } from "../viewmodel/useAddLibraryItemViewModel";

interface AddLibraryItemModalProps {
  open: boolean;
  initialFile?: File;
  onClose: () => void;
  onAdd: (input: Omit<LibraryItem, "id" | "addedLabel">) => void;
}

const modes = {
  Documento: { icon: FileText, label: "Arquivo", action: "Importar arquivo" },
  Livro: { icon: BookOpen, label: "Livro", action: "Salvar livro" },
  Link: { icon: Link2, label: "Link", action: "Salvar link" },
};

export function AddLibraryItemModal({ open, initialFile, onClose, onAdd }: AddLibraryItemModalProps) {
  const [vm, actions] = useAddLibraryItemViewModel(onAdd, onClose, undefined, initialFile);
  const [dragging, setDragging] = useState(false);
  const book = vm.type === "Livro";
  const link = vm.type === "Link";
  const document = vm.type === "Documento";
  const ready = link ? vm.url.trim() : vm.title.trim();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void actions.submit({
      collection: String(data.get("collection") || ""),
      tagsRaw: String(data.get("tags") || ""),
    });
  }

  const attachment = (
    <div className={s.attachment}>
      <label
        className={s.drop}
        data-dragging={dragging}
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          actions.handleFileChange(event.dataTransfer.files[0]);
        }}
      >
        <input
          aria-label="Escolher arquivo"
          className="sr-only"
          type="file"
          accept=".pdf,.docx,.txt,.md,.markdown"
          onChange={event => {
            actions.handleFileChange(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {vm.fileName ? <FileText size={22} /> : <UploadCloud size={26} />}
        <strong>{vm.fileName || "Escolher arquivo"}</strong>
        <span>{vm.fileName ? "Trocar arquivo" : "PDF, DOCX, TXT ou Markdown · até 15 MB"}</span>
      </label>
      {vm.fileName && (
        <button type="button" aria-label="Remover arquivo" onClick={() => actions.handleFileChange()}>
          <X size={17} />
        </button>
      )}
    </div>
  );

  const title = (
    <label className={s.field}>
      {link ? "Título (opcional)" : "Título"}
      <input value={vm.title} onChange={e => actions.setTitle(e.target.value)}
        placeholder={book ? "Nome do livro" : link ? "Usar o nome do site" : "Nome do documento"} />
    </label>
  );
  const address = (
    <label className={s.field}>
      {link ? "Endereço do link" : "Link (opcional)"}
      <input type="url" inputMode="url" value={vm.url} onChange={e => actions.setUrl(e.target.value)}
        placeholder="https://exemplo.com" />
    </label>
  );
  const description = (
    <label className={s.field}>
      {book ? "Autor (opcional)" : "Descrição (opcional)"}
      <input value={vm.subtitle} onChange={e => actions.setSubtitle(e.target.value)} />
    </label>
  );

  return (
    <Modal open={open} onClose={actions.resetAndClose} title="Importar material">
      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={vm.busy} className="min-w-0 space-y-4">
          <div className={s.modes} role="group" aria-label="Tipo de material">
            {LIBRARY_TYPES.map(type => {
              const { icon: Icon, label } = modes[type];
              return (
                <button key={type} type="button" aria-pressed={vm.type === type}
                  onClick={() => actions.setType(type)}>
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              );
            })}
          </div>
          {document && attachment}
          {link && address}
          {(!document || vm.fileName) && title}
          {book && description}
          <details className={s.options}>
            <summary>Mais opções <ChevronDown size={16} /></summary>
            {document && !vm.fileName && title}
            {!book && description}
            {!link && address}
            {book && attachment}
            <div className={styles.fields}>
              <label>Pasta<input name="collection" list="existing-collections" placeholder="Nova ou existente" /></label>
              <label>Etiquetas<input name="tags" placeholder="Estudo, Trabalho" /></label>
            </div>
            <SpaceLinkSelect id="library-item-space" spaces={vm.spaces} value={vm.spaceId} onChange={actions.setSpaceId} />
          </details>
          {vm.error && <p role="alert" className="text-sm text-[var(--role-urgent)]">{vm.error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={actions.resetAndClose}>Cancelar</Button>
            <Button type="submit" disabled={!ready || vm.busy} variant="primary">
              {vm.busy ? "Importando…" : document && !vm.fileName && ready ? "Salvar documento" : modes[vm.type].action}
            </Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
