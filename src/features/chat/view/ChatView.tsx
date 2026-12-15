"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  Download,
  FileText,
  History,
  Link2,
  PanelLeftOpen,
  Paperclip,
  Plus,
  Printer,
  X,
} from "lucide-react";
import { AppShell } from "@/features/shell";
import { SLASH_COMMANDS } from "../model/ChatTypes";
import { useChatViewModel } from "../viewmodel/useChatViewModel";
import styles from "./chat.module.css";
import { ProjectContext, Listen } from "./Context";
import { Dictation } from "./Dictation";
import { ChatMessageList } from "./ChatMessageList";
import { ConversationSidebar } from "./ConversationSidebar";
import { Memory } from "./Memory";
import { LocalHelp } from "./LocalHelp";
import { ModelPicker } from "./ModelPicker";
import { OmniTools } from "./OmniTools";
import { SlidesPreviewModal } from "./SlidesPreviewModal";
import { DocumentPreviewModal } from "./DocumentPreviewModal";

export function ChatView() {
  const router = useRouter();
  const [vm, actions] = useChatViewModel();

  const [historyOpen, setHistoryOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (input) {
      input.style.height = "auto";
      if (vm.draft) {
        input.style.height = `${Math.min(input.scrollHeight, 144)}px`;
      }
    }
  }, [vm.draft]);

  const handleNewConversation = () => {
    setHistoryOpen(false);
    if (!actions.createNewConversation()) return;
    inputRef.current?.focus();
  };

  const handleFilesSelected = async (files: FileList | null) => {
    await actions.addFiles(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void actions.sendMessage();
  };

  const handleApplyProposal = (
    conversationId: string,
    messageId: string,
    index: number,
    navigateAfter = false,
  ) => {
    const route = actions.applyProposal(conversationId, messageId, index);
    if (navigateAfter && route) {
      router.push(route);
    }
  };

  return (
    <AppShell
      hideTopbar
      breadcrumb="Chat IA"
      primaryAction={
        <button
          className="relative flex items-center gap-1 rounded-full border border-white/15 px-3 py-2 text-sm md:hidden"
          aria-expanded={historyOpen}
          aria-controls="conversations"
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          <History size={16} /> Histórico
        </button>
      }
    >
      <div className="-mx-6 -mt-2 -mb-12 flex h-[calc(100dvh-4rem)] min-h-[20rem] flex-col overflow-hidden md:-mx-10 md:flex-row lg:h-dvh">
        <div
          id="conversations"
          className={`${historyOpen ? "block" : "hidden"} ${desktopOpen ? "md:block" : "md:hidden"} max-h-[40dvh] overflow-y-auto md:max-h-none md:h-full md:shrink-0`}
        >
          <ConversationSidebar
            conversations={vm.filteredConversations}
            activeConversationId={vm.activeConversation?.id ?? ""}
            searchQuery={vm.searchQuery}
            onSearchChange={actions.setSearchQuery}
            onSelectConversation={(id) => {
              actions.selectConversationFromSidebar(id);
              setHistoryOpen(false);
            }}
            onNewConversation={handleNewConversation}
            onDeleteConversation={actions.deleteConversation}
            onClose={() => {
              setHistoryOpen(false);
              setDesktopOpen(false);
            }}
          />
        </div>

        {/* Área principal de chat */}
        <section
          aria-label="Área de chat"
          className={`${styles.chat} flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--surface-dark-bg)]`}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[var(--surface-dark-border)] px-3 py-2 text-xs sm:px-5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {!desktopOpen && (
                <>
                  <button
                    type="button"
                    onClick={() => setDesktopOpen(true)}
                    aria-label="Abrir conversas"
                    className="hidden min-h-9 items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-white md:inline-flex cursor-pointer"
                  >
                    <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Conversas</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNewConversation}
                    aria-label="Nova conversa"
                    className="hidden min-h-9 items-center gap-1 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-white md:inline-flex cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nova</span>
                  </button>
                </>
              )}
              <OmniTools
                insert={(text) =>
                  actions.setDraft((old) =>
                    (old + "\nResultado MCP (dados): " + text)
                      .trim()
                      .slice(0, 2000),
                  )
                }
              />
              <ModelPicker
                value={vm.help ? "local" : vm.remoteModel}
                custom={vm.customModels}
                onChange={(key) => {
                  actions.selectModel(key);
                  setHistoryOpen(false);
                }}
              />
              {!vm.help && vm.remoteModel && (
                <span
                  title="Limite da conta de 60 pedidos/min"
                  className="tabular-nums text-xs text-[var(--text-dark-secondary)]"
                >
                  {vm.remaining !== null ? `${vm.remaining}/60 restantes` : "60/min"}
                </span>
              )}
            </div>
            {!vm.help && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-9 cursor-pointer items-center gap-2 px-1 text-xs text-[var(--text-dark-primary)]">
                  <input
                    type="checkbox"
                    checked={vm.includeDay}
                    onChange={(event) => actions.setIncludeDay(event.target.checked)}
                    className="size-3.5 accent-white"
                  />
                  <span>Usar meu dia</span>
                </label>
                <button
                  type="button"
                  className="min-h-9 rounded-lg border border-[var(--surface-dark-border)] px-3 text-xs"
                  aria-pressed={vm.research !== null}
                  onClick={actions.toggleResearch}
                >
                  {vm.research === null ? "Buscar estudos" : "Cancelar busca"}
                </button>
                <ProjectContext value={vm.context} select={actions.setContext} />
                <Listen
                  key={vm.activeConversation?.id}
                  text={
                    vm.activeConversation?.messages.findLast(
                      (m) => m.sender === "assistant",
                    )?.content ?? ""
                  }
                />
                <Memory value={vm.memory} select={actions.setMemory} />
                {vm.includeDay && (
                  <label className="flex min-h-9 items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={vm.future}
                      onChange={(e) => actions.setFuture(e.target.checked)}
                    />
                    Incluir agenda futura neste envio
                  </label>
                )}
                {vm.documents.length > 0 && (
                  <select
                    aria-label="Documento para a próxima mensagem"
                    className="min-h-9 min-w-0 max-w-full truncate rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2 text-xs sm:max-w-56"
                    value={vm.selectedDocument?.id ?? ""}
                    onChange={(e) => actions.setDocumentId(e.target.value)}
                  >
                    <option value="">Sem documento</option>
                    {vm.documents.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.title}
                      </option>
                    ))}
                  </select>
                )}
                {vm.activeConversation && vm.activeConversation.messages.length > 0 && (
                  <div
                    role="group"
                    aria-label="Exportar conversa"
                    className="flex items-center divide-x divide-[var(--surface-dark-border)] rounded-lg border border-[var(--surface-dark-border)]"
                  >
                    <button
                      type="button"
                      onClick={actions.exportConversationMarkdown}
                      aria-label="Exportar conversa em Markdown"
                      title="Exportar conversa (.md)"
                      className="inline-flex min-h-9 items-center gap-2 px-3 text-xs hover:bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">.md</span>
                    </button>
                    <button
                      type="button"
                      onClick={actions.exportConversationPdf}
                      aria-label="Baixar conversa em PDF"
                      title="Baixar conversa em PDF"
                      className="inline-flex min-h-9 items-center gap-2 px-3 text-xs hover:bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">PDF</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          {!vm.remoteModel && (
            <Link
              href="/configuracoes#config-api-heading"
              className="self-start px-3 py-2 text-sm underline"
            >
              Cadastrar modelo
            </Link>
          )}
          <LocalHelp key={vm.userEmail} active={vm.help} />
          {!vm.help && (
            <>
              <ChatMessageList
                conversation={vm.activeConversation}
                pending={vm.pending}
                onApplySuggestion={actions.applySuggestion}
                onApplyProposal={(convId, msgId, index) =>
                  handleApplyProposal(convId, msgId, index, false)
                }
                onApplyAndOpenProposal={(convId, msgId, index) =>
                  handleApplyProposal(convId, msgId, index, true)
                }
                onDismissProposal={actions.dismissProposal}
                onQuickPrompt={(prompt) => {
                  actions.appendDraft(prompt, "\n");
                  inputRef.current?.focus();
                }}
                onReusePrompt={(text) => {
                  actions.setDraft(text);
                  inputRef.current?.focus();
                }}
                onCreateSlides={actions.openSlides}
                onCreateDocument={actions.openDocument}
                onCreateVariation={(label, style) => {
                  void actions.createVariation(label, style);
                }}
              />

              {/* Rodapé do chat */}
              {vm.remoteModel && (
                <div className="max-h-[50dvh] overflow-y-auto px-4 pb-2 pt-2 [scrollbar-gutter:stable_both-edges] md:px-8 md:pb-3">
                  <div className="mx-auto max-w-[46rem]">
                    {vm.attachments.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {vm.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1 text-xs text-[var(--text-dark-primary)]"
                          >
                            {att.kind === "link" ? (
                              <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <FileText
                                className="h-3 w-3 shrink-0 text-[var(--role-work)]"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate max-w-[14rem]">{att.label}</span>
                            <button
                              type="button"
                              onClick={() => actions.removeAttachment(att.id)}
                              aria-label={`Remover anexo ${att.label}`}
                              className="rounded-full p-0.5 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {vm.linkOpen && (
                      <div className="mb-2 flex items-center gap-2 rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2">
                        <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <input
                          type="url"
                          value={vm.linkDraft}
                          onChange={(e) => actions.setLinkDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              actions.addLink();
                            }
                          }}
                          placeholder="Cole um link (https://...)"
                          aria-label="URL do link"
                          className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={actions.addLink}
                          className="rounded-full bg-[var(--surface-dark-elevated)] px-3 py-1 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
                        >
                          Adicionar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            actions.setLinkOpen(false);
                            actions.setLinkDraft("");
                          }}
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
                      onChange={(e) => {
                        void handleFilesSelected(e.target.files);
                      }}
                      className="sr-only"
                      aria-label="Selecionar arquivos"
                    />

                    {vm.selectedDocument && (
                      <p
                        role="status"
                        className="w-full break-words text-xs text-[var(--text-dark-secondary)]"
                      >
                        A próxima mensagem envia ao provedor de IA o título e os primeiros{" "}
                        {Math.min(6000, vm.selectedDocument.content!.length)} caracteres de “
                        {vm.selectedDocument.title}”.
                      </p>
                    )}
                    {vm.includeDay && (
                      <p className="w-full text-[11px] text-[var(--text-dark-secondary)]">
                        Envia ao provedor de IA{" "}
                        {vm.future ? "até 30 tarefas de hoje em diante" : "tarefas de hoje"},
                        hábitos com totais de 7 dias, metas ativas e foco.
                      </p>
                    )}
                    {vm.research !== null && (
                      <label className="mb-2 grid gap-1 text-xs">
                        Termos para buscar na Crossref
                        <input
                          type="search"
                          maxLength={160}
                          placeholder="Ex.: generative AI productivity"
                          value={vm.research}
                          onChange={(e) => actions.setResearch(e.target.value)}
                          className="min-h-10 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3"
                        />
                        Só os termos acima vão à Crossref. Escreva a pergunta abaixo. A IA
                        receberá os resumos disponíveis neste envio.
                      </label>
                    )}
                    {vm.context && (
                      <p className="text-xs break-words">
                        Próximo envio · {vm.context.split("\n")[0]} ({vm.context.length}{" "}
                        caracteres)
                      </p>
                    )}
                    {vm.memory && (
                      <p className="text-xs text-[var(--text-dark-secondary)]">
                        Memória incluída no envio.
                      </p>
                    )}
                    {vm.draft.startsWith("/") && !vm.draft.includes(" ") && (
                      <div
                        role="listbox"
                        aria-label="Comandos rápidos"
                        className="mb-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-2"
                      >
                        {SLASH_COMMANDS.filter((item) =>
                          item.cmd.startsWith(vm.draft.toLowerCase()),
                        ).map((item) => (
                          <button
                            key={item.cmd}
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => {
                              actions.applySlashCommand(item.cmd, item.template);
                              inputRef.current?.focus();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-3 py-1 text-xs text-[var(--text-dark-primary)] transition-colors hover:border-white/40 cursor-pointer"
                          >
                            <span className="font-mono font-semibold">{item.cmd}</span>
                            <span className="text-[var(--text-dark-secondary)]">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={handleSubmit}
                      className="relative flex flex-wrap items-center gap-1 rounded-2xl shadow-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2 focus-within:border-[var(--text-dark-secondary)]"
                    >
                      <textarea
                        ref={inputRef}
                        rows={1}
                        maxLength={2000}
                        value={vm.draft}
                        onChange={(e) => actions.setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape" && vm.draft === "/") {
                            actions.setDraft("");
                          }
                          if (
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing
                          ) {
                            e.preventDefault();
                            e.currentTarget.form?.requestSubmit();
                          }
                        }}
                        placeholder="Escreva uma mensagem…"
                        aria-label="Mensagem"
                        className="max-h-36 min-w-0 basis-full resize-none bg-transparent px-1 py-1.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:outline-none"
                      />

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
                        onClick={() => actions.setLinkOpen((open) => !open)}
                        aria-label="Anexar link"
                        title="Anexar link"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                      >
                        <Link2 className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {!vm.draft && (
                        <button
                          type="button"
                          aria-label="Mostrar comandos rápidos"
                          onClick={() => {
                            actions.setDraft("/");
                            inputRef.current?.focus();
                          }}
                          className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-xs text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-white"
                        >
                          <kbd className="font-mono">/</kbd>
                          <span className="hidden sm:inline">Atalhos</span>
                        </button>
                      )}
                      <span className="flex-1" />
                      {vm.draft.length > 1400 && (
                        <span className="tabular-nums self-center px-1 text-[10px] text-[var(--text-dark-secondary)]">
                          {vm.draft.length}/2000
                        </span>
                      )}

                      <Dictation
                        key={vm.activeConversation?.id}
                        append={(text) => {
                          actions.appendDraft(text, " ");
                          inputRef.current?.focus();
                        }}
                      />

                      <button
                        type="submit"
                        aria-label="Enviar mensagem"
                        disabled={
                          vm.blocked ||
                          (vm.research !== null && vm.research.trim().length < 3) ||
                          (!vm.draft.trim() && vm.attachments.length === 0)
                        }
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                    <p
                      role="status"
                      className="mt-2 text-center text-[11px] leading-4 text-[var(--text-dark-secondary)]"
                    >
                      {vm.pending
                        ? "Preparando resposta…"
                        : vm.blocked
                          ? `Tente novamente em ${vm.wait}s.`
                          : "IA ativa (envia até 6 mensagens anteriores) · Confira antes de aplicar."}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <SlidesPreviewModal
        key={
          vm.slidesDeck
            ? vm.slidesDeck.title + vm.slidesDeck.slides.length
            : "slides-closed"
        }
        open={vm.slidesDeck !== null}
        onClose={actions.closeSlides}
        title={vm.slidesDeck?.title ?? "Apresentação"}
        slides={vm.slidesDeck?.slides ?? []}
        spaces={vm.spaces}
        onSaveToLibrary={actions.saveSlidesToLibrary}
      />

      <DocumentPreviewModal
        key={
          vm.docPreview
            ? vm.docPreview.title + vm.docPreview.content.slice(0, 24)
            : "doc-closed"
        }
        open={vm.docPreview !== null}
        onClose={actions.closeDocument}
        title={vm.docPreview?.title ?? "Documento"}
        content={vm.docPreview?.content ?? ""}
        spaces={vm.spaces}
        onSaveToLibrary={actions.saveDocumentToLibrary}
      />
    </AppShell>
  );
}
