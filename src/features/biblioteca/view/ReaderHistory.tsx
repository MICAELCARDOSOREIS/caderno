"use client";

import { useState } from "react";
import { Bookmark, History } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import { useReaderHistoryViewModel } from "../viewmodel/useLibraryWidgetsViewModel";

type Version = NonNullable<LibraryItem["versions"]>[number];

export function ReaderHistory({
  item,
  title,
  draft,
  restore,
}: {
  item: LibraryItem;
  title: string;
  draft: string;
  restore: (version: Version) => void;
}) {
  const { state, updateLibraryItem } = useReaderHistoryViewModel(item);
  const [open, setOpen] = useState(false);
  const [warning, setWarning] = useState("");
  const versions = item.versions ?? [];
  const current = { title: title.trim() || item.title, content: draft };
  const matches = (v: Version) => v.title === current.title && v.content === draft;

  function save(target?: Version) {
    const next = [
      { ...current, savedAt: Date.now() },
      ...versions.filter((v) => !matches(v)),
    ].slice(0, 5);
    const patch = {
      title: (target ?? current).title,
      content: (target ?? current).content,
      truncated: false,
      versions: next,
    };
    const library = state.library.map((i) => (i.id === item.id ? { ...i, ...patch } : i));
    if (new Blob([JSON.stringify({ ...state, library })]).size > 4999000) {
      setWarning(
        "Não há espaço para guardar outra versão. Exporte uma cópia antes de continuar.",
      );
      return;
    }
    updateLibraryItem(item.id, patch);
    setWarning("");
    if (target) {
      restore(target);
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs hover:bg-[var(--surface-dark-elevated)]"
        onClick={() => setOpen(true)}
      >
        <History size={15} aria-hidden /> Versões
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Versões do documento"
        subtitle="Guarde até cinco versões. Ao restaurar, a edição atual também fica guardada e a mais antiga pode sair da lista."
      >
        <Button onClick={() => save()} disabled={versions.some(matches)}>
          Guardar versão atual
        </Button>
        {warning && <p role="alert">{warning}</p>}
        {!versions.length && <p className="mt-4 text-sm">Nenhuma versão guardada.</p>}
        {versions.map((v) => (
          <div
            key={v.savedAt}
            className="mt-4 border-t border-[var(--surface-dark-border)] pt-3"
          >
            <p className="text-xs text-[var(--text-dark-secondary)]">
              {new Date(v.savedAt).toLocaleString("pt-BR")} · {v.content.length} caracteres
            </p>
            <details className="my-2 text-sm [overflow-wrap:anywhere]">
              <summary className="cursor-pointer">{v.title}</summary>
              <p className="max-h-48 overflow-auto whitespace-pre-wrap py-2">
                {v.content}
              </p>
            </details>
            <Button
              variant="secondary"
              disabled={matches(v)}
              onClick={() => save(v)}
            >
              {matches(v) ? "Versão atual" : "Restaurar versão"}
            </Button>
          </div>
        ))}
      </Modal>
    </>
  );
}

export function PdfBookmarks({
  item,
  page,
  go,
}: {
  item: LibraryItem;
  page: number;
  go: (n: number) => void;
}) {
  const { updateLibraryItem, refreshBookmark } = useReaderHistoryViewModel(item);
  const [pending, setPending] = useState(false);
  const [marks, setMarks] = useState(item.bookmarks ?? []);
  const [warning, setWarning] = useState("");
  const marked = marks.includes(page);

  function toggle() {
    const bookmarks = marked
      ? marks.filter((n) => n !== page)
      : [...marks, page].sort((a, b) => a - b);
    const channel = location.hash.slice(1);
    setWarning("");
    if (!channel.startsWith("leitura-") || !("BroadcastChannel" in window)) {
      updateLibraryItem(item.id, { bookmarks });
      setMarks(bookmarks);
      return;
    }
    setPending(true);
    const connection = new BroadcastChannel(channel);
    const token = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      connection.close();
      void refreshBookmark(item.id, page, !marked)
        .then(setMarks)
        .catch(() =>
          setWarning(
            "Não foi possível marcar a página. Confira a conexão e tente novamente.",
          ),
        )
        .finally(() => setPending(false));
    }, 1500);
    connection.onmessage = ({ data }) => {
      if (data.received !== token) return;
      clearTimeout(timer);
      connection.close();
      setPending(false);
      setMarks(bookmarks);
    };
    connection.postMessage({ id: item.id, bookmarks, token });
  }

  return (
    <>
      {pending && <span role="status">Salvando marcação…</span>}
      <button
        type="button"
        disabled={pending}
        aria-label={marked ? "Desmarcar página" : "Marcar página"}
        aria-pressed={marked}
        onClick={toggle}
      >
        <Bookmark size={17} fill={marked ? "currentColor" : "none"} aria-hidden />
      </button>
      {marks.length > 0 && (
        <select
          className="min-h-10 rounded-lg bg-[var(--surface-dark-card)] px-2 text-xs"
          aria-label="Páginas marcadas"
          value=""
          onChange={(e) => go(Number(e.target.value))}
        >
          <option disabled value="">
            Marcadas ({marks.length})
          </option>
          {marks.map((n) => (
            <option key={n} value={n}>
              Página {n}
            </option>
          ))}
        </select>
      )}
      {warning && <span role="alert">{warning}</span>}
    </>
  );
}
