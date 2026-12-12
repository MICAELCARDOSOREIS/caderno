"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowUp, Mic, Plus } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DEFAULT_TODAY_ISO } from "@/shared/lib/seed";
import type { ChatMessage } from "@/shared/types/domain";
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
  } = useCaderno();

  const [selectedId, setSelectedId] = useState<string>(
    () => state.conversations[0]?.id ?? ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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

  const handleNewConversation = () => {
    const newId = createConversation("Nova conversa");
    setSelectedId(newId);
    setDraft("");
    inputRef.current?.focus();
  };

  const sendMessageText = (rawText: string) => {
    const content = rawText.trim();
    if (!content) return;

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

    const reply = generateAssistantReply(content);
    addChatMessage(targetId, reply);
    setDraft("");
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
      date: DEFAULT_TODAY_ISO,
      time: suggestedTask.time,
    });
    markSuggestionApplied(conversationId, messageId);
  };

  return (
    <AppShell hideTopbar={true}>
      <div className="-mx-6 -mt-2 -mb-12 flex min-h-screen flex-col md:-mx-10 md:h-screen md:flex-row md:overflow-hidden">
        <ConversationSidebar
          conversations={filteredConversations}
          activeConversationId={activeConversation?.id ?? ""}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectConversation={(id) => setSelectedId(id)}
          onNewConversation={handleNewConversation}
        />

        {/* Área principal de chat */}
        <section
          aria-label="Área de chat"
          className="flex min-w-0 flex-1 flex-col bg-[var(--surface-dark-bg)]"
        >
          <ChatMessageList
            conversation={activeConversation}
            onApplySuggestion={handleApplySuggestion}
            onQuickPrompt={(prompt) => sendMessageText(prompt)}
          />

          {/* Rodapé do chat */}
          <div className="px-6 pb-6 pt-2 md:px-12">
            <div className="mx-auto max-w-3xl">
              <p className="mb-2.5 text-center text-xs text-[var(--text-dark-secondary)]">
                Confira as sugestões antes de aplicá-las à sua agenda.
              </p>

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2 focus-within:border-[var(--text-dark-secondary)]"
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
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Mensagem"
                  aria-label="Mensagem"
                  className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => setVoiceActive((prev) => !prev)}
                  aria-pressed={voiceActive}
                  aria-label="Entrada por voz"
                  title="Entrada por voz"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    voiceActive
                      ? "bg-[var(--surface-dark-elevated)] text-white"
                      : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-white"
                  }`}
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="submit"
                  aria-label="Enviar mensagem"
                  disabled={!draft.trim()}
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
