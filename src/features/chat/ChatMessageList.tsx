"use client";

import React from "react";
import { CalendarPlus, Check, X } from "lucide-react";
import { Badge, Button } from "@/shared/ui";
import { getCategoryLabel } from "@/shared/lib/caderno-store";
import { describeAction } from "@/shared/lib/assistant-actions";
import type { ChatConversation, ChatMessage } from "@/shared/types/domain";

interface ChatMessageListProps {
  conversation: ChatConversation | undefined;
  pending?: boolean;
  onApplySuggestion: (
    conversationId: string,
    messageId: string,
    suggestedTask: NonNullable<ChatMessage["suggestedTask"]>
  ) => void;
  onApplyProposal?: (conversationId: string, messageId: string, index: number) => void;
  onDismissProposal?: (conversationId: string, messageId: string, index: number) => void;
  onQuickPrompt: (prompt: string) => void;
}

const QUICK_PROMPTS = [
  "Organizar minha tarde com blocos de foco",
  "Agendar revisão da proposta às 16:00",
  "Reservar 20 min para leitura às 19:00",
];

export function ChatMessageList({
  conversation,
  pending = false,
  onApplySuggestion,
  onApplyProposal,
  onDismissProposal,
  onQuickPrompt,
}: ChatMessageListProps) {
  const log = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [conversation?.id, conversation?.messages.length, pending]);

  if (!conversation || conversation.messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center overflow-y-auto px-6 py-4 text-center">
        <div className="my-auto max-w-md space-y-4">
          <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
            {conversation ? conversation.title : "Nova conversa"}
          </h2>
          <p className="text-sm text-[var(--text-dark-secondary)]">
            Peça ajuda para organizar seu dia, encaixar compromissos ou criar
            blocos de foco. Você revisa qualquer sugestão antes de aplicar à
            sua agenda.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onQuickPrompt(prompt)}
                className="rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3.5 py-1.5 text-xs text-[var(--text-dark-secondary)] transition-colors hover:border-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={log}
      role="log" tabIndex={0}
      aria-label="Histórico de mensagens"
      className="flex-1 overflow-y-auto px-4 py-4 md:px-8 md:py-8"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        {conversation.messages.map((message) => {
          const isUser = message.sender === "user";
          return (
            <div
              key={message.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed md:max-w-[75%] ${
                  isUser
                    ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                    : "border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] text-[var(--text-dark-primary)]"
                }`}
              >
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.content}</p>

                {message.suggestedTask ? (
                  <div className="mt-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge role={message.suggestedTask.category}>
                        {getCategoryLabel(message.suggestedTask.category)}
                      </Badge>
                      <span className="tabular-nums text-xs font-medium text-[var(--text-dark-secondary)]">
                        {message.suggestedTask.time}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-[var(--text-dark-primary)]">
                      {message.suggestedTask.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
                      {message.suggestedTask.subtitle}
                    </p>

                    <div className="mt-3">
                      {message.suggestedTask.applied ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled
                          className="gap-1.5 opacity-80"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Aplicado à Agenda</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            onApplySuggestion(
                              conversation.id,
                              message.id,
                              message.suggestedTask!
                            )
                          }
                          className="gap-1.5"
                        >
                          <CalendarPlus
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Aplicar à Agenda</span>
                        </Button>
                      )}
                    </div>
                  </div>
                ) : null}

                {message.proposals?.length ? (
                  <div className="mt-3 space-y-2">
                    {message.proposals.map((proposal, index) => (
                      <div
                        key={index}
                        className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3"
                      >
                        <p className="text-xs font-medium text-[var(--text-dark-primary)]">
                          {describeAction(proposal.action)}
                        </p>
                        {proposal.error ? (
                          <p role="alert" className="mt-1.5 text-xs text-[var(--role-urgent)]">
                            {proposal.error}
                          </p>
                        ) : null}
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {proposal.status === "applied" ? (
                            <Button type="button" variant="secondary" size="sm" disabled className="gap-1.5 opacity-80">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Aplicado</span>
                            </Button>
                          ) : proposal.status === "dismissed" ? (
                            <span className="text-xs text-[var(--text-dark-secondary)]">Descartado</span>
                          ) : (
                            <>
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => onApplyProposal?.(conversation.id, message.id, index)}
                                className="gap-1.5"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Aplicar</span>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => onDismissProposal?.(conversation.id, message.id, index)}
                                className="gap-1.5"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Descartar</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <span className="tabular-nums mt-1.5 px-1 text-xs text-[var(--text-dark-secondary)]">
                {message.timestamp}
              </span>
            </div>
          );
        })}

        {pending ? (
          <div
            className="flex flex-col items-start"
            aria-live="polite"
            aria-label="Assistente pensando"
          >
            <div className="max-w-[85%] rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-4 py-3 text-sm text-[var(--text-dark-secondary)] md:max-w-[75%]">
              <div className="flex items-center gap-2">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--text-dark-secondary)]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--text-dark-secondary)] [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--text-dark-secondary)] [animation-delay:300ms]" />
                </span>
                <span>Pensando…</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
