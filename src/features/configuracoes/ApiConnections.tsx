"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, MessageSquare } from "lucide-react";
import { chatEndpoint } from "@/shared/lib/chat-endpoint";
import { Button, Card, Modal } from "@/shared/ui";
import type { PrivateAiConfig, PublicAiConfig } from "@/shared/server/ai-config";

type Props = {
  config: PublicAiConfig;
  busy: boolean;
  error: string;
  status: string;
  clear: () => void;
  save: (patch: Partial<PrivateAiConfig>, message: string) => Promise<boolean | undefined>;
};

const field = "mt-1.5 min-h-11 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 text-base sm:text-sm";
const muted = "text-sm text-[var(--text-dark-secondary)]";

function origin(address: string) {
  try { return new URL(address).origin; } catch { return ""; }
}

export function ApiConnections({ config, busy, error, status, clear, save }: Props) {
  const [action, setAction] = useState<"edit" | "remove" | "reset">();
  const [url, setUrl] = useState("");
  const [imageModel, setImageModel] = useState("");
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);

  const changing = origin(config.apiBaseUrl) !== origin(url);
  const editing = action === "edit";
  const removing = action === "remove";

  function changeUrl(value: string) {
    if (/\/api\/v1\/vscode\//i.test(value)) {
      try {
        const parsed = chatEndpoint(value);
        if (parsed.token) {
          setSecret(parsed.token);
          setVisible(false);
          setUrl(parsed.url);
          return;
        }
      } catch {
        // O endereço pode estar incompleto durante a digitação.
      }
    }
    if (origin(url) !== origin(value)) {
      setSecret("");
      setVisible(false);
    }
    setUrl(value);
  }

  function open(nextAction: "edit" | "remove" | "reset") {
    clear();
    setUrl(config.apiBaseUrl || "");
    setImageModel(config.imageModel || "");
    setSecret("");
    setVisible(false);
    setAction(nextAction);
  }

  function close() {
    setSecret("");
    setVisible(false);
    setUrl("");
    setImageModel("");
    setAction(undefined);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const key = secret.trim() || undefined;
    const patch = editing
      ? { apiBaseUrl: url.trim(), apiKey: key, imageModel: imageModel.trim() }
      : removing
        ? { apiKey: "" }
        : { apiKey: "", apiBaseUrl: "", imageModel: "" };
    const message = editing
      ? "API de IA salva."
      : removing
        ? "Chave da API removida do Caderno."
        : "API de IA restaurada para o padrão.";
    if (await save(patch, message)) close();
  }

  const endpoint = config.apiBaseUrl;
  const preview = config.apiKeyPreview;

  return <>
    <Card className="px-4 sm:px-6">
      <article aria-label="Chat e imagens" className="space-y-4 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold">
            <MessageSquare size={18} aria-hidden />
            Chat e imagens
          </h3>
          <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface-dark-elevated)] px-3 py-1.5 text-xs">
            <KeyRound size={14} aria-hidden />{preview ? "Chave salva " + preview : "Sem chave própria"}
          </span>
        </div>
        <p className={muted + " break-all"}>{endpoint || (preview ? "NVIDIA com sua chave" : "Nenhuma API conectada")}</p>
        {config.imageModel && <p className={muted + " break-all"}>Modelo de imagem · {config.imageModel}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy} onClick={() => open("edit")}>{endpoint || preview || config.imageModel ? "Editar conexão" : "Configurar API"}</Button>
          <a className="px-2 py-2 text-sm underline underline-offset-4" href="#config-ia-heading">Modelos e testes</a>
          {(endpoint || config.imageModel) && <Button variant="ghost" disabled={busy} onClick={() => open("reset")}>Usar padrão</Button>}
          {preview && <Button variant="ghost" disabled={busy} onClick={() => open("remove")}>Remover chave</Button>}
        </div>
      </article>
    </Card>
    {!action && (error ? <p role="alert">{error}</p> : <p role="status">{status}</p>)}
    <p className={muted}>
      A mesma API e a mesma chave atendem o Chat e a geração de figurinhas. {config.encryptedStorage
        ? "O servidor cifra a chave ao salvar."
        : "A cifragem das chaves está desativada. Configure CADERNO_DATA_KEY no servidor antes de salvar credenciais."}
    </p>
    {action && <Modal
      open
      title={editing ? "API de IA (Chat e imagens)" : removing ? "Remover chave da API?" : "Restaurar API padrão?"}
      onClose={() => { if (!busy) { clear(); close(); } }}
    >
      <form onSubmit={submit} className="space-y-4 text-sm">
        {editing ? <>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => changeUrl("http://127.0.0.1:20128/v1")}>OmniRoute local</Button>
            <Button size="sm" onClick={() => changeUrl("http://localhost:11434/v1")}>Ollama local</Button>
            <Button size="sm" onClick={() => changeUrl("")}>NVIDIA com minha chave</Button>
          </div>
          <label className="block">Endereço da API
            <input
              className={field}
              type="url"
              autoComplete="off"
              spellCheck={false}
              maxLength={400}
              placeholder="Com chave própria da NVIDIA, deixe em branco"
              value={url}
              onChange={e => changeUrl(e.target.value)}
            />
          </label>
          <label className="block">Modelo de imagem (opcional)
            <input
              className={field}
              maxLength={160}
              placeholder="Deixe em branco para usar o padrão do provedor"
              value={imageModel}
              onChange={e => setImageModel(e.target.value)}
            />
          </label>
          <div>
            <label htmlFor="api-secret">{config.hasApiKey ? "Nova chave secreta" : "Chave secreta"}</label>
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
                onChange={e => setSecret(e.target.value)}
              />
              <button
                type="button"
                className="absolute bottom-0 right-0 grid size-11 place-items-center"
                aria-label={visible ? "Ocultar chave secreta" : "Mostrar chave secreta"}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p id="secret-help" className={"mt-2 " + muted}>
              {secret
                ? "A nova chave será usada no Chat e na geração de figurinhas."
                : config.hasApiKey
                  ? changing
                    ? "Ao trocar de servidor, a chave anterior será removida. Informe a chave do novo servidor se necessário."
                    : "Deixe em branco para manter a chave salva."
                  : "Opcional se o servidor aceitar acesso sem chave."}
            </p>
          </div>
        </> : <p>{removing
          ? "O endereço e os modelos serão mantidos. Para revogar a chave, acesse também o provedor."
          : "O endereço personalizado, o modelo de imagem e a chave serão removidos. O Caderno voltará a usar a configuração padrão."}</p>}
        {error && <p role="alert" className="text-[var(--role-urgent)]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => { clear(); close(); }}>Cancelar</Button>
          <Button type="submit" disabled={busy} variant="primary">
            {busy ? "Salvando…" : editing ? "Salvar conexão" : removing ? "Confirmar remoção" : "Restaurar padrão"}
          </Button>
        </div>
      </form>
    </Modal>}
  </>;
}
