"use client";

import { Button, Modal } from "@/shared/ui";
import { useGoogleCalendarViewModel } from "../viewmodel/useGoogleCalendarViewModel";

export function GoogleCalendar({ day }: { day: string }) {
  const [state, actions] = useGoogleCalendarViewModel(day);

  return (
    <>
      <Button size="sm" variant="secondary" onClick={actions.openModal}>
        Google Calendar
      </Button>
      <Modal
        title="Google Calendar"
        open={state.open}
        onClose={actions.closeModal}
        subtitle={state.subtitle}
      >
        <div className="space-y-4 text-sm">
          {!state.isConnected ? (
            <>
              <p>
                Conecte para conferir conflitos e copiar compromissos
                individualmente. A permissão do Google permite ler e editar
                eventos de agendas próprias.
              </p>
              <label className="block">
                ID público do cliente OAuth Web
                <input
                  className="mt-1 w-full rounded-lg bg-[var(--surface-dark-bg)] p-3"
                  placeholder="…apps.googleusercontent.com"
                  value={state.clientId}
                  onChange={(e) => actions.setClientId(e.target.value)}
                />
              </label>
              {!state.identityReady ? (
                <Button
                  disabled={state.busy || !state.isClientIdValid}
                  onClick={() => void actions.prepareIdentity()}
                >
                  Preparar conexão
                </Button>
              ) : (
                <Button
                  disabled={state.busy || !state.isClientIdValid}
                  onClick={() => void actions.connect()}
                >
                  Conectar ao Google
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="secondary"
                disabled={state.busy}
                onClick={() => void actions.refreshEvents()}
              >
                Atualizar agenda
              </Button>
              <p>
                Ao fechar, a conexão local termina. Cada envio cria um evento de
                30 minutos com título e horário. Alterações posteriores não são
                propagadas.
              </p>
            </>
          )}
          <p role="status">{state.busy ? "Aguarde…" : state.message}</p>
          {state.events && (
            <>
              <h3 className="font-semibold">Do Google para o Caderno</h3>
              {!state.events.length && <p>Sem eventos.</p>}
              {state.importEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-2"
                >
                  <span className="break-all">
                    {entry.timeLabel || "Dia inteiro (importação exige horário)"} ·{" "}
                    {entry.title}
                  </span>
                  {entry.canImport &&
                    (entry.hasConflict ? (
                      <span>Horário ocupado</span>
                    ) : (
                      <Button
                        disabled={state.busy}
                        size="sm"
                        onClick={() => actions.importEvent(entry)}
                      >
                        Importar tarefa
                      </Button>
                    ))}
                </div>
              ))}
              <h3 className="font-semibold">Do Caderno para o Google</h3>
              {state.exportEntries.map(({ task, unavailable }) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-2"
                >
                  <span className="break-all">
                    {task.time} · {task.title}
                  </span>
                  {unavailable ? (
                    <span>Horário indisponível</span>
                  ) : (
                    <Button
                      disabled={state.busy}
                      size="sm"
                      onClick={() => {
                        if (
                          !confirm(
                            `Criar no Google Calendar o evento “${task.title}” às ${task.time}?`,
                          )
                        ) {
                          return;
                        }
                        void actions.sendTask(task);
                      }}
                    >
                      Enviar ao Google
                    </Button>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
