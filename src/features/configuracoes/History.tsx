"use client";

import { useState } from "react";
import { ChevronDown, History as HistoryIcon, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button } from "@/shared/ui";

const labels = {
  tasks: "Tarefa",
  habits: "Hábito",
  ideas: "Ideia",
  goals: "Meta",
  conversations: "Conversa",
  spaces: "Espaço",
};
type Entry = { kind: keyof typeof labels; item: string; saved: number; title: string };
type Version = { revision: number; saved: number };
type HistoryData = { trash: Entry[]; versions: Version[] };
const formatDate = (timestamp: number) => new Date(timestamp).toLocaleString("pt-BR");

export function History() {
  const { state, syncStatus, importBackup, updateLibraryItem } = useCaderno();
  const [history, setHistory] = useState<HistoryData>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const disabled = busy || syncStatus === "saving" || syncStatus === "error";

  async function read(query = "") {
    const result = await fetch("/api/history" + query, { cache: "no-store" });
    if (!result.ok) throw Error();
    const body = await result.json();
    if (body.email !== state.user.email) throw Error();
    return body;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  function restore(row: Entry | Version) {
    if (
      "revision" in row &&
      !confirm("Substituir os dados atuais pela versão de " + formatDate(row.saved) + "? A versão atual será guardada.")
    ) {
      return;
    }
    void run(async () => {
      const query = "revision" in row ? { revision: String(row.revision) } : { kind: row.kind, item: row.item };
      const { data } = await read("?" + new URLSearchParams(Object.entries(query)));
      if ("revision" in row) importBackup(data, { replaceAll: true });
      else if (data.id === row.item && !state[row.kind].some((i) => i.id === row.item)) {
        importBackup({ ...state, [row.kind]: [...state[row.kind], data] });
      }
      setHistory(undefined);
    });
  }

  const library = state.library.filter((i) => i.trashed);

  return (
    <details
      className="group rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 text-sm sm:p-6"
      onToggle={(e) => {
        if (e.currentTarget.open) void run(async () => setHistory(await read()));
      }}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-work)]"
          >
            <HistoryIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block text-base font-semibold text-[var(--text-dark-primary)]">
              Lixeira e versões automáticas
            </span>
            <span className="mt-0.5 block text-sm text-[var(--text-dark-secondary)]">
              Recupere itens excluídos ou restaure uma das 10 gravações anteriores da conta.
            </span>
          </div>
        </div>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-[var(--text-dark-secondary)] motion-safe:transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="mt-5 space-y-4 border-t border-[var(--surface-dark-border)] pt-5 break-words">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[var(--text-dark-secondary)]">
            As versões não incluem senhas, chaves secretas nem cópias dos arquivos binários anexados.
          </p>
          <Button
            size="sm"
            variant="secondary"
            disabled={disabled}
            onClick={() => run(async () => setHistory(await read()))}
            className="shrink-0 self-start gap-1.5 sm:self-center"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atualizar histórico</span>
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        )}
        <p role="status" className={`text-xs text-[var(--text-dark-secondary)] ${busy ? "" : "sr-only"}`}>
          {busy ? "Carregando histórico…" : ""}
        </p>

        {history && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                  Lixeira
                </h3>
                <span className="rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-dark-secondary)]">
                  {library.length + history.trash.length}
                </span>
              </div>

              {!history.trash.length && !library.length && (
                <p className="rounded-lg border border-dashed border-[var(--surface-dark-border)] px-3 py-4 text-center text-xs text-[var(--text-dark-muted)]">
                  Lixeira vazia.
                </p>
              )}

              <div className="space-y-2">
                {library.map((i) => (
                  <div
                    key={i.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1 basis-44 break-words text-xs text-[var(--text-dark-primary)]">
                      <span className="text-[var(--text-dark-secondary)]">Material · </span>
                      {i.title}
                    </span>
                    <Button
                      size="sm"
                      disabled={disabled}
                      onClick={() => updateLibraryItem(i.id, { trashed: false })}
                      className="gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Recuperar</span>
                    </Button>
                  </div>
                ))}

                {history.trash.map((row) => (
                  <div
                    key={row.kind + row.item}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1 basis-44 break-words text-xs text-[var(--text-dark-primary)]">
                      <span className="text-[var(--text-dark-secondary)]">{labels[row.kind]} · </span>
                      {row.title}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button size="sm" disabled={disabled} onClick={() => restore(row)}>
                        Recuperar
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={disabled}
                        className="gap-1 text-[var(--role-urgent)]"
                        onClick={() => {
                          if (!confirm("Remover da lixeira? Versões e backups anteriores ainda podem conter esse item.")) {
                            return;
                          }
                          void run(async () => {
                            const result = await fetch("/api/history", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ ...row, email: state.user.email }),
                            });
                            if (!result.ok) throw Error();
                            setHistory(await read());
                          });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remover da lixeira</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                  Versões anteriores
                </h3>
                <span className="rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-dark-secondary)]">
                  {history.versions.length}
                </span>
              </div>

              {!history.versions.length && (
                <p className="rounded-lg border border-dashed border-[var(--surface-dark-border)] px-3 py-4 text-center text-xs text-[var(--text-dark-muted)]">
                  A próxima alteração em dados já salvos cria uma versão.
                </p>
              )}

              <div className="space-y-2">
                {history.versions.map((row) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2.5 text-xs"
                    key={row.revision}
                  >
                    <span className="tabular-nums text-[var(--text-dark-primary)]">
                      {formatDate(row.saved)} <span className="text-[var(--text-dark-secondary)]">· v{row.revision}</span>
                    </span>
                    <Button size="sm" variant="secondary" disabled={disabled} onClick={() => restore(row)}>
                      Restaurar versão
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
