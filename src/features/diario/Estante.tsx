import { useState } from "react";
import { BookMarked, Pencil, Plus, Trash2 } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { MAX_JOURNALS } from "@/shared/types/diary";
import { Button, Modal } from "@/shared/ui";
import s from "./diario.module.css";

export function Estante({ active, select }: { active: string; select: (id: string) => void }) {
  const { state, updateJournals, deleteJournal } = useCaderno();
  const items = state.journals ?? [];
  const selected = items.find((item) => item.id === active);
  const [edit, setEdit] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const title = name.trim();
  const atLimit = items.length >= MAX_JOURNALS;
  const duplicate = [
    "Meu diário",
    ...items.filter((item) => edit !== "rename" || item.id !== active).map((item) => item.name),
  ].some((other) => other.localeCompare(title, "pt-BR", { sensitivity: "base" }) === 0);

  return (
    <div className={s.shelf}>
      <BookMarked size={19} aria-hidden="true" />
      <select aria-label="Escolher diário" value={active} onChange={(e) => select(e.target.value)}>
        <option value="principal">Meu diário</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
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
      <button
        type="button"
        disabled={atLimit}
        title={atLimit ? `Limite de ${MAX_JOURNALS} diários adicionais atingido` : "Criar novo diário"}
        onClick={() => {
          setName("");
          setEdit("new");
        }}
      >
        <Plus size={16} aria-hidden="true" />
        Novo diário
      </button>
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
