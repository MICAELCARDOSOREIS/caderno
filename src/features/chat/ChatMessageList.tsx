"use client";

import React from "react";
import { ArrowUpRight, BookOpen, Calendar, CalendarPlus, Check, CheckSquare, Flame, FolderPlus, Lightbulb, Target, X } from "lucide-react";
import { Badge, Button } from "@/shared/ui";
import { getCategoryLabel } from "@/shared/lib/caderno-store";
import { getActionMeta, type ActionRole } from "@/shared/lib/assistant-actions";
import type { ChatConversation, ChatMessage } from "@/shared/types/domain";

function ActionIcon({ type }: { type: string }) {
  switch (type) {
    case "focus": return <Flame className="h-3.5 w-3.5" aria-hidden="true" />;
    case "habit":
    case "check": return <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />;
    case "idea":
    case "pin": return <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />;
    case "goal":
    case "advance": return <Target className="h-3.5 w-3.5" aria-hidden="true" />;
    case "material": return <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />;
    case "space":
    case "note": return <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />;
    default: return <Calendar className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

const ROLE_BORDER: Record<ActionRole, string> = {
  focus: "border-[var(--role-focus)]/40",
  work: "border-[var(--role-work)]/40",
  personal: "border-[var(--role-personal)]/40",
  habit: "border-[var(--role-habit)]/40",
};

interface ChatMessageListProps {
  conversation: ChatConversation | undefined;
  pending?: boolean;
  onApplySuggestion: (
    conversationId: string,
    messageId: string,
    suggestedTask: NonNullable<ChatMessage["suggestedTask"]>
  ) => void;
  onApplyProposal?: (conversationId: string, messageId: string, index: number) => void;
  onApplyAndOpenProposal?: (conversationId: string, messageId: string, index: number) => void;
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
  onApplyAndOpenProposal,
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
                  <div className="mt-3 space-y-2.5">
                    {message.proposals.map((proposal, index) => {
                      const meta = getActionMeta(proposal.action);
                      return (
                        <div
                          key={index}
                          style={{
                            backgroundColor: meta.bg,
                            borderLeftColor: meta.color,
                          }}
                          className={`rounded-xl border border-l-4 ${ROLE_BORDER[meta.role]} p-3.5 transition-colors`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              style={{ color: meta.color }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.04em]"
                            >
                              <ActionIcon type={proposal.action.type} />
                              <span>{meta.label}</span>
                            </span>
                            <span className="text-[11px] text-[var(--text-dark-secondary)]">
                              {meta.routeLabel}
                            </span>
                          </div>

                          <p className="mt-1.5 text-sm font-semibold text-[var(--text-dark-primary)]">
                            {meta.title}
                          </p>
                          {meta.detail ? (
                            <p className="tabular-nums mt-0.5 text-xs text-[var(--text-dark-secondary)]">
                              {meta.detail}
                            </p>
                          ) : null}

                          {proposal.error ? (
                            <p role="alert" className="mt-2 text-xs text-[var(--role-urgent)]">
                              {proposal.error}
                            </p>
                          ) : null}

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {proposal.status === "applied" ? (
                              <Button type="button" variant="secondary" size="sm" disabled className="gap-1.5 opacity-85">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Aplicado</span>
                              </Button>
                            ) : proposal.status === "dismissed" ? (
                              <span className="text-xs text-[var(--text-dark-muted)]">Descartado</span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  style={{ backgroundColor: meta.color }}
                                  onClick={() => onApplyProposal?.(conversation.id, message.id, index)}
                                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#111111] transition-opacity hover:opacity-90 cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Aplicar</span>
                                </button>
                                {onApplyAndOpenProposal ? (
                                  <button
                                    type="button"
                                    onClick={() => onApplyAndOpenProposal(conversation.id, message.id, index)}
                                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-dark-primary)] transition-colors hover:bg-[var(--surface-dark-elevated)] cursor-pointer"
                                  >
                                    <span>Aplicar e abrir</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                ) : null}
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => onDismissProposal?.(conversation.id, message.id, index)}
                                  className="gap-1"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Descartar</span>
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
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
