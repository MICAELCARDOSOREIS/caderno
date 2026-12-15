"use client";

import React, { useState } from "react";
import { Check, PanelLeftClose, Pencil, Pin, Plus, Search, Trash2, X } from "lucide-react";
import type { ChatConversation } from "@/shared/types/domain";

interface ConversationSidebarProps {
  conversations: ChatConversation[];
  activeConversationId: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onNewConversation: () => void;
  onRenameConversation?: (conversationId: string, title: string) => void;
  onTogglePinConversation?: (conversationId: string) => void;
  onDeleteConversation?: (conversationId: string) => void;
  onClose?: () => void;
}

export function ConversationSidebar({
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  onClose,
}: ConversationSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const commitRename = (conversationId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed && onRenameConversation) {
      onRenameConversation(conversationId, trimmed);
    }
    setEditingId(null);
    setEditingTitle("");
  };
  return (
    <aside
      aria-label="Conversas"
      className="flex w-full shrink-0 flex-col border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-sidebar)] p-3 md:h-full md:w-64 md:border-b-0 md:border-r"
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <h1 className="text-base font-semibold tracking-tight">Conversas</h1>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar conversas"
            title="Fechar conversas"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {/* Campo de busca */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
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
            className="w-full rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] py-2 pl-10 pr-8 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar pesquisa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      <button
        type="button"
        onClick={onNewConversation}
        className="mt-2 flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--text-dark-primary)] px-3 text-sm font-medium text-[var(--text-light-primary)] transition-opacity hover:opacity-90 cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Nova conversa</span>
      </button>
      {/* Seção Recentes */}
      <p className="mt-6 hidden px-1 text-xs md:block font-medium text-[var(--text-dark-secondary)]">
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
            const firstPrompt = conversation.title === "Nova conversa"
              ? conversation.messages.find(message => message.sender === "user")?.content.trim()
              : undefined;
            const title = firstPrompt?.split("\n")[0].slice(0, 80) || conversation.title;
            const isEditing = editingId === conversation.id;
            return (
              <li key={conversation.id} className="group relative flex w-48 shrink-0 items-center gap-1 md:w-full">
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitRename(conversation.id);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-2 py-1.5"
                  >
                    <input
                      type="text"
                      autoFocus
                      maxLength={80}
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setEditingTitle("");
                        }
                      }}
                      aria-label="Novo título da conversa"
                      className="min-w-0 flex-1 bg-transparent text-xs text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Salvar título"
                      className="grid h-6 w-6 shrink-0 place-items-center rounded text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectConversation(conversation.id)}
                      aria-current={active ? "true" : undefined}
                      className={`flex min-w-0 flex-1 flex-col items-start rounded-lg pl-3 pr-20 py-3 text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--surface-dark-elevated)] text-white"
                          : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)]/60 hover:text-[var(--text-dark-primary)]"
                      }`}
                    >
                      <span className="flex w-full items-center gap-1.5 text-sm font-medium text-[var(--text-dark-primary)]">
                        {conversation.pinned && (
                          <Pin className="h-3 w-3 shrink-0 text-[var(--text-dark-secondary)]" aria-label="Fixada" />
                        )}
                        <span className="truncate">{title}</span>
                      </span>
                      <span className="mt-0.5 hidden text-xs md:flex md:items-center md:gap-1.5 text-[var(--text-dark-secondary)]">
                        <span>{conversation.dateLabel}</span>
                        {conversation.messages.length > 0 && (
                          <span className="tabular-nums text-[var(--text-dark-muted)]">
                            · {conversation.messages.length}{" "}
                            {conversation.messages.length === 1 ? "msg" : "msgs"}
                          </span>
                        )}
                        {conversation.messages.some(
                          (m) =>
                            m.suggestedTask?.applied ||
                            m.proposals?.some((p) => p.status === "applied")
                        ) && (
                          <span
                            title="Contém ações aplicadas"
                            className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--text-dark-primary)]"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                    <div className="absolute right-1 flex items-center gap-0.5">
                      {onTogglePinConversation ? (
                        <button
                          type="button"
                          onClick={() => onTogglePinConversation(conversation.id)}
                          aria-label={
                            conversation.pinned
                              ? `Desafixar conversa ${title}`
                              : `Fixar conversa ${title}`
                          }
                          title={conversation.pinned ? "Desafixar conversa" : "Fixar no topo"}
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-colors hover:bg-[var(--surface-dark-card)] hover:text-white focus-visible:text-white cursor-pointer ${
                            conversation.pinned
                              ? "text-white"
                              : "text-[var(--text-dark-muted)] md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                      {onRenameConversation ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(conversation.id);
                            setEditingTitle(title);
                          }}
                          aria-label={`Renomear conversa ${title}`}
                          title="Renomear conversa"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-card)] hover:text-white focus-visible:text-white cursor-pointer md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                      {onDeleteConversation ? (
                        <button
                          type="button"
                          onClick={() => onDeleteConversation(conversation.id)}
                          aria-label={`Apagar conversa ${title}`}
                          title="Apagar conversa"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-card)] hover:text-[var(--role-urgent)] focus-visible:text-[var(--role-urgent)] cursor-pointer md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </>
                )}
              </li>
            );
          })
        )}
      </ul>
    </aside>
  );
}
