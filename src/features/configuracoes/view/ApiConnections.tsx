"use client";

import { Eye, EyeOff, KeyRound, MessageSquare } from "lucide-react";
import { Button, Card, Modal } from "@/shared/ui";
import type {
  PrivateAiConfigPatch,
  PublicAiConfig,
} from "@/features/configuracoes/model/SettingsTypes";
import { useApiConnectionsViewModel } from "@/features/configuracoes/viewmodel/useApiConnectionsViewModel";

type Props = {
  config: PublicAiConfig;
  busy: boolean;
  error: string;
  status: string;
  clear: () => void;
  save: (patch: PrivateAiConfigPatch, message: string) => Promise<boolean>;
};

const field =
  "mt-1.5 min-h-11 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 text-base sm:text-sm";
const muted = "text-sm text-[var(--text-dark-secondary)]";

export function ApiConnections({
  config,
  busy,
  error,
  status,
  clear,
  save,
}: Props) {
  const [viewState, actions] = useApiConnectionsViewModel(
    config,
    busy,
    clear,
    save,
  );
  const { action, url, imageModel, secret, visible, changingOrigin } =
    viewState;

  const editing = action === "edit";
  const removing = action === "remove";
  const endpoint = config.apiBaseUrl;
  const preview = config.apiKeyPreview;

  return (
    <>
      <Card className="px-4 sm:px-6">
        <article aria-label="Chat e imagens" className="space-y-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold">
              <MessageSquare size={18} aria-hidden />
              Chat e imagens
            </h3>
            <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface-dark-elevated)] px-3 py-1.5 text-xs">
              <KeyRound size={14} aria-hidden />
              {preview ? "Chave salva " + preview : "Sem chave própria"}
            </span>
          </div>
          <p className={muted + " break-all"}>
            {endpoint ||
              (preview ? "NVIDIA com sua chave" : "Nenhuma API conectada")}
          </p>
          {config.imageModel && (
            <p className={muted + " break-all"}>
              Modelo de imagem · {config.imageModel}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={busy} onClick={() => actions.openAction("edit")}>
              {endpoint || preview || config.imageModel
                ? "Editar conexão"
                : "Configurar API"}
            </Button>
            <a
              className="px-2 py-2 text-sm underline underline-offset-4"
              href="#config-ia-heading"
            >
              Modelos e testes
            </a>
            {(endpoint || config.imageModel) && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => actions.openAction("reset")}
              >
                Usar padrão
              </Button>
            )}
            {preview && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => actions.openAction("remove")}
              >
                Remover chave
              </Button>
            )}
          </div>
        </article>
      </Card>

      {!action &&
        (error ? <p role="alert">{error}</p> : <p role="status">{status}</p>)}

      <p className={muted}>
        A mesma API e a mesma chave atendem o Chat e a geração de figurinhas.{" "}
        {config.encryptedStorage
          ? "O servidor cifra a chave ao salvar."
          : "A cifragem das chaves está desativada. Configure CADERNO_DATA_KEY no servidor antes de salvar credenciais."}
      </p>

      {action && (
        <Modal
          open
          title={
            editing
              ? "API de IA (Chat e imagens)"
              : removing
                ? "Remover chave da API?"
                : "Restaurar API padrão?"
          }
          onClose={() => {
            if (!busy) {
              clear();
              actions.closeModal();
            }
          }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void actions.submit();
            }}
            className="space-y-4 text-sm"
          >
            {editing ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      actions.changeUrl("http://127.0.0.1:20128/v1")
                    }
                  >
                    OmniRoute local
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      actions.changeUrl("http://localhost:11434/v1")
                    }
                  >
                    Ollama local
                  </Button>
                  <Button size="sm" onClick={() => actions.changeUrl("")}>
                    NVIDIA com minha chave
                  </Button>
                </div>
                <label className="block">
                  Endereço da API
                  <input
                    className={field}
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={400}
                    placeholder="Com chave própria da NVIDIA, deixe em branco"
                    value={url}
                    onChange={(e) => actions.changeUrl(e.target.value)}
                  />
                </label>
                <label className="block">
                  Modelo de imagem (opcional)
                  <input
                    className={field}
                    maxLength={160}
                    placeholder="Deixe em branco para usar o padrão do provedor"
                    value={imageModel}
                    onChange={(e) => actions.setImageModel(e.target.value)}
                  />
                </label>
                <div>
                  <label htmlFor="api-secret">
                    {config.hasApiKey ? "Nova chave secreta" : "Chave secreta"}
                  </label>
                  <div className="relative">
                    <input
                      id="api-secret"
                      type={visible ? "text" : "password"}
                      className={field + " pr-12"}
                      autoComplete="new-password"
                      spellCheck={false}
                      value={secret}
                      maxLength={400}
                      aria-describedby="secret-help"
                      onChange={(e) => actions.setSecret(e.target.value)}
                    />
                    <button
                      type="button"
                      className="absolute bottom-0 right-0 grid size-11 place-items-center"
                      aria-label={
                        visible
                          ? "Ocultar chave secreta"
                          : "Mostrar chave secreta"
                      }
                      onClick={actions.toggleSecretVisibility}
                    >
                      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  <p id="secret-help" className={"mt-2 " + muted}>
                    {secret
                      ? "A nova chave será usada no Chat e na geração de figurinhas."
                      : config.hasApiKey
                        ? changingOrigin
                          ? "Ao trocar de servidor, a chave anterior será removida. Informe a chave do novo servidor se necessário."
                          : "Deixe em branco para manter a chave salva."
                        : "Opcional se o servidor aceitar acesso sem chave."}
                  </p>
                </div>
              </>
            ) : (
              <p>
                {removing
                  ? "O endereço e os modelos serão mantidos. Para revogar a chave, acesse também o provedor."
                  : "O endereço personalizado, o modelo de imagem e a chave serão removidos. O Caderno voltará a usar a configuração padrão."}
              </p>
            )}

            {error && (
              <p role="alert" className="text-[var(--role-urgent)]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  clear();
                  actions.closeModal();
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={busy} variant="primary">
                {busy
                  ? "Salvando…"
                  : editing
                    ? "Salvar conexão"
                    : removing
                      ? "Confirmar remoção"
                      : "Restaurar padrão"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
