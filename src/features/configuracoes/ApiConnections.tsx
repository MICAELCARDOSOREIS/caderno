"use client";

import { useState } from "react";
import { Eye, EyeOff, ImageIcon, KeyRound, MessageSquare } from "lucide-react";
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
  const [dialog, setDialog] = useState<{ image: boolean; action: "edit" | "remove" | "reset" }>();
  const [url, setUrl] = useState("");
  const [model, setModel] = useState("");
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);
  const image = dialog?.image;
  const oldUrl = image ? config.imageApiUrl : config.apiBaseUrl;
  const hasKey = image ? config.hasImageApiKey : config.hasApiKey;
  const changing = origin(oldUrl) !== origin(url);
  const editing = dialog?.action === "edit";
  const removing = dialog?.action === "remove";
  const service = image ? "de imagens" : "do Chat";

  function changeUrl(value: string) {
    if (!image && /\/api\/v1\/vscode\//i.test(value)) {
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

  function close() {
    setSecret("");
    setVisible(false);
    setUrl("");
    setDialog(undefined);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const key = secret.trim() || undefined;
    const patch = editing
      ? image
        ? { imageApiUrl: url.trim(), imageApiKey: key, imageModel: model.trim() }
        : { apiBaseUrl: url.trim(), apiKey: key }
      : image
        ? { imageApiKey: "", ...(!removing && { imageApiUrl: "", imageModel: "" }) }
        : { apiKey: "", ...(!removing && { apiBaseUrl: "" }) };
    if (await save(patch, editing ? `API ${service} salva.` : removing
      ? `Chave ${service} removida do Caderno.` : `API ${service} restaurada para o padrão.`)) close();
  }

  return <>
    <Card className="divide-y divide-[var(--surface-dark-border)] px-4 sm:px-6">
      {[false, true].map(isImage => {
        const endpoint = isImage ? config.imageApiUrl : config.apiBaseUrl;
        const preview = isImage ? config.imageApiKeyPreview : config.apiKeyPreview;
        const name = isImage ? "Geração de imagens" : "Chat";
        const Icon = isImage ? ImageIcon : MessageSquare;
        function open(action: NonNullable<typeof dialog>["action"]) {
          clear();
          setUrl(endpoint || "");
          setModel(config.imageModel || "");
          setDialog({ image: isImage, action });
        }
        return <article key={name} aria-label={name} className="space-y-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold"><Icon size={18} aria-hidden />{name}</h3>
            <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface-dark-elevated)] px-3 py-1.5 text-xs">
              <KeyRound size={14} aria-hidden />{preview ? "Chave salva " + preview : "Sem chave própria"}
            </span>
          </div>
          <p className={muted + " break-all"}>{endpoint || (isImage
            ? config.apiBaseUrl ? "Configure uma API para gerar imagens com o Chat personalizado." : "Padrão do servidor"
            : "Padrão do servidor · NVIDIA")}</p>
          {isImage && config.imageModel && <p className={muted + " break-all"}>Modelo · {config.imageModel}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={busy} onClick={() => open("edit")}>{endpoint || preview ? "Editar conexão" : "Configurar API"}</Button>
            {!isImage && <a className="px-2 py-2 text-sm underline underline-offset-4" href="#config-ia-heading">Modelos e testes</a>}
            {endpoint && <Button variant="ghost" disabled={busy} onClick={() => open("reset")}>Usar padrão</Button>}
            {preview && <Button variant="ghost" disabled={busy} onClick={() => open("remove")}>Remover chave</Button>}
          </div>
        </article>;
      })}
    </Card>
    {!dialog && (error ? <p role="alert">{error}</p> : <p role="status">{status}</p>)}
    <p className={muted}>Cada conexão usa sua própria chave. {config.encryptedStorage
      ? "O servidor cifra as chaves ao salvar."
      : "A cifragem das chaves está desativada. Configure CADERNO_DATA_KEY no servidor antes de salvar credenciais."}</p>
    {dialog && <Modal open title={editing ? `API ${service}` : removing ? `Remover chave ${service}?` : `Restaurar API ${service}?`}
      onClose={() => { if (!busy) { clear(); close(); } }}>
      <form onSubmit={submit} className="space-y-4 text-sm">
        {editing ? <>
          {!image && <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => changeUrl("http://127.0.0.1:20128/v1")}>OmniRoute local</Button>
            <Button size="sm" onClick={() => changeUrl("http://localhost:11434/v1")}>Ollama local</Button>
            <Button size="sm" onClick={() => changeUrl("")}>NVIDIA padrão</Button>
          </div>}
          <label className="block">Endereço da API
            <input className={field} type="url" autoComplete="off" spellCheck={false} required={image} maxLength={400}
              placeholder={image ? "https://exemplo.com/v1/images/generations" : "Em branco para NVIDIA"}
              value={url} onChange={e => changeUrl(e.target.value)} />
          </label>
          {image && <label className="block">Modelo de imagem (opcional)
            <input className={field} maxLength={160} value={model} onChange={e => setModel(e.target.value)} />
          </label>}
          <div>
            <label htmlFor="api-secret">{hasKey ? "Nova chave secreta" : "Chave secreta"}</label>
            <div className="relative">
              <input id="api-secret" type={visible ? "text" : "password"} className={field + " pr-12"}
                autoComplete="new-password" spellCheck={false} value={secret} maxLength={400}
                aria-describedby="secret-help" onChange={e => setSecret(e.target.value)} />
              <button type="button" className="absolute bottom-0 right-0 grid size-11 place-items-center"
                aria-label={visible ? "Ocultar chave secreta" : "Mostrar chave secreta"} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p id="secret-help" className={"mt-2 " + muted}>{secret ? "A nova chave será usada apenas nesta conexão." : hasKey ? changing
              ? "Ao trocar de servidor, a chave anterior será removida. Informe a chave do novo servidor se necessário."
              : "Deixe em branco para manter a chave salva." : "Opcional se o servidor aceitar acesso sem chave."}</p>
          </div>
        </> : <p>{removing ? "O endereço e os modelos serão mantidos. Para revogar a chave, acesse também o provedor."
          : "O endereço personalizado e a chave serão removidos. O Caderno voltará a usar a configuração padrão."}</p>}
        {error && <p role="alert" className="text-[var(--role-urgent)]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => { clear(); close(); }}>Cancelar</Button>
          <Button type="submit" disabled={busy} variant="primary">{busy ? "Salvando…" : editing ? "Salvar conexão" : removing ? "Confirmar remoção" : "Restaurar padrão"}</Button>
        </div>
      </form>
    </Modal>}
  </>;
}
