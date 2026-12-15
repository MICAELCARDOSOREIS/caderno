"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { effectiveModel, getSavedChatModel, saveChatModel } from "@/shared/lib/chat-models";
import type { LibraryItem } from "@/shared/types/domain";
import s from "./board.module.css";

export type BoardAiAction = "mindmap" | "mermaid" | "summary" | "cluster";

export type BoardAiResult =
  | { kind: "mindmap"; title: string; branches: { title: string; items: string[] }[] }
  | { kind: "mermaid"; title: string; code: string }
  | { kind: "summary"; title: string; content: string }
  | { kind: "cluster"; groups: { title: string; itemIds: string[] }[] };

type Props = {
  boardTitle: string;
  selectedItems: LibraryItem[];
  onApply: (result: BoardAiResult) => void;
  onClose: () => void;
};

const ACTIONS: { id: BoardAiAction; label: string; hint: string; needsSelection?: boolean }[] = [
  { id: "mindmap", label: "Gerar mapa mental", hint: "Cria ramos estruturados a partir de um tema." },
  { id: "mermaid", label: "Gerar fluxograma", hint: "Cria um diagrama Mermaid editável." },
  {
    id: "summary",
    label: "Resumir seleção",
    hint: "Sintetiza os itens selecionados em uma nota.",
    needsSelection: true,
  },
  {
    id: "cluster",
    label: "Agrupar seleção",
    hint: "Organiza itens selecionados em grupos temáticos.",
    needsSelection: true,
  },
];

function buildLocalResult(
  action: BoardAiAction,
  prompt: string,
  selected: LibraryItem[],
  boardTitle: string,
): BoardAiResult {
  const topic = prompt.trim() || boardTitle || "Tema principal";

  if (action === "mindmap") {
    const parts = topic
      .split(/[,;\n]+/)
      .map(p => p.trim())
      .filter(Boolean);
    const rootTitle = parts[0] || "Tema";
    const extras =
      parts.length > 1
        ? parts.slice(1, 5).map(p => ({ title: p.slice(0, 36), items: [] }))
        : [
            { title: "Contexto", items: ["Objetivo central", "Restrições"] },
            { title: "Ideias-chave", items: ["Hipóteses", "Referências"] },
            { title: "Próximos passos", items: ["Ação imediata", "Revisão"] },
          ];
    return {
      kind: "mindmap",
      title: rootTitle.slice(0, 48),
      branches: [{ title: rootTitle.slice(0, 36), items: [] }, ...extras],
    };
  }

  if (action === "mermaid") {
    const clean = topic.replace(/[\[\]\{\}\(\)]/g, "").slice(0, 28) || "Início";
    return {
      kind: "mermaid",
      title: `Fluxo · ${clean}`,
      code: `flowchart LR\n  A[${clean}] --> B{Validar escopo}\n  B -->|Aprovado| C(Executar)\n  B -->|Ajustar| D[Refinar]\n  C --> E((Concluir))`,
    };
  }

  if (action === "summary") {
    const lines = selected.map(
      i => `• ${i.title}${i.content ? ` — ${i.content.replace(/\s+/g, " ").slice(0, 90)}` : ""}`,
    );
    return {
      kind: "summary",
      title: `Resumo (${selected.length} ${selected.length === 1 ? "item" : "itens"})`,
      content: lines.join("\n"),
    };
  }

  // Agrupamento local por papel semântico / tipo
  const toneLabels: Record<string, string> = {
    focus: "Prioridade e Foco",
    work: "Trabalho e Execução",
    personal: "Pessoal e Ideias",
    habit: "Constância e Estudos",
    urgent: "Urgente",
    done: "Referências",
  };
  const buckets = new Map<string, string[]>();
  for (const item of selected) {
    const key = item.mark?.tone ? toneLabels[item.mark.tone] ?? "Geral" : item.type;
    const list = buckets.get(key) ?? [];
    list.push(item.id);
    buckets.set(key, list);
  }
  return {
    kind: "cluster",
    groups: [...buckets.entries()].map(([title, itemIds]) => ({ title, itemIds })),
  };
}

function parseAiTextToResult(action: BoardAiAction, text: string, fallback: BoardAiResult): BoardAiResult {
  if (action === "mermaid") {
    const fence = text.match(/```(?:mermaid)?\s*([\s\S]*?)```/i);
    const code = (fence ? fence[1] : text).trim();
    if (code) return { kind: "mermaid", title: "Fluxograma IA", code };
    return fallback;
  }
  if (action === "mindmap") {
    const lines = text
      .split(/\r?\n/)
      .map(l => l.replace(/^[-*#\d.\s]+/, "").trim())
      .filter(Boolean);
    if (lines.length >= 2) {
      return {
        kind: "mindmap",
        title: lines[0].slice(0, 48),
        branches: lines.slice(0, 6).map(line => ({ title: line.slice(0, 36), items: [] })),
      };
    }
    return fallback;
  }
  if (action === "summary") {
    return { kind: "summary", title: "Resumo IA", content: text.trim() };
  }
  return fallback;
}

export function BoardAiPanel({ boardTitle, selectedItems, onApply, onClose }: Props) {
  const { state } = useCaderno();
  const [action, setAction] = useState<BoardAiAction>("mindmap");
  const [prompt, setPrompt] = useState("");
  const [approvedContext, setApprovedContext] = useState(false);
  const [model, setModel] = useState("local");
  const [customModels, setCustomModels] = useState<{ id: string; label: string; modelId: string }[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<BoardAiResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ai-config", { cache: "no-store", signal: controller.signal })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data?.models) && data.models.length) {
          setCustomModels(data.models);
          const preferred = effectiveModel(getSavedChatModel(state.user.email), data);
          if (preferred) setModel(preferred);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [state.user.email]);

  const currentAction = ACTIONS.find(a => a.id === action)!;
  const needsSelection = Boolean(currentAction.needsSelection);
  const selectionMissing = needsSelection && selectedItems.length === 0;
  const contextBlocked = needsSelection && !approvedContext;

  async function handleGenerate() {
    if (pending || selectionMissing || contextBlocked) return;
    setError("");
    setPending(true);
    const localFallback = buildLocalResult(action, prompt, selectedItems, boardTitle);

    if (model === "local" || action === "cluster") {
      setPreview(localFallback);
      setPending(false);
      return;
    }

    try {
      const contextText = needsSelection
        ? selectedItems
            .map(i => `- ${i.title}${i.content ? `: ${i.content.slice(0, 200)}` : ""}`)
            .join("\n")
        : "";
      const instruction =
        action === "mindmap"
          ? `Gere um mapa mental conciso em lista simples (primeira linha: tema central; demais 3 a 5 linhas: ramos principais) sobre: ${prompt || boardTitle}`
          : action === "mermaid"
            ? `Gere apenas o código Mermaid (flowchart LR) claro e válido sobre: ${prompt || boardTitle}`
            : `Resuma em tópicos objetivos os seguintes itens da grade:\n${contextText}`;

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Caderno-Context": "library",
          "X-Caderno-Model": model,
        },
        body: JSON.stringify([{ role: "user", content: instruction }]),
      });
      if (!response.ok) throw new Error("Falha ao consultar modelo externo.");
      const data = (await response.json()) as { content?: string };
      if (!data.content?.trim()) throw new Error("Resposta vazia da IA.");
      setPreview(parseAiTextToResult(action, data.content, localFallback));
    } catch {
      setPreview(localFallback);
      setError("Modelo externo indisponível; prévia gerada no modo local.");
    } finally {
      setPending(false);
    }
  }

  return (
    <aside className={s.aiPanel} role="region" aria-label="Assistente IA na grade">
      <div className={s.aiHead}>
        <Sparkles size={15} aria-hidden="true" className={s.aiIcon} />
        <strong>IA na grade</strong>
        <button type="button" aria-label="Fechar assistente IA da grade" onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className={s.aiActions} role="group" aria-label="Tipo de geração">
        {ACTIONS.map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={action === item.id}
            onClick={() => {
              setAction(item.id);
              setPreview(null);
              setError("");
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className={s.aiHint}>{currentAction.hint}</p>

      {!needsSelection && (
        <input
          className={s.aiInput}
          aria-label="Tema para a IA na grade"
          placeholder="Ex.: Planejamento do trimestre, Fluxo de estudo…"
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
        />
      )}

      {needsSelection && (
        <label className={s.aiConsent}>
          <input
            type="checkbox"
            checked={approvedContext}
            onChange={e => setApprovedContext(e.target.checked)}
          />
          <span>
            Autorizo ler os {selectedItems.length} {selectedItems.length === 1 ? "item selecionado" : "itens selecionados"}
          </span>
        </label>
      )}

      <div className={s.aiModelRow}>
        <label htmlFor="board-ai-model">Motor</label>
        <select
          id="board-ai-model"
          value={model}
          onChange={e => {
            setModel(e.target.value);
            if (e.target.value !== "local") saveChatModel(state.user.email, e.target.value);
          }}
        >
          <option value="local">Local (offline, sem envio)</option>
          {customModels.map(m => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {selectionMissing && (
        <p className={s.aiWarn} role="status">
          Selecione ao menos um item na grade (Shift + clique ou área) para esta ação.
        </p>
      )}

      <button
        type="button"
        className={s.aiRunBtn}
        disabled={pending || selectionMissing || contextBlocked}
        onClick={handleGenerate}
      >
        {pending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
        {pending ? "Gerando prévia…" : "Gerar prévia"}
      </button>

      {error && (
        <p className={s.aiWarn} role="status">
          {error}
        </p>
      )}

      {preview && (
        <div className={s.aiPreview}>
          <strong>Prévia pronta</strong>
          {preview.kind === "mindmap" && (
            <p>{preview.title} ({preview.branches.length} ramos)</p>
          )}
          {preview.kind === "mermaid" && <pre>{preview.code}</pre>}
          {preview.kind === "summary" && <pre>{preview.content}</pre>}
          {preview.kind === "cluster" && (
            <p>{preview.groups.map(g => `${g.title} (${g.itemIds.length})`).join(" · ")}</p>
          )}
          <button
            type="button"
            className={s.aiApplyBtn}
            onClick={() => {
              onApply(preview);
              setPreview(null);
            }}
          >
            <Check size={14} aria-hidden="true" /> Inserir na grade
          </button>
        </div>
      )}
    </aside>
  );
}
