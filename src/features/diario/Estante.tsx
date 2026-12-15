import { useState } from "react";
import { BookMarked, ChevronDown, Download, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import {
  MAX_JOURNALS,
  entryHasContent,
  sheetHasContent,
  sheets,
  type DiaryEntry,
} from "@/shared/types/diary";
import { Button, Modal } from "@/shared/ui";
import s from "./diario.module.css";

type Props = {
  active: string;
  select: (id: string) => void;
  volumeTitle: string;
  entries: Record<string, DiaryEntry>;
  scale: number;
  canShrink: boolean;
  canGrow: boolean;
  onShrink: () => void;
  onGrow: () => void;
  onResetScale: () => void;
};

function slugifyVolume(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "meu-diario"
  );
}

export function buildDiaryMarkdown(volumeTitle: string, entries: Record<string, DiaryEntry>): string {
  const dates = Object.keys(entries)
    .filter((key) => entryHasContent(entries[key]))
    .sort()
    .reverse();
  const lines = [`# ${volumeTitle}`, ""];
  for (const key of dates) {
    const pages = sheets(entries[key]).filter(sheetHasContent);
    if (!pages.length) continue;
    lines.push(`## ${key.split("-").reverse().join("/")}`, "");
    pages.forEach((page, index) => {
      if (pages.length > 1) lines.push(`### Folha ${index + 1}`, "");
      const hasTitle = Boolean(page.title.trim());
      const hasText = Boolean(page.text.trim());
      if (hasTitle) lines.push(`**${page.title.trim()}**`, "");
      if (hasText) lines.push(page.text.trim(), "");
      const stickerCount = page.stickers?.length ?? 0;
      if (!hasTitle && !hasText && stickerCount > 0) {
        lines.push(`*(${stickerCount} ${stickerCount === 1 ? "figurinha colada" : "figurinhas coladas"})*`, "");
      }
    });
  }
  return lines.join("\n").trimEnd() + "\n";
}

export function Estante({
  active,
  select,
  volumeTitle,
  entries,
  scale,
  canShrink,
  canGrow,
  onShrink,
  onGrow,
  onResetScale,
}: Props) {
  const { state, updateJournals, deleteJournal } = useCaderno();
  const items = state.journals ?? [];
  const selected = items.find((item) => item.id === active);
  const [edit, setEdit] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const title = name.trim();
  const atLimit = items.length >= MAX_JOURNALS;
  const hasEntries = Object.values(entries).some(entryHasContent);
  const duplicate = [
    "Meu diário",
    ...items.filter((item) => edit !== "rename" || item.id !== active).map((item) => item.name),
  ].some((other) => other.localeCompare(title, "pt-BR", { sensitivity: "base" }) === 0);

  function exportMarkdown() {
    if (!hasEntries) return;
    const content = buildDiaryMarkdown(volumeTitle, entries);
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugifyVolume(volumeTitle)}-${getTodayISO()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={s.shelf + " " + s.volumeBar} role="group" aria-label="Controles do diário">
      <div className={s.shelfPrimary}>
        <div className={s.volumePicker} title={volumeTitle}>
          <span className={s.volumeIcon} aria-hidden="true"><BookMarked size={18} /></span>
          <select aria-label="Escolher diário" value={active} onChange={(e) => select(e.target.value)}>
            <option value="principal">Meu diário</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        {selected && (
          <>
            <button
              type="button"
              aria-label="Renomear diário"
              title="Renomear diário"
              onClick={() => {
                setName(selected.name);
                setEdit("rename");
              }}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={s.dangerButton}
              aria-label="Excluir diário"
              title="Excluir diário"
              onClick={() => {
                const count = Object.keys(selected.entries).length;
                const detail = count ? ` e suas ${count} página(s)` : "";
                if (!confirm(`Excluir o diário "${selected.name}"${detail}? Você poderá desfazer por alguns segundos.`)) {
                  return;
                }
                deleteJournal(selected.id);
                select("principal");
              }}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      <div className={s.shelfTools}>
        <div className={s.zoomGroup} role="group" aria-label="Tamanho do diário">
          <button
            type="button"
            disabled={!canShrink}
            aria-label="Diminuir tamanho do diário"
            title="Diminuir tamanho do diário"
            onClick={onShrink}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={scale === 1}
            aria-label="Restaurar tamanho padrão do diário"
            title="Restaurar tamanho padrão (100%)"
            onClick={onResetScale}
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            disabled={!canGrow}
            aria-label="Aumentar tamanho do diário"
            title="Aumentar tamanho do diário"
            onClick={onGrow}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          className={s.exportVolume}
          disabled={!hasEntries}
          aria-label="Exportar diário em Markdown"
          title={hasEntries ? "Exportar volume atual em Markdown" : "Escreva uma página para exportar"}
          onClick={exportMarkdown}
        >
          <Download size={15} aria-hidden="true" />
          <span className={s.exportLabel}>Exportar</span>
        </button>

        <button
          type="button"
          className={s.newVolume}
          aria-label="Novo diário"
          disabled={atLimit}
          title={atLimit ? `Limite de ${MAX_JOURNALS} diários adicionais atingido` : "Criar novo diário"}
          onClick={() => {
            setName("");
            setEdit("new");
          }}
        >
          <Plus size={16} aria-hidden="true" />
          <span>Novo diário</span>
        </button>
      </div>

      {edit && (
        <Modal
          open
          title={edit === "new" ? "Novo diário" : "Renomear diário"}
          onClose={() => setEdit(null)}
        >
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title || duplicate) return;
              if (edit === "new") {
                if (atLimit) return;
                const id = crypto.randomUUID();
                updateJournals((list) => [...list, { id, name: title, entries: {} }]);
                select(id);
              } else {
                updateJournals((list) =>
                  list.map((item) => (item.id === active ? { ...item, name: title } : item)),
                );
              }
              setEdit(null);
            }}
          >
            <label className="grid gap-2 text-sm text-[var(--text-dark-primary)]">
              Nome do diário
              <input
                className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3 text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)]"
                required
                maxLength={36}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Viagens, estudos ou gratidão"
              />
            </label>
            {duplicate && (
              <p role="alert" className="text-xs text-[var(--role-urgent)]">
                Já existe um diário com esse nome.
              </p>
            )}
            <Button type="submit" disabled={!title || duplicate || (edit === "new" && atLimit)}>
              {edit === "new" ? "Criar diário" : "Salvar nome"}
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
