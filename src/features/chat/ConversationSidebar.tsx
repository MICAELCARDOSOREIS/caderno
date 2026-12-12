"use client";

import React from "react";
import { Plus, Search } from "lucide-react";
import type { ChatConversation } from "@/shared/types/domain";

interface ConversationSidebarProps {
  conversations: ChatConversation[];
  activeConversationId: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onNewConversation: () => void;
}

export function ConversationSidebar({
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onNewConversation,
}: ConversationSidebarProps) {
  return (
    <aside
      aria-label="Conversas"
      className="flex w-full shrink-0 flex-col border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 md:h-full md:w-72 md:border-b-0 md:border-r"
    >
      {/* Campo de busca */}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dark-secondary)]"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Pesquisar"
          aria-label="Pesquisar conversas"
          className="w-full rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] py-2 pl-10 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
        />
      </div>

      {/* Cabeçalho Conversas + Nova conversa */}
      <div className="mt-2 flex items-center md:mt-5 justify-between px-1">
        <h1 className="text-sm font-semibold text-[var(--text-dark-primary)]">
          Conversas
        </h1>
        <button
          type="button"
          onClick={onNewConversation}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Nova conversa</span>
        </button>
      </div>

      {/* Seção Recentes */}
      <p className="mt-4 hidden px-1 text-xs md:block font-medium text-[var(--text-dark-secondary)]">
        Recentes
      </p>

      <ul
        role="list"
        aria-label="Conversas recentes"
        className="mt-2 flex gap-1 overflow-x-auto md:flex-1 md:flex-col md:overflow-y-auto"
      >
        {conversations.length === 0 ? (
          <li className="px-2 py-4 text-xs text-[var(--text-dark-muted)]">
            Nenhuma conversa encontrada.
          </li>
        ) : (
          conversations.map((conversation) => {
            const active = conversation.id === activeConversationId;
            return (
              <li key={conversation.id} className="w-44 shrink-0 md:w-full">
                <button
                  type="button"
                  onClick={() => onSelectConversation(conversation.id)}
                  aria-current={active ? "true" : undefined}
                  className={`flex w-full flex-col items-start rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--surface-dark-elevated)] text-white"
                      : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)]/60 hover:text-[var(--text-dark-primary)]"
                  }`}
                >
                  <span className="w-full truncate text-sm font-medium text-[var(--text-dark-primary)]">
                    {conversation.title}
                  </span>
                  <span className="mt-0.5 hidden text-xs md:block text-[var(--text-dark-secondary)]">
                    {conversation.dateLabel}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </aside>
  );
}
