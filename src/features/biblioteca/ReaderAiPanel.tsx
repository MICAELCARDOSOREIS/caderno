"use client";
import { useCaderno } from "@/shared/lib/caderno-store";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Send, Sparkles, X } from "lucide-react";
import { effectiveModel, getSavedChatModel, saveChatModel } from "@/shared/lib/chat-models";
import { RichTextContent } from "@/shared/ui";

const QUICK_ACTIONS = [
  {
    label: "Ajeitar tudo",
    instruction:
      "Transforme este texto livre em um documento bem estruturado, corrigindo ortografia e pontuação, dividindo em seções claras com títulos (##) e listas objetivas quando útil, mantendo 100% das ideias originais.",
  },
  {
    label: "Estilo TCC",
    instruction:
      "Reescreva em tom acadêmico/profissional (estilo TCC), com títulos numerados (## 1. Introdução, etc.), parágrafos coesos, correção gramatical e zero clichês.",
  },
  { label: "Melhorar", instruction: "Melhore a clareza, fluidez e gramática do texto mantendo o sentido original." },
  { label: "Resumir", instruction: "Resuma os pontos principais de forma objetiva com tópicos." },
  { label: "Corrigir", instruction: "Corrija ortografia, pontuação e concordância sem alterar o estilo." },
  { label: "Continuar", instruction: "Continue escrevendo a partir do final do texto mantendo o mesmo tom e tema." },
] as const;

interface ReaderAiPanelProps {
  title: string;
  content: string;
  selectedText: string;
  editable: boolean;
  writeDirectly?: boolean;
  autoInstruction?: { id: number; instruction: string } | null;
  onReplaceSelection?: (text: string) => void;
  onReplaceAll?: (text: string) => void;
  onInsert?: (text: string) => void;
  onClose: () => void;
}

export function ReaderAiPanel({
  title,
  content,
  selectedText,
  editable,
  writeDirectly,
  autoInstruction,
  onReplaceSelection,
  onReplaceAll,
  onInsert,
  onClose,
}: ReaderAiPanelProps) {
  const { state } = useCaderno();
  const [prompt, setPrompt] = useState("");
  const [inserted, setInserted] = useState(false);
  const latest = useRef({ content, onInsert });
  useEffect(() => { latest.current = { content, onInsert }; }, [content, onInsert]);
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [model, setModel] = useState("");
  const [customModels, setCustomModels] = useState<{ id: string; label: string; modelId: string }[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const lastAutoId = useRef<number | null>(null);

  useEffect(() => {
    setCustomModels([]);
    setModel("");
    const controller = new AbortController();
    fetch("/api/ai-config", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.models)) {
          setCustomModels(data.models);
          setModel(effectiveModel(getSavedChatModel(state.user.email), data));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [state.user.email]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (model && autoInstruction && autoInstruction.id !== lastAutoId.current) {
      lastAutoId.current = autoInstruction.id;
      void runInstruction(autoInstruction.instruction);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoInstruction, model]);

  const hasSelection = selectedText.trim().length > 0;
  const targetText = (hasSelection ? selectedText : content).slice(0, 18000);

  async function runInstruction(instruction: string, direct = false) {
    const clean = instruction.trim();
    if (!clean || pending || !model) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPending(true);
    setInserted(false);
    setReply("");
    setError("");

    const scopeLabel = hasSelection ? "Trecho selecionado" : "Conteúdo do documento";
    const fullPrompt = [
      `Documento: "${title || "Sem título"}"`,
      `Instrução do editor: ${clean}`,
      "Responda diretamente com o texto solicitado em Markdown limpo, sem introduções ou explicações fora do conteúdo.",
      `${scopeLabel}:\n${targetText || "(vazio)"}`,
    ].join("\n\n");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "X-Caderno-Context": "library",
          "X-Caderno-Model": model,
        },
        body: JSON.stringify([{ role: "user", content: fullPrompt }]),
      });
      if (!response.ok) {
        const waitSec = Number(response.headers.get("Retry-After"));
        throw new Error(
          response.status === 429
            ? waitSec > 0
              ? `Cota atingida. Tente novamente em ${waitSec}s.`
              : "Cota atingida. Tente novamente em instantes."
            : response.status === 502
              ? "O provedor de IA não respondeu (502). Troque o modelo acima ou confira Configurações → Modelos de IA."
              : "Não foi possível consultar a IA. Verifique suas configurações ou tente novamente.",
        );
      }
      const data = (await response.json()) as { content?: string };
      if (controller.signal.aborted) return;
      const result = data.content?.trim();
      if (!result) throw new Error("A IA não retornou conteúdo.");
      if (direct && writeDirectly && editable && !hasSelection && latest.current.onInsert && latest.current.content === content) {
        latest.current.onInsert(result);
        setInserted(true);
      } else {
        setReply(result);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Erro ao consultar a IA.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  async function copyReply() {
    if (!reply) return;
    await navigator.clipboard?.writeText(reply).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <aside
      aria-label="Assistente de IA do editor"
      className="flex min-h-0 max-h-[45dvh] w-full flex-col border-t border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] md:h-full md:max-h-none md:w-[22rem] md:shrink-0 md:border-l md:border-t-0"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles size={16} aria-hidden />
          <h2 className="text-sm font-semibold">Assistente IA</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar Assistente IA"
          className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)]"
        >
          <X size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-sm">
        <label className="block space-y-1 text-xs text-[var(--text-dark-secondary)]">
          <span>Modelo de IA</span>
          <select
            aria-label="Modelo de IA"
            value={model}
            onChange={(e) => {
              const next = e.target.value;
              setModel(next);
              saveChatModel(state.user.email, next);
            }}
            className="w-full cursor-pointer rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-2 text-xs text-[var(--text-dark-primary)]"
          >
            {customModels.length > 0 && (
              <optgroup label="Meus modelos">
                {customModels.map((m) => (
                  <option key={m.id} value={"custom:" + m.id}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            )}
            {!model && <option value="">Nenhum modelo configurado</option>}
          </select>
        </label>

        {!model && <a className="underline" href="/configuracoes#config-api-heading">Configurar meus modelos</a>}
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-dark-secondary)]">
            {hasSelection
              ? `Aplicando sobre trecho selecionado (${selectedText.trim().length} caracteres)`
              : "Aplicando sobre o documento atual"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ACTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={!model || pending}
                onClick={() => void runInstruction(item.instruction)}
                className="cursor-pointer rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)] disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3 text-xs text-[var(--text-dark-primary)]"
          >
            {error}
          </p>
        )}

        {pending && (
          <div role="status" className="flex items-center gap-2 text-xs text-[var(--text-dark-secondary)]">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            Gerando sugestão…
          </div>
        )}

        {inserted && <p role="status">Texto inserido na folha. Use Desfazer para remover.</p>}
        {reply && (
          <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3">
            <div className="max-h-72 overflow-y-auto text-sm">
              <RichTextContent content={reply} />
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-[var(--surface-dark-border)] pt-2.5">
              {editable && hasSelection && onReplaceSelection && (
                <button
                  type="button"
                  onClick={() => onReplaceSelection(reply)}
                  className="cursor-pointer rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-[#111111] hover:opacity-90"
                >
                  Substituir seleção
                </button>
              )}
              {editable && onInsert && (
                <button
                  type="button"
                  onClick={() => onInsert(reply)}
                  className="cursor-pointer rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)]"
                >
                  Inserir no editor
                </button>
              )}
              {editable && !hasSelection && onReplaceAll && (
                <button
                  type="button"
                  onClick={() => onReplaceAll(reply)}
                  className="cursor-pointer rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)]"
                >
                  Substituir tudo
                </button>
              )}
              <button
                type="button"
                onClick={() => void copyReply()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1.5 text-xs hover:bg-[var(--surface-dark-elevated)]"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? "Copiado" : "Copiar"}
              </button>
              <button
                type="button"
                onClick={() => setReply("")}
                className="cursor-pointer rounded-lg px-2 py-1.5 text-xs text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
              >
                Limpar
              </button>
            </div>
          </div>
        )}
      </div>

      <form
        className="border-t border-[var(--surface-dark-border)] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const current = prompt;
          setPrompt("");
          void runInstruction(current, true);
        }}
      >
        {writeDirectly && !hasSelection && <p className="mb-2 text-xs text-[var(--text-dark-secondary)]">O texto gerado será inserido na folha.</p>}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            aria-label="Instrução para a IA"
            placeholder="Peça para editar, resumir, traduzir ou criar…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                const current = prompt;
                if (!model || !current.trim() || pending) return;
                setPrompt("");
                void runInstruction(current, true);
              }
            }}
            className="min-h-[2.5rem] flex-1 resize-none rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)]"
          />
          <button
            type="submit"
            disabled={!model || !prompt.trim() || pending}
            aria-label="Enviar instrução"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white text-[#111111] disabled:cursor-default disabled:opacity-40"
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </aside>
  );
}
