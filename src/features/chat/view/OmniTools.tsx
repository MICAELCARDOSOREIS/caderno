"use client";

import { Button, Modal } from "@/shared/ui";
import { useOmniToolsViewModel } from "../viewmodel/useOmniToolsViewModel";

const field =
  "block mt-1 w-full min-w-0 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-2 text-sm";

export function OmniTools({ insert }: { insert: (text: string) => void }) {
  const [vm, actions] = useOmniToolsViewModel(insert);

  return (
    <>
      <Button size="sm" onClick={actions.openModal}>
        MCP
      </Button>
      {vm.open && (
        <Modal
          open
          title="Ferramentas MCP do OmniRoute"
          onClose={actions.closeModal}
        >
          <div className="space-y-3 text-sm">
            <p>
              Conexão local na porta 20128. A chave fica neste painel até você
              fechá-lo. Cada ferramenta exige sua confirmação.
            </p>
            <label className="block">
              Chave MCP do OmniRoute
              <input
                className={field}
                type="password"
                autoComplete="off"
                value={vm.token}
                disabled={vm.busy}
                onChange={(e) => actions.setToken(e.target.value)}
              />
            </label>
            <Button
              disabled={vm.busy || !vm.token.trim()}
              onClick={() => {
                void actions.listTools();
              }}
            >
              Listar ferramentas
            </Button>
            {!!vm.tools.length && (
              <label className="block">
                Ferramenta
                <select
                  className={field}
                  disabled={vm.busy}
                  value={vm.selectedToolName}
                  onChange={(e) => actions.selectTool(e.target.value)}
                >
                  <option value="">Escolha uma ferramenta</option>
                  {vm.tools.map((t) => (
                    <option key={t.name}>{t.name}</option>
                  ))}
                </select>
              </label>
            )}
            {vm.currentTool && (
              <>
                <p className="break-words">{vm.currentTool.description}</p>
                <details>
                  <summary>Formato dos argumentos</summary>
                  <pre className="overflow-auto text-xs">
                    {JSON.stringify(vm.currentTool.inputSchema, null, 2)}
                  </pre>
                </details>
                <label className="block">
                  Argumentos em JSON
                  <textarea
                    className={field}
                    rows={4}
                    value={vm.args}
                    onChange={(e) => actions.setArgs(e.target.value)}
                  />
                </label>
                <Button
                  disabled={vm.busy}
                  onClick={() => {
                    if (
                      confirm(
                        `Executar ${vm.selectedToolName} no OmniRoute? Esta ação pode alterar dados e configurações.`,
                      )
                    ) {
                      void actions.executeTool();
                    }
                  }}
                >
                  Executar ferramenta
                </Button>
              </>
            )}
            {vm.busy && <p role="status">Consultando OmniRoute…</p>}
            {vm.error && <p role="alert">{vm.error}</p>}
            {vm.output && (
              <>
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all text-xs">
                  {vm.output}
                </pre>
                <p>Revise o resultado e remova dados sensíveis antes do envio.</p>
                <Button onClick={actions.insertOutput}>
                  Inserir no rascunho do Chat
                </Button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
