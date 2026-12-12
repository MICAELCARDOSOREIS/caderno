"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowUp, History, Plus } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { ChatMessage } from "@/shared/types/domain";
import { chatLimit, chatModels } from "@/shared/lib/chat-models";
import { Dictation } from "./Dictation";
import { ChatMessageList } from "./ChatMessageList";
import { ConversationSidebar } from "./ConversationSidebar";
import { generateAssistantReply } from "./generateAssistantReply";

function formatNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
}

export function ChatView() {
  const {
    state,
    addChatMessage,
    createConversation,
    addTask,
    markSuggestionApplied,
    applyProposal,
    dismissProposal,
  } = useCaderno();

  const [selectedId, setSelectedId] = useState<string>(
    () => state.conversations[0]?.id ?? ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [model, setModel] = useState("default");
  const [includeDay, setIncludeDay] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  const [pendingByConversation, setPendingByConversation] = useState<Record<string, number>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  React.useEffect(() => {
    if (remaining === null) return;
    const timer = window.setTimeout(() => setRemaining(null), 60000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const blocked = wait > 0 && model !== "local";
  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return state.conversations;
    return state.conversations.filter(
      (conv) =>
        conv.title.toLowerCase().includes(query) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(query))
    );
  }, [state.conversations, searchQuery]);

  const activeConversation = useMemo(() => {
    return (
      state.conversations.find((c) => c.id === selectedId) ??
      state.conversations[0]
    );
  }, [state.conversations, selectedId]);

  const pending = (pendingByConversation[activeConversation?.id ?? ""] ?? 0) > 0;

  const handleNewConversation = () => {
    setHistoryOpen(false);
    const newId = createConversation("Nova conversa");
    setSelectedId(newId);
    setDraft("");
    inputRef.current?.focus();
  };

  const sendMessageText = async (rawText: string) => {
    const content = rawText.trim();
    if (!content) return;
    if (blocked) {
      setDraft(content);
      return;
    }

    let targetId = activeConversation?.id;
    if (!targetId) {
      targetId = createConversation(content.slice(0, 32));
      setSelectedId(targetId);
    }

    addChatMessage(targetId, {
      sender: "user",
      content,
      timestamp: formatNowTime(),
    });

    setDraft("");
    setPendingByConversation((prev) => ({
      ...prev,
      [targetId]: (prev[targetId] ?? 0) + 1,
    }));
    const history = (activeConversation?.messages ?? []).slice(-6).map(m => ({
      role: m.sender, content: m.content.slice(0, 2000),
    }));
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Caderno-Model": model,
          ...(includeDay && model !== "local" ? { "X-Caderno-Context": "today" } : {}),
        },
        body: JSON.stringify([...history, { role: "user", content }]),
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 429) {
        setWait(Number(response.headers.get("Retry-After")) || 60);
        setRemaining(null);
        addChatMessage(targetId, {
          sender: "assistant", timestamp: formatNowTime(),
          content: "Limite temporário atingido. Aguarde para reenviar ou escolha o modo local.",
        });
        setDraft(current => current || content);
        return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      if (data.local) {
        const reply = generateAssistantReply(content);
        addChatMessage(targetId, { ...reply, content: "Modo local · " + reply.content });
      } else {
        addChatMessage(targetId, {
          sender: "assistant", content: data.content,
          suggestedTask: data.suggestedTask,
          proposals: data.proposals,
          timestamp: formatNowTime(),
        });
      }
    } catch {
      addChatMessage(targetId, {
        sender: "assistant", timestamp: formatNowTime(),
        content: "Não foi possível consultar a IA. Verifique sua sessão e tente novamente em instantes.",
      });
    } finally {
      setPendingByConversation((prev) => {
        const nextCount = Math.max(0, (prev[targetId] ?? 1) - 1);
        if (nextCount === 0) {
          const rest = { ...prev };
          delete rest[targetId];
          return rest;
        }
        return { ...prev, [targetId]: nextCount };
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageText(draft);
  };

  const handleApplySuggestion = (
    conversationId: string,
    messageId: string,
    suggestedTask: NonNullable<ChatMessage["suggestedTask"]>
  ) => {
    addTask({
      title: suggestedTask.title,
      subtitle: suggestedTask.subtitle,
      category: suggestedTask.category,
      date: getTodayISO(),
      time: suggestedTask.time,
    });
    markSuggestionApplied(conversationId, messageId);
  };

  return (
    <AppShell hideTopbar breadcrumb="Chat IA" primaryAction={
      <button className="relative flex items-center gap-1 rounded-full border border-white/15 px-3 py-2 text-sm md:hidden"
        aria-expanded={historyOpen} aria-controls="conversations" onClick={() => setHistoryOpen(!historyOpen)}>
        <History size={16} /> Histórico
      </button>
    }>
      <div className="-mx-6 -mt-2 -mb-12 flex h-[calc(100dvh-4rem)] min-h-[20rem] flex-col overflow-hidden md:-mx-10 md:flex-row lg:h-dvh">
        <div id="conversations" className={`${historyOpen ? "block" : "hidden"} max-h-[40dvh] overflow-y-auto md:block md:max-h-none md:h-full md:shrink-0`}>
        <ConversationSidebar
          conversations={filteredConversations}
          activeConversationId={activeConversation?.id ?? ""}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectConversation={(id) => { setSelectedId(id); setHistoryOpen(false); }}
          onNewConversation={handleNewConversation}
        />
        </div>

        {/* Área principal de chat */}
        <section
          aria-label="Área de chat"
          className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--surface-dark-bg)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] px-3 py-2 text-xs sm:px-6">
            <select aria-label="Modelo do Chat" value={model}
              onChange={event => {
                setModel(event.target.value);
                setIncludeDay(false);
              }}
              className="min-h-10 min-w-0 max-w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2 text-sm">
              <option value="default">Padrão do servidor</option>
              {Object.entries(chatModels).map(([key, item]) => <option value={key} key={key}>{item.label}</option>)}
              <option value="local">Modo local</option>
            </select>
            {model !== "local" && <label className="flex min-h-9 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={includeDay}
                onChange={event => setIncludeDay(event.target.checked)} className="size-4 accent-white" />
              Usar meu dia
            </label>}
            <p className="w-full text-[var(--text-dark-secondary)]">
              {model === "local" ? "Regras locais para sugestões de agenda. Sem uso da cota." :
                `Limite compartilhado de ${chatLimit} pedidos/min${remaining !== null ? " · Restavam " + remaining + " após o envio" : ""}`}
              {includeDay && " · Envia à NVIDIA tarefas de hoje, hábitos, metas ativas e foco."}
            </p>
          </div>
          <ChatMessageList
            conversation={activeConversation}
            pending={pending}
            onApplySuggestion={handleApplySuggestion}
            onApplyProposal={applyProposal}
            onDismissProposal={dismissProposal}
            onQuickPrompt={(prompt) => sendMessageText(prompt)}
          />

          {/* Rodapé do chat */}
          <div className="px-3 pb-3 pt-2 md:px-8 md:pb-6">
            <div className="mx-auto max-w-3xl">
              <p className="mb-2.5 hidden sm:block text-center text-xs text-[var(--text-dark-secondary)]">
                Confira as sugestões antes de aplicá-las à sua agenda.
              </p>

              <p role="status" className="mb-2 text-center text-xs text-[var(--text-dark-secondary)]">
                {pending ? "Preparando resposta…" : blocked ? `Tente novamente em ${wait}s ou use o modo local.` :
                  model === "local" ? "Sem envio à NVIDIA." : "Com IA ativa, a mensagem e até 6 anteriores vão para a NVIDIA."}
              </p>
              <form
                onSubmit={handleSubmit}
                className="relative flex items-center gap-1 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2 focus-within:border-[var(--text-dark-secondary)]"
              >
                <button
                  type="button"
                  onClick={handleNewConversation}
                  aria-label="Iniciar nova conversa"
                  title="Nova conversa"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>

                <input
                  ref={inputRef}
                  type="text"
                  maxLength={2000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Mensagem"
                  aria-label="Mensagem"
                  className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                />

                <Dictation key={activeConversation?.id} append={text => {
                  setDraft(current => [current, text].filter(Boolean).join(" ").slice(0, 2000));
                  inputRef.current?.focus();
                }} />

                <button
                  type="submit"
                  aria-label="Enviar mensagem"
                  disabled={blocked || !draft.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
