import { useState } from "react";
import { BookMarked, ChevronDown, Download, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { MAX_JOURNALS } from "@/shared/types/diary";
import { Button, Modal } from "@/shared/ui";
import type { DiaryJournalMode, Journal } from "../model/diaryTypes";
import s from "../diario.module.css";

type Props = {
  active: string;
  select: (id: string) => void;
  volumeTitle: string;
  journals: Journal[];
  selectedJournal: Journal | undefined;
  atLimit: boolean;
  hasEntries: boolean;
  scale: number;
  canShrink: boolean;
  canGrow: boolean;
  onShrink: () => void;
  onGrow: () => void;
  onResetScale: () => void;
  isDuplicateName: (name: string, mode: DiaryJournalMode) => boolean;
  onCreateJournal: (name: string) => string | null;
  onRenameJournal: (journalId: string, name: string) => boolean;
  onDeleteJournal: (journalId: string) => void;
  onBuildExportPayload: () => { filename: string; content: string } | null;
};

export function Estante({
  active,
  select,
  volumeTitle,
  journals,
  selectedJournal,
  atLimit,
  hasEntries,
  scale,
  canShrink,
  canGrow,
  onShrink,
  onGrow,
  onResetScale,
  isDuplicateName,
  onCreateJournal,
  onRenameJournal,
  onDeleteJournal,
  onBuildExportPayload,
}: Props) {
  const [edit, setEdit] = useState<DiaryJournalMode | null>(null);
  const [name, setName] = useState("");
  const title = name.trim();
  const duplicate = edit ? isDuplicateName(name, edit) : false;

  function exportMarkdown() {
    const payload = onBuildExportPayload();
    if (!payload) return;
    const blob = new Blob([payload.content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = payload.filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={s.shelf + " " + s.volumeBar} role="group" aria-label="Controles do diário">
      <div className={s.shelfPrimary}>
        <div className={s.volumePicker} title={volumeTitle}>
          <span className={s.volumeIcon} aria-hidden="true">
            <BookMarked size={18} />
          </span>
          <select aria-label="Escolher diário" value={active} onChange={(e) => select(e.target.value)}>
            <option value="principal">Meu diário</option>
            {journals.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        {selectedJournal && (
          <>
            <button
              type="button"
              aria-label="Renomear diário"
              title="Renomear diário"
              onClick={() => {
                setName(selectedJournal.name);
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
                const count = Object.keys(selectedJournal.entries).length;
                const detail = count ? ` e suas ${count} página(s)` : "";
                if (
                  !confirm(
                    `Excluir o diário "${selectedJournal.name}"${detail}? Você poderá desfazer por alguns segundos.`,
                  )
                ) {
                  return;
                }
                onDeleteJournal(selectedJournal.id);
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
                if (onCreateJournal(name)) {
                  setEdit(null);
                }
              } else if (onRenameJournal(active, name)) {
                setEdit(null);
              }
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
