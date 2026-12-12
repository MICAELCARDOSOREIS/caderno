"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, FileText, History, Link2, PanelLeftOpen, Paperclip, X } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getActionMeta } from "@/shared/lib/assistant-actions";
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
  const router = useRouter();
  const {
    state,
    addChatMessage,
    createConversation,
    deleteConversation,
    addTask,
    markSuggestionApplied,
    applyProposal,
    dismissProposal,
    triggerActionCue,
  } = useCaderno();

  const [selectedId, setSelectedId] = useState<string>(
    () => state.conversations[0]?.id ?? ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [attachments, setAttachments] = useState<
    { id: string; kind: "file" | "link"; label: string; content: string }[]
  >([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [model, setModel] = useState("default");
  const [customModels, setCustomModels] = useState<{ id: string; label: string; modelId: string }[]>([]);
  const [includeDay, setIncludeDay] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  const [pendingByConversation, setPendingByConversation] = useState<Record<string, number>>({});
  const inputRef = useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (!draft && inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  }, [draft]);

  React.useEffect(() => {
    try {
      const prefill = sessionStorage.getItem("caderno-chat-prefill");
      if (prefill) {
        setDraft(prefill.slice(0, 2000));
        sessionStorage.removeItem("caderno-chat-prefill");
      }
    } catch { /* Preferência opcional */ }
  }, []);

  React.useEffect(() => {
    if (process.env.NODE_ENV === "test" || !state.user.authenticated) return;
    fetch("/api/ai-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.models)) setCustomModels(data.models);
      })
      .catch(() => {});
  }, [state.user.authenticated]);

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

  const handleDeleteConversation = (id: string) => {
    deleteConversation(id);
    if (selectedId === id) {
      const next = state.conversations.find((c) => c.id !== id);
      setSelectedId(next?.id ?? "");
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files?.length) return;
    const added: { id: string; kind: "file" | "link"; label: string; content: string }[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      let text = "";
      if (file.type.startsWith("text/") || /\.(md|txt|csv|json|js|ts|tsx|py|html|css|log)$/i.test(file.name)) {
        text = (await file.text()).slice(0, 1200).trim();
      }
      added.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: "file",
        label: file.name,
        content: text
          ? `[Arquivo: ${file.name}]\n${text}`
          : `[Arquivo: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)]`,
      });
    }
    setAttachments((prev) => [...prev, ...added].slice(0, 5));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddLink = () => {
    const raw = linkDraft.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setAttachments((prev) => [
      ...prev,
      {
        id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: "link" as const,
        label: normalized,
        content: `[Link: ${normalized}]`,
      },
    ].slice(0, 5));
    setLinkDraft("");
    setLinkOpen(false);
  };

  const sendMessageText = async (rawText: string) => {
    const attachmentBlock = attachments.map((a) => a.content).join("\n");
    const combined = [rawText.trim(), attachmentBlock].filter(Boolean).join("\n\n");
    const content = combined.slice(0, 2000);
    if (!content) return;
    if (blocked) {
      setDraft(rawText.trim());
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
    setAttachments([]);
    setLinkOpen(false);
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
        signal: AbortSignal.timeout(50000),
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
    triggerActionCue({
      label: `Tarefa criada · ${suggestedTask.time}`,
      detail: suggestedTask.title,
      role: suggestedTask.category,
      color: suggestedTask.category === "personal" ? "var(--role-personal)" : "var(--role-work)",
      route: "/agenda",
      routeLabel: "Agenda",
    });
  };

  const handleApplyProposal = (
    conversationId: string,
    messageId: string,
    index: number,
    navigateAfter = false
  ) => {
    const conv = state.conversations.find((c) => c.id === conversationId);
    const proposal = conv?.messages.find((m) => m.id === messageId)?.proposals?.[index];
    applyProposal(conversationId, messageId, index);
    if (proposal) {
      const meta = getActionMeta(proposal.action);
      triggerActionCue({
        label: meta.label,
        detail: meta.title,
        role: meta.role,
        color: meta.color,
        route: meta.route,
        routeLabel: meta.routeLabel,
      });
      if (navigateAfter) router.push(meta.route);
    }
  };

  return (
    <AppShell hideTopbar breadcrumb="Chat IA" primaryAction={
      <button className="relative flex items-center gap-1 rounded-full border border-white/15 px-3 py-2 text-sm md:hidden"
        aria-expanded={historyOpen} aria-controls="conversations" onClick={() => setHistoryOpen(!historyOpen)}>
        <History size={16} /> Histórico
      </button>
    }>
      <div className="-mx-6 -mt-2 -mb-12 flex h-[calc(100dvh-4rem)] min-h-[20rem] flex-col overflow-hidden md:-mx-10 md:flex-row lg:h-dvh">
        <div id="conversations" className={`${historyOpen ? "block" : "hidden"} ${desktopOpen ? "md:block" : "md:hidden"} max-h-[40dvh] overflow-y-auto md:max-h-none md:h-full md:shrink-0`}>
        <ConversationSidebar
          conversations={filteredConversations}
          activeConversationId={activeConversation?.id ?? ""}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectConversation={(id) => { setSelectedId(id); setHistoryOpen(false); }}
          onNewConversation={handleNewConversation}
          onDeleteConversation={handleDeleteConversation}
          onClose={() => { setHistoryOpen(false); setDesktopOpen(false); }}
        />
        </div>

        {/* Área principal de chat */}
        <section
          aria-label="Área de chat"
          className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--surface-dark-bg)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] px-3 py-2.5 text-xs sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              {!desktopOpen && (
                <button
                  type="button"
                  onClick={() => setDesktopOpen(true)}
                  aria-label="Abrir conversas"
                  className="hidden min-h-9 items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-white md:inline-flex cursor-pointer"
                >
                  <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Conversas</span>
                </button>
              )}
              <select aria-label="Modelo do Chat" value={model}
                onChange={event => {
                  setModel(event.target.value);
                  setIncludeDay(false);
                }}
                className="min-h-9 min-w-0 max-w-full rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs sm:text-sm">
                <option value="default">Padrão do servidor</option>
                {Object.entries(chatModels).map(([key, item]) => <option value={key} key={key}>{item.label}</option>)}
                {customModels.length > 0 && (
                  <optgroup label="Meus modelos">
                    {customModels.map((item) => (
                      <option value={`custom:${item.id}`} key={item.id}>{item.label}</option>
                    ))}
                  </optgroup>
                )}
                <option value="local">Modo local</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {model !== "local" && <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs text-[var(--text-dark-primary)]">
                <input type="checkbox" checked={includeDay}
                  onChange={event => setIncludeDay(event.target.checked)} className="size-3.5 accent-white" />
                <span>Usar meu dia</span>
              </label>}
              <span
                title={model === "local" ? "Regras locais para sugestões de agenda. Sem uso da cota." : `Limite compartilhado de ${chatLimit} pedidos/min`}
                className="tabular-nums rounded-full border border-[var(--surface-dark-border)] px-2.5 py-1 text-[11px] text-[var(--text-dark-secondary)]"
              >
                {model === "local" ? "Modo local" : remaining !== null ? `Restavam ${remaining}/${chatLimit}` : `${chatLimit}/min`}
              </span>
            </div>
            {includeDay && (
              <p className="w-full text-[11px] text-[var(--text-dark-secondary)]">
                Envia à NVIDIA tarefas de hoje, hábitos, metas ativas e foco.
              </p>
            )}
          </div>
          <ChatMessageList
            conversation={activeConversation}
            pending={pending}
            onApplySuggestion={handleApplySuggestion}
            onApplyProposal={(convId, msgId, index) => handleApplyProposal(convId, msgId, index, false)}
            onApplyAndOpenProposal={(convId, msgId, index) => handleApplyProposal(convId, msgId, index, true)}
            onDismissProposal={dismissProposal}
            onQuickPrompt={(prompt) => sendMessageText(prompt)}
            onReusePrompt={(text) => {
              setDraft(text);
              inputRef.current?.focus();
            }}
          />

          {/* Rodapé do chat */}
          <div className="px-3 pb-3 pt-2 md:px-8 md:pb-6">
            <div className="mx-auto max-w-3xl">
              <p role="status" className="mb-2 text-center text-xs text-[var(--text-dark-secondary)]">
                {pending
                  ? "Preparando resposta…"
                  : blocked
                    ? `Tente novamente em ${wait}s ou use o modo local.`
                    : model === "local"
                      ? "Sem envio à NVIDIA · Confira as sugestões antes de aplicar."
                      : "IA ativa (envia até 6 mensagens anteriores) · Confira antes de aplicar."}
              </p>

              {attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1 text-xs text-[var(--text-dark-primary)]"
                    >
                      {att.kind === "link" ? (
                        <Link2 className="h-3 w-3 shrink-0 text-[var(--role-work)]" aria-hidden="true" />
                      ) : (
                        <FileText className="h-3 w-3 shrink-0 text-[var(--role-personal)]" aria-hidden="true" />
                      )}
                      <span className="truncate max-w-[14rem]">{att.label}</span>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((item) => item.id !== att.id))}
                        aria-label={`Remover anexo ${att.label}`}
                        className="rounded-full p-0.5 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {linkOpen && (
                <div className="mb-2 flex items-center gap-2 rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2">
                  <Link2 className="h-4 w-4 shrink-0 text-[var(--role-work)]" aria-hidden="true" />
                  <input
                    type="url"
                    value={linkDraft}
                    onChange={(e) => setLinkDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    placeholder="Cole um link (https://...)"
                    aria-label="URL do link"
                    className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="rounded-full bg-[var(--surface-dark-elevated)] px-3 py-1 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
                  >
                    Adicionar
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLinkOpen(false); setLinkDraft(""); }}
                    aria-label="Cancelar link"
                    className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.log,.pdf"
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="sr-only"
                aria-label="Selecionar arquivos"
              />

              <form
                onSubmit={handleSubmit}
                className="relative flex items-end gap-1 rounded-3xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2 focus-within:border-[var(--text-dark-secondary)]"
              >
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Anexar arquivo"
                  title="Anexar arquivo"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setLinkOpen((open) => !open)}
                  aria-label="Anexar link"
                  title="Anexar link"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                </button>

                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={2000}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 144)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Mensagem (Shift+Enter para quebrar linha)"
                  aria-label="Mensagem"
                  className="max-h-36 min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                />

                <Dictation key={activeConversation?.id} append={text => {
                  setDraft(current => [current, text].filter(Boolean).join(" ").slice(0, 2000));
                  inputRef.current?.focus();
                }} />

                <button
                  type="submit"
                  aria-label="Enviar mensagem"
                  disabled={blocked || (!draft.trim() && attachments.length === 0)}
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
