"use client";

import { ChevronDown, History as HistoryIcon, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui";
import { HISTORY_KIND_LABELS } from "@/features/configuracoes/model/SettingsTypes";
import { useHistoryViewModel } from "@/features/configuracoes/viewmodel/useHistoryViewModel";

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleString("pt-BR");

export function History() {
  const [viewState, actions] = useHistoryViewModel();
  const { history, libraryTrash, error, busy, disabled } = viewState;

  return (
    <details
      className="group rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 text-sm sm:p-6"
      onToggle={(e) => {
        if (e.currentTarget.open) void actions.loadHistory();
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

      <div className="mt-5 space-y-4 break-words border-t border-[var(--surface-dark-border)] pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[var(--text-dark-secondary)]">
            As versões não incluem senhas, chaves secretas nem cópias dos arquivos binários anexados.
          </p>
          <Button
            size="sm"
            variant="secondary"
            disabled={disabled}
            onClick={() => void actions.loadHistory()}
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
        <p
          role="status"
          className={`text-xs text-[var(--text-dark-secondary)] ${busy ? "" : "sr-only"}`}
        >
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
                  {libraryTrash.length + history.trash.length}
                </span>
              </div>

              {!history.trash.length && !libraryTrash.length && (
                <p className="rounded-lg border border-dashed border-[var(--surface-dark-border)] px-3 py-4 text-center text-xs text-[var(--text-dark-muted)]">
                  Lixeira vazia.
                </p>
              )}

              <div className="space-y-2">
                {libraryTrash.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1 basis-44 break-words text-xs text-[var(--text-dark-primary)]">
                      <span className="text-[var(--text-dark-secondary)]">
                        Material ·{" "}
                      </span>
                      {item.title}
                    </span>
                    <Button
                      size="sm"
                      disabled={disabled}
                      onClick={() => actions.restoreLibraryItem(item.id)}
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
                      <span className="text-[var(--text-dark-secondary)]">
                        {HISTORY_KIND_LABELS[row.kind]} ·{" "}
                      </span>
                      {row.title}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        disabled={disabled}
                        onClick={() => void actions.restoreTrashEntry(row)}
                      >
                        Recuperar
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={disabled}
                        className="gap-1 text-[var(--role-urgent)]"
                        onClick={() => {
                          if (
                            !confirm(
                              "Remover da lixeira? Versões e backups anteriores ainda podem conter esse item.",
                            )
                          ) {
                            return;
                          }
                          void actions.deleteTrashEntry(row);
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
                      {formatDate(row.saved)}{" "}
                      <span className="text-[var(--text-dark-secondary)]">
                        · v{row.revision}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={disabled}
                      onClick={() => {
                        if (
                          !confirm(
                            `Substituir os dados atuais pela versão de ${formatDate(row.saved)}? A versão atual será guardada.`,
                          )
                        ) {
                          return;
                        }
                        void actions.restoreRevision(row.revision);
                      }}
                    >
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
