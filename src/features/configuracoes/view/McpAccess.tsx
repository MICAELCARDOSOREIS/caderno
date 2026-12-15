"use client";

import { Button, Card } from "@/shared/ui";
import { describeAction } from "@/shared/lib/assistant-actions";
import {
  MCP_CAN_READ_LABELS,
  MCP_LEVEL_LABELS,
  type McpAccessLevel,
} from "@/features/configuracoes/model/SettingsTypes";
import { useMcpAccessViewModel } from "@/features/configuracoes/viewmodel/useMcpAccessViewModel";

const MCP_LEVELS: McpAccessLevel[] = ["draft", "read", "full"];

export function McpAccess() {
  const [viewState, actions] = useMcpAccessViewModel();
  const { status, token, level, busy, message } = viewState;

  return (
    <Card className="space-y-4 p-4 text-sm sm:p-6">
      <h3 className="font-semibold">Servidor MCP do Caderno</h3>
      <p>
        Conecte um cliente externo por HTTP. O acesso dura 30 dias e pode ser revogado a qualquer momento.
      </p>
      <Button disabled={busy} onClick={() => void actions.loadStatus()}>
        {status ? "Atualizar acesso e propostas" : "Configurar MCP"}
      </Button>

      {status && (
        <>
          <p>Endereço do servidor</p>
          <code className="block break-all">{location.origin}/api/mcp</code>
          {status.access && (
            <div className="flex flex-wrap items-center gap-3">
              <span>
                {MCP_CAN_READ_LABELS[status.access.can_read]} até{" "}
                {new Date(status.access.expires).toLocaleDateString("pt-BR")}
              </span>
              <Button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Revogar o acesso e descartar as propostas MCP pendentes?",
                    )
                  ) {
                    void actions.revokeAccess();
                  }
                }}
              >
                Revogar acesso
              </Button>
            </div>
          )}

          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const password = String(new FormData(form).get("password"));
              form.reset();
              void actions.issueToken(password);
            }}
          >
            <label className="block">
              Permissões MCP
              <select
                className="mt-1 block w-full rounded-xl bg-[var(--surface-dark-elevated)] p-3"
                value={level}
                onChange={(e) =>
                  actions.setLevel(e.target.value as McpAccessLevel)
                }
              >
                {MCP_LEVELS.map((key) => (
                  <option key={key} value={key}>
                    {MCP_LEVEL_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
            {level === "full" && (
              <p>
                Quem tiver o token poderá ler, criar, editar e excluir conteúdos, inclusive diários e conversas, sem pedir confirmação. Senhas e chaves de API ficam de fora.
              </p>
            )}
            <label className="block">
              Senha da conta
              <input
                required
                name="password"
                type="password"
                autoComplete="current-password"
                className="mt-1 block w-full rounded-xl bg-[var(--surface-dark-elevated)] p-3"
              />
            </label>
            <Button disabled={busy} variant="primary" type="submit">
              {status.access ? "Substituir token atual" : "Gerar token MCP"}
            </Button>
          </form>

          {status.drafts.map((draft) => (
            <div className="space-y-2" key={draft.id}>
              {draft.plan.map((action, i) => (
                <p key={i}>{describeAction(action)}</p>
              ))}
              <Button
                disabled={busy}
                onClick={() => void actions.sendDraftToChat(draft)}
              >
                Enviar para revisão no Chat
              </Button>
              <Button
                disabled={busy}
                onClick={() => void actions.discardDraft(draft.id)}
              >
                Descartar
              </Button>
            </div>
          ))}
        </>
      )}

      {token && (
        <div className="space-y-2">
          <p>
            Copie agora para o cliente MCP. Use o cabeçalho{" "}
            <code>Authorization</code> com o valor <code>Bearer</code> seguido de espaço e do token.
          </p>
          <input
            type="password"
            readOnly
            value={token}
            aria-label="Token MCP"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button onClick={() => void actions.copyToken()}>Copiar token</Button>
          <Button onClick={actions.hideToken}>Ocultar definitivamente</Button>
        </div>
      )}

      {message && <p role="status">{message}</p>}
    </Card>
  );
}
