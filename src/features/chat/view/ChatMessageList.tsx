"use client";

import { FiguraChat } from "./FiguraChat";
import React, { useState } from "react";
import styles from "./chat.module.css";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Calendar, CalendarPlus, Check, CheckSquare, Copy, FileText, Flame, FolderPlus, Lightbulb, Pencil, Presentation, RefreshCw, RotateCcw, Sparkles, Target, X } from "lucide-react";
import { Badge, Button } from "@/shared/ui";
import { getCategoryLabel } from "@/shared/lib/caderno-store";
import { getActionMeta, type ActionRole } from "@/shared/lib/assistant-actions";
import type { ChatConversation, ChatMessage, CustomSpace } from "@/shared/types/domain";
import type { StickerStyle } from "@/shared/types/diary";
import { FormattedMessageContent } from "./FormattedMessageContent";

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
  streamingText?: string;
  searchHighlight?: string;
  focusedMessageId?: string;
  spaces?: CustomSpace[];
  onApplySuggestion: (
    conversationId: string,
    messageId: string,
    suggestedTask: NonNullable<ChatMessage["suggestedTask"]>
  ) => void;
  onApplyProposal?: (conversationId: string, messageId: string, index: number) => void;
  onApplyAndOpenProposal?: (conversationId: string, messageId: string, index: number) => void;
  onDismissProposal?: (conversationId: string, messageId: string, index: number) => void;
  onQuickPrompt: (prompt: string) => void;
  onReusePrompt?: (prompt: string) => void;
  onEditMessage?: (conversationId: string, messageId: string, newContent: string) => void;
  onCreateSlides?: (content: string) => void;
  onCreateDocument?: (content: string) => void;
  onSaveAsIdea?: (content: string) => void;
  onSaveToSpace?: (content: string, spaceId: string) => void;
  onRegenerateLast?: () => void;
  onContinueLast?: () => void;
  onCreateVariation?: (label: string, style: StickerStyle) => void;
}

const QUICK_PROMPTS = [
  { icon: Flame, role: "focus", label: "Foco", text: "Organizar minha tarde com blocos de foco" },
  { icon: Calendar, role: "work", label: "Trabalho", text: "Agendar revisão da proposta às 16:00" },
  { icon: BookOpen, role: "personal", label: "Leitura", text: "Reservar 20 min para leitura às 19:00" },
  { icon: CheckSquare, role: "habit", label: "Hábitos", text: "Criar um hábito de caminhar 15 minutos por dia" },
];

export function ChatMessageList({
  conversation,
  pending = false,
  streamingText = "",
  searchHighlight = "",
  focusedMessageId = "",
  spaces = [],
  onApplySuggestion,
  onApplyProposal,
  onApplyAndOpenProposal,
  onDismissProposal,
  onQuickPrompt,
  onReusePrompt,
  onEditMessage,
  onCreateSlides,
  onCreateDocument,
  onSaveAsIdea,
  onSaveToSpace,
  onRegenerateLast,
  onContinueLast,
  onCreateVariation,
}: ChatMessageListProps) {
  const log = React.useRef<HTMLDivElement>(null);
  const messageRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState("");
  const [spacePickerMsgId, setSpacePickerMsgId] = useState<string | null>(null);

  const [away, setAway] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const follow = React.useRef(true);
  const lastMessage = conversation?.messages.at(-1);
  const normalizedSearch = searchHighlight.trim().toLowerCase();

  React.useEffect(() => {
    if (!focusedMessageId) return;
    messageRefs.current[focusedMessageId]?.scrollIntoView?.({
      block: "center",
      behavior: "smooth",
    });
  }, [focusedMessageId]);

  React.useEffect(() => {
    follow.current = true;
    setAway(false);
  }, [conversation?.id]);

  React.useEffect(() => {
    const node = log.current;
    if (node && (follow.current || lastMessage?.sender === "user")) {
      node.scrollTop = node.scrollHeight;
    }
  }, [conversation?.id, lastMessage?.id, lastMessage?.sender, pending, streamingText]);

  const handleCopyMessage = async (messageId: string, text: string) => {
    setCopyError(null);
    setCopiedId(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === messageId ? null : prev));
      }, 1800);
    } catch {
      setCopyError(messageId);
    }
  };

  if (!conversation || conversation.messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8">
        <div className={`${styles.welcome} m-auto grid w-full max-w-2xl gap-4`}>
          <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-4xl">
            {conversation?.title && conversation.title !== "Nova conversa"
              ? conversation.title : "O que vamos organizar hoje?"}
          </h2>
          <p className="text-sm text-[var(--text-dark-secondary)]">
            Escolha uma sugestão para editar antes de enviar.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt.text}
                type="button"
                onClick={() => onQuickPrompt(prompt.text)}
                className="group grid cursor-pointer grid-cols-[1fr_auto] items-center gap-1 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-3 text-left hover:bg-[var(--surface-dark-elevated)] sm:p-4"
              >
                <span className="flex items-center gap-2 text-xs font-medium">
                  <prompt.icon size={16} style={{ color: `var(--role-${prompt.role})` }} aria-hidden="true" />
                  {prompt.label}
                </span>
                <ArrowUpRight size={16} aria-hidden="true" className="text-[var(--text-dark-muted)] group-hover:text-white" />
                <span className="col-span-2 text-sm text-[var(--text-dark-secondary)]">{prompt.text}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1">
    <div
      ref={log}
      onScroll={({ currentTarget }) => {
        const distance = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight;
        follow.current = distance < 64;
        setAway(!follow.current);
      }}
      role="log" tabIndex={0}
      aria-label="Histórico de mensagens"
      className="min-w-0 flex-1 overflow-y-auto px-4 py-5 [scrollbar-gutter:stable_both-edges] md:px-8 md:py-6"
    >
      <div className="mx-auto flex max-w-[46rem] flex-col gap-7">
        {conversation.messages.map((message, index) => {
          const isUser = message.sender === "user";
          const isLastMessage = index === conversation.messages.length - 1;
          const isSearchMatch = Boolean(
            normalizedSearch && message.content.toLowerCase().includes(normalizedSearch),
          );
          const isFocusedMatch = focusedMessageId === message.id;
          return (
            <div
              key={message.id}
              ref={(el) => {
                messageRefs.current[message.id] = el;
              }}
              data-search-match={isSearchMatch ? "true" : undefined}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"} ${
                isFocusedMatch
                  ? "rounded-2xl ring-2 ring-white/70 ring-offset-4 ring-offset-[var(--surface-dark-bg)]"
                  : isSearchMatch
                    ? "rounded-2xl ring-1 ring-white/30 ring-offset-2 ring-offset-[var(--surface-dark-bg)]"
                    : ""
              }`}
            >
              <div
                className={`min-w-0 text-sm leading-[1.7] sm:text-[15px] [overflow-wrap:anywhere] ${
                  isUser
                    ? "max-w-[90%] rounded-2xl rounded-br-sm bg-[var(--surface-dark-elevated)] px-4 py-2.5 text-[var(--text-dark-primary)]"
                    : "w-full text-[var(--text-dark-primary)]"
                }`}
              >
                {!isUser && (
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-dark-secondary)]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Caderno IA</span>
                  </div>
                )}
                {isUser && editingMsgId === message.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = editingMsgText.trim();
                      if (trimmed && onEditMessage) {
                        onEditMessage(conversation.id, message.id, trimmed);
                      }
                      setEditingMsgId(null);
                      setEditingMsgText("");
                    }}
                    className="grid min-w-[16rem] gap-2 sm:min-w-[24rem]"
                  >
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={editingMsgText}
                      onChange={(e) => setEditingMsgText(e.target.value)}
                      aria-label="Editar texto da mensagem"
                      className="w-full resize-y rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-2 text-sm text-[var(--text-dark-primary)] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(null);
                          setEditingMsgText("");
                        }}
                        className="rounded-lg border border-[var(--surface-dark-border)] px-2.5 py-1 text-xs text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={!editingMsgText.trim()}
                        className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-[#111111] disabled:opacity-50 cursor-pointer"
                      >
                        Salvar e reenviar
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {isUser && message.images && message.images.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-2">
                        {message.images.map((src, imgIdx) => (
                          <picture key={`${message.id}-img-${imgIdx}`}>
                            <img
                              src={src}
                              alt={`Imagem anexada ${imgIdx + 1}`}
                              className="max-h-40 max-w-[14rem] rounded-lg border border-[var(--surface-dark-border)] object-cover"
                            />
                          </picture>
                        ))}
                      </div>
                    )}
                    <FormattedMessageContent content={message.content} />
                  </>
                )}
                {!isUser && message.art !== undefined && (
                  <FiguraChat art={message.art} onCreateVariation={onCreateVariation} />
                )}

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

                {message.proposals?.length === 1 ? (
                  <div className="mt-3 space-y-2.5">
                    {message.proposals.map((proposal, index) => {
                      const meta = getActionMeta(proposal.action);
                      return (
                        <div
                          key={index}
                          style={{
                            borderLeftColor: meta.color,
                          }}
                          className={`rounded-xl border border-l-4 ${ROLE_BORDER[meta.role]} bg-[var(--surface-dark-elevated)]/60 p-3.5 transition-colors`}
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
                              <>
                                <Button type="button" variant="secondary" size="sm" disabled className="gap-1.5 opacity-85">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Aplicado</span>
                                </Button>
                                <Link
                                  href={meta.route}
                                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-dark-primary)] transition-colors hover:bg-[var(--surface-dark-elevated)]"
                                >
                                  <span>Abrir em {meta.routeLabel}</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                              </>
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
                ) : message.proposals && message.proposals.length > 1 ? (
                  (() => {
                    const total = message.proposals.length;
                    const appliedCount = message.proposals.filter((p) => p.status === "applied").length;
                    const pendingIndices = message.proposals
                      .map((p, idx) => (!p.status ? idx : -1))
                      .filter((idx) => idx !== -1);
                    const appliedRoutes = Array.from(
                      new Map(
                        message.proposals
                          .filter((p) => p.status === "applied")
                          .map((p) => {
                            const m = getActionMeta(p.action);
                            return [m.route, m.routeLabel] as const;
                          })
                      ).entries()
                    );

                    return (
                      <div className="mt-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)]/45 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] pb-2.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-[var(--text-dark-primary)]">
                              Plano sugerido
                            </span>
                            <span className="tabular-nums text-[var(--text-dark-secondary)]">
                              {appliedCount}/{total} {appliedCount === 1 ? "aplicada" : "aplicadas"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {pendingIndices.length > 0 && onApplyProposal ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  for (const idx of pendingIndices) {
                                    onApplyProposal(conversation.id, message.id, idx);
                                  }
                                }}
                                className="gap-1"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Aplicar tudo</span>
                              </Button>
                            ) : null}
                            {pendingIndices.length > 0 && onDismissProposal ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  for (const idx of pendingIndices) {
                                    onDismissProposal(conversation.id, message.id, idx);
                                  }
                                }}
                                className="gap-1"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Descartar tudo</span>
                              </Button>
                            ) : null}
                            {appliedRoutes.map(([route, label]) => (
                              <Link
                                key={route}
                                href={route}
                                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1 text-xs font-medium text-[var(--text-dark-primary)] transition-colors hover:bg-[var(--surface-dark-elevated)]"
                              >
                                <span>Abrir em {label}</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            ))}
                          </div>
                        </div>

                        <ul className="divide-y divide-[var(--surface-dark-border)]">
                          {message.proposals.map((proposal, index) => {
                            const meta = getActionMeta(proposal.action);
                            return (
                              <li key={index} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                  <span
                                    style={{ color: meta.color }}
                                    className="mt-0.5 shrink-0"
                                  >
                                    <ActionIcon type={proposal.action.type} />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-[var(--text-dark-primary)]">
                                      {meta.title}
                                    </p>
                                    <p className="tabular-nums truncate text-[11px] text-[var(--text-dark-secondary)]">
                                      {meta.label}{meta.detail ? ` · ${meta.detail}` : ""}
                                    </p>
                                    {proposal.error ? (
                                      <p role="alert" className="mt-1 text-[11px] text-[var(--role-urgent)]">
                                        {proposal.error}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {proposal.status === "applied" ? (
                                    <Button type="button" variant="secondary" size="sm" disabled className="gap-1 opacity-85">
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      <span>Aplicado</span>
                                    </Button>
                                  ) : proposal.status === "dismissed" ? (
                                    <span className="text-[11px] text-[var(--text-dark-muted)]">Descartado</span>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        style={{ backgroundColor: meta.color }}
                                        onClick={() => onApplyProposal?.(conversation.id, message.id, index)}
                                        className="inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#111111] transition-opacity hover:opacity-90 cursor-pointer"
                                      >
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                        <span>Aplicar</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDismissProposal?.(conversation.id, message.id, index)}
                                        aria-label="Descartar"
                                        title={`Descartar ${meta.title}`}
                                        className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-white cursor-pointer"
                                      >
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })()
                ) : null}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-dark-secondary)]">
                <span className="tabular-nums">{message.timestamp}</span>
                {isUser && onReusePrompt && (
                  <button
                    type="button"
                    onClick={() => onReusePrompt(message.content)}
                    aria-label="Reutilizar mensagem"
                    className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reutilizar</span>
                  </button>
                )}
                {isUser && onEditMessage && !pending && editingMsgId !== message.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMsgId(message.id);
                      setEditingMsgText(message.content);
                    }}
                    aria-label="Editar mensagem"
                    className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Editar</span>
                  </button>
                )}
                {!isUser && message.art === undefined && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(message.id, message.content)}
                      aria-label="Copiar resposta"
                      className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                    >
                      {copiedId === message.id ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                    {copyError === message.id && (
                      <span role="status">Não foi possível copiar. Selecione o texto e copie manualmente.</span>
                    )}
                    {onCreateSlides && (
                      <button
                        type="button"
                        onClick={() => onCreateSlides(message.content)}
                        aria-label="Gerar slides desta resposta"
                        className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                      >
                        <Presentation className="h-3 w-3" aria-hidden="true" />
                        <span>Slides</span>
                      </button>
                    )}
                    {onCreateDocument && (
                      <button
                        type="button"
                        onClick={() => onCreateDocument(message.content)}
                        aria-label="Ler ou exportar documento"
                        className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                      >
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        <span>Documento</span>
                      </button>
                    )}
                    {onSaveAsIdea && (
                      <button
                        type="button"
                        onClick={() => onSaveAsIdea(message.content)}
                        aria-label="Salvar como ideia"
                        className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                      >
                        <Lightbulb className="h-3 w-3" aria-hidden="true" />
                        <span>Ideia</span>
                      </button>
                    )}
                    {onSaveToSpace && spaces.length > 0 && (
                      <div className="relative inline-flex items-center">
                        <button
                          type="button"
                          onClick={() =>
                            setSpacePickerMsgId((prev) => (prev === message.id ? null : message.id))
                          }
                          aria-label="Salvar em um espaço"
                          aria-expanded={spacePickerMsgId === message.id}
                          className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                        >
                          <FolderPlus className="h-3 w-3" aria-hidden="true" />
                          <span>Espaço</span>
                        </button>
                        {spacePickerMsgId === message.id && (
                          <div
                            role="menu"
                            aria-label="Escolher espaço"
                            className="absolute bottom-full left-0 z-20 mb-1 flex min-w-44 flex-col gap-0.5 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-1.5 shadow-xl"
                          >
                            {spaces.map((space) => (
                              <button
                                key={space.id}
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onSaveToSpace(message.content, space.id);
                                  setSpacePickerMsgId(null);
                                }}
                                className="rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)] cursor-pointer"
                              >
                                {space.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {isLastMessage && !pending && onRegenerateLast && (
                      <button
                        type="button"
                        onClick={onRegenerateLast}
                        aria-label="Regenerar resposta"
                        className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>Regenerar</span>
                      </button>
                    )}
                    {isLastMessage && !pending && onContinueLast && (
                      <button
                        type="button"
                        onClick={onContinueLast}
                        aria-label="Continuar resposta"
                        className="inline-flex items-center gap-1 min-h-8 rounded-md px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                      >
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        <span>Continuar</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {pending ? (
          <div
            className="flex flex-col items-start"
            aria-live="polite"
            aria-label={streamingText ? "Assistente respondendo" : "Assistente pensando"}
          >
            {streamingText ? (
              <div className="w-full text-sm leading-[1.7] text-[var(--text-dark-primary)] sm:text-[15px] [overflow-wrap:anywhere]">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-dark-secondary)]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Caderno IA · respondendo…</span>
                </div>
                <FormattedMessageContent content={streamingText} />
              </div>
            ) : (
              <div className="max-w-[85%] rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-4 py-3 text-sm text-[var(--text-dark-secondary)] md:max-w-[75%]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex gap-1" aria-hidden="true">
                    <span className="h-1.5 w-1.5 motion-safe:animate-pulse rounded-full bg-[var(--text-dark-secondary)]" />
                    <span className="h-1.5 w-1.5 motion-safe:animate-pulse rounded-full bg-[var(--text-dark-secondary)] [animation-delay:150ms]" />
                    <span className="h-1.5 w-1.5 motion-safe:animate-pulse rounded-full bg-[var(--text-dark-secondary)] [animation-delay:300ms]" />
                  </span>
                  <span>Pensando…</span>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
    {away && (
      <button
        type="button"
        aria-label="Ir para a última mensagem"
        onClick={() => {
          const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
          log.current?.scrollTo({ top: log.current.scrollHeight, behavior });
        }}
        className="absolute bottom-3 left-1/2 grid size-10 -translate-x-1/2 cursor-pointer place-items-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] shadow-lg hover:border-white"
      >
        <ArrowDown size={18} aria-hidden="true" />
      </button>
    )}
    </div>
  );
}
