"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Download, FileText, History, Link2, PanelLeftOpen, Paperclip, Plus, Printer, X } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getActionMeta } from "@/shared/lib/assistant-actions";
import { getTodayISO } from "@/shared/lib/date";
import type { ChatMessage } from "@/shared/types/domain";
import type { StickerStyle } from "@/shared/types/diary";
import { chatLimit, effectiveModel, getSavedChatModel, providerModels, saveChatModel } from "@/shared/lib/chat-models";
import styles from "./chat.module.css";
import { ProjectContext, Listen } from "./Context";
import { Dictation } from "./Dictation";
import { isFigureRequest, variationCommandFor } from "./figureIntent";
import { ChatMessageList } from "./ChatMessageList";
import { ConversationSidebar } from "./ConversationSidebar";
import { Memory } from "./Memory";
import { LocalHelp } from "./LocalHelp";
import { ModelPicker } from "./ModelPicker";
import { OmniTools } from "./OmniTools";
import { SlidesPreviewModal } from "./SlidesPreviewModal";
import { DocumentPreviewModal } from "./DocumentPreviewModal";
import {
  downloadTextFile,
  parseContentToSlides,
  type SlideItem,
} from "./exportArtifacts";
import { downloadConversationPdf } from "@/shared/lib/pdf-generator";

const SLASH_COMMANDS = [
  { cmd: "/figura", label: "Figurinha retrô (die-cut)", template: "/figura " },
  { cmd: "/selo", label: "Selo picotado retrô", template: "/selo " },
  { cmd: "/poster", label: "Pôster retrô para o diário", template: "/poster " },
  { cmd: "/mapa", label: "Mapa mental", template: "Crie um mapa mental mostrando as relações entre os conceitos de " },
  { cmd: "/semana", label: "Organizar estudos", template: "Organize minha semana de estudos nos horários livres. Proponha tarefas com datas e horários para eu aprovar. Matérias e disponibilidade: " },
  { cmd: "/ritmo", label: "Analisar hábitos", template: "Analise os registros dos últimos sete dias por hábito. Considere a frequência de cada um e sugira um ajuste realista." },
  { cmd: "/leitura", label: "Conversar com documento", template: "Resuma o trecho do documento selecionado. Destaque os argumentos e diga quais pontos o trecho não esclarece." },
  { cmd: "/plano", label: "Plano de 7 dias", template: "Monte um plano de 7 dias com sessões diárias às 19:00 para " },
  { cmd: "/doc", label: "Documento / Relatório", template: "Escreva um documento bem estruturado (com títulos ##, resumo executivo e tabela se útil) sobre " },
  { cmd: "/slides", label: "Criar slides", template: "Crie um roteiro estruturado em slides (com títulos ## Slide 1: ...) sobre " },
  { cmd: "/hoje", label: "Organizar meu dia", template: "Organize meu dia de hoje com blocos de foco e pausas." },
  { cmd: "/meta", label: "Criar meta", template: "Crie uma meta com etapas práticas para " },
  { cmd: "/habito", label: "Sugerir hábito", template: "Sugira um hábito leve diário para " },
  { cmd: "/resumo", label: "Resumir pendências", template: "Resuma minhas pendências e prioridades de hoje." },
];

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
    addLibraryItem,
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
  const [remoteModel, setRemoteModel] = useState("ultra");
  const [help, setHelp] = useState(false);
  const [directAvailable, setDirectAvailable] = useState(false);
  const [customModels, setCustomModels] = useState<{ id: string; label: string; modelId: string }[]>([]);
  const [future, setFuture] = useState(false);
  const [documentId, setDocumentId] = useState("");
  const documents = state.library.filter(i => !i.trashed && !i.archived && i.content?.trim());
  const selected = documents.find(i => i.id === documentId);
  const [research,setResearch]=useState<string|null>(null);
  const [context,setContext]=useState("");
  const [memory, setMemory] = useState("");
  const [includeDay, setIncludeDay] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  const [pendingByConversation, setPendingByConversation] = useState<Record<string, number>>({});
  const [slidesDeck, setSlidesDeck] = useState<{ title: string; slides: SlideItem[] } | null>(null);
  const [docPreview, setDocPreview] = useState<{ title: string; content: string } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const input = inputRef.current;
    if (input) {
      input.style.height = "auto";
      if (draft) input.style.height = `${Math.min(input.scrollHeight, 144)}px`;
    }
  }, [draft]);

  React.useEffect(() => {
    const initialConversation = new URLSearchParams(location.search).get("conversa");
    if (initialConversation) setSelectedId(initialConversation);
    setRemoteModel(getSavedChatModel());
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
        if (data && Array.isArray(data.models)) {
          setCustomModels(providerModels(data));
          setRemoteModel(current => effectiveModel(current, data));
        }
        setDirectAvailable(Boolean(data?.apiBaseUrl && data.directNvidia));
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

  const blocked = wait > 0;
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

  React.useEffect(() => {
    const key = "caderno-find-chat";
    function locate() {
      const id = sessionStorage.getItem(key);
      if (!id) return;
      if (!state.conversations.some(c => c.id === id)) return;
      setHelp(false);
      setSelectedId(id);
      setResearch(null); setContext(""); setMemory(""); setIncludeDay(false);
      setFuture(false);
      setDocumentId("");
      sessionStorage.removeItem(key);
    }
    locate();
    window.addEventListener(key, locate);
    return () => window.removeEventListener(key, locate);
  }, [state.conversations]);

  const activeId = useRef(activeConversation?.id);
  React.useEffect(() => { activeId.current = activeConversation?.id; }, [activeConversation?.id]);
  const pending = (pendingByConversation[activeConversation?.id ?? ""] ?? 0) > 0;

  function selectConversation(id: string) {
    setDocumentId("");
    setFuture(false);
    setResearch(null); setContext(""); setMemory(""); setIncludeDay(false);
    setSelectedId(id);
  }

  const handleNewConversation = () => {
    setHelp(false);
    setHistoryOpen(false);
    const newId = createConversation("Nova conversa");
    selectConversation(newId);
    setDraft("");
    inputRef.current?.focus();
  };

  const handleDeleteConversation = (id: string) => {
    deleteConversation(id);
    if (selectedId === id) {
      const next = state.conversations.find((c) => c.id !== id);
      selectConversation(next?.id ?? "");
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

  const sendMessageText = async (rawText: string, styleOverride?: StickerStyle) => {
    const figure = !research?.trim() && (Boolean(styleOverride) || isFigureRequest(rawText));
    const attachmentBlock = attachments.map((a) => a.content).join("\n");
    const combined = [rawText.trim(), attachmentBlock].filter(Boolean).join("\n\n");
    const content = combined.slice(0, 2000);
    if (!content || (research!==null && research.trim().length<3)) return;
    if (blocked) {
      setDraft(rawText.trim());
      return;
    }

    if (
      remoteModel === "nvidia-direct" &&
      !confirm(
        figure
          ? "Enviar à NVIDIA o pedido desta figurinha retrô?"
          : "Enviar à NVIDIA a mensagem, os anexos incluídos, até seis mensagens anteriores e o contexto selecionado?",
      )
    ) {
      return;
    }
    setDocumentId("");
    setResearch(null); setContext("");
    setFuture(false);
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
    let failure = "Não foi possível conectar à IA. Confira a conexão e tente novamente.";
    try {
      const requestBody = figure
        ? [{ role: "user", content }]
        : memory || context || research?.trim()
          ? {
              ...(research?.trim() ? { research: research.trim() } : {}),
              ...(context ? { context } : {}),
              memory,
              messages: [...history, { role: "user", content }],
            }
          : [...history, { role: "user", content }];
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Caderno-Model": remoteModel,
          ...(figure ? { "X-Caderno-Figura": "1" } : {}),
          ...(figure && styleOverride ? { "X-Caderno-Figura-Estilo": styleOverride } : {}),
          ...(!figure && includeDay ? { "X-Caderno-Context": future ? "agenda" : "today" } : {}),
          ...(!figure && selected ? { "X-Caderno-Document": encodeURIComponent(selected.id) } : {}),
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(figure ? 58000 : 50000),
      });
      if (response.status === 429) {
        setWait(Number(response.headers.get("Retry-After")) || 60);
        setRemaining(null);
        addChatMessage(targetId, {
          sender: "assistant", timestamp: formatNowTime(),
          content: "Limite temporário atingido. Aguarde para reenviar.",
        });
        if (activeId.current === targetId) setDraft(current => current || content);
        return;
      }
      if (!response.ok) {
        if (response.status === 401) failure = "Sua sessão expirou. Entre novamente para continuar.";
        else if (response.status === 400) failure = "Confira o modelo e o documento selecionados antes de reenviar.";
        else if (response.status === 413 && response.headers.get("X-Caderno-Error") === "quota") {
          failure = "Limite de armazenamento de figurinhas atingido (50 MB). Remova algumas figurinhas antigas no Diário para criar novas.";
        }
        else if (response.status === 422 && response.headers.get("X-Caderno-Error") === "filtered") {
          failure = "O provedor de imagem filtrou essa descrição. Reformule o pedido da figurinha e tente novamente.";
        }
        else if (response.status === 503) {
          failure = response.headers.get("X-Caderno-Error") === "targets-skipped"
            ? "O provedor pulou todos os destinos do modelo (503). Confira a disponibilidade no provedor."
            : "O provedor está temporariamente indisponível (503). Aguarde ou escolha outro modelo.";
          if (directAvailable && remoteModel !== "nvidia-direct") failure += " Para tentar pela NVIDIA, escolha NVIDIA direta no seletor e reenvie.";
        }
        else if (response.status === 504) failure = "A IA demorou para responder. Tente novamente ou escolha outro modelo.";
        else if (response.headers.get("X-Caderno-Error") === "format") failure = "Não consegui ler a resposta da IA. Tente novamente ou escolha outro modelo.";
        else failure = "O serviço de IA não respondeu. Tente novamente ou escolha outro modelo.";
        throw new Error();
      }
      const data = await response.json();
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      if (data.local && figure && data.figureNeedsConfig) {
        addChatMessage(targetId, {
          sender: "assistant",
          timestamp: formatNowTime(),
          content: data.directAvailable
            ? "Seu provedor personalizado não tem endpoint de imagem configurado. Configure o endpoint de imagem em Configurações ou escolha **NVIDIA direta** no seletor acima para gerar figurinhas retrô."
            : "Configure um endpoint de imagem em Configurações → API e chaves para gerar figurinhas retrô personalizadas.",
        });
      } else if (data.local && figure) {
        const art = /gato|café/i.test(content) ? 2 : /polvo|livro/i.test(content) ? 1 : /noite|lua|montanha/i.test(content) ? 3 : 0;
        addChatMessage(targetId, {sender:"assistant",timestamp:formatNowTime(),art,
          content:"Sem provedor de imagem configurado, escolhi uma figurinha da coleção retrô. Configure a chave NVIDIA ou um endpoint de imagem em Configurações para gerar novas figurinhas."});
      } else if (data.local) {
        addChatMessage(targetId, {
          sender: "assistant", timestamp: formatNowTime(),
          content: "IA indisponível. Confira o provedor em Configurações. Para dúvidas sobre o Caderno, abra Ajuda local no seletor de modelos.",
        });
      } else {
        addChatMessage(targetId, {
          sender: "assistant", content: data.content, art:data.art,
          suggestedTask: data.suggestedTask,
          proposals: data.proposals,
          timestamp: formatNowTime(),
        });
      }
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError")
        failure = "A IA demorou para responder. Tente novamente ou escolha outro modelo.";
      if (activeId.current === targetId) setDraft(current => current || content);
      addChatMessage(targetId, {
        sender: "assistant", timestamp: formatNowTime(),
        content: failure,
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
          onSelectConversation={(id) => { setHelp(false); selectConversation(id); setHistoryOpen(false); }}
          onNewConversation={handleNewConversation}
          onDeleteConversation={handleDeleteConversation}
          onClose={() => { setHistoryOpen(false); setDesktopOpen(false); }}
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
              <OmniTools insert={text=>setDraft(old=>(old + "\nResultado MCP (dados): " + text).trim().slice(0,2000))} />
              <ModelPicker direct={directAvailable} value={help ? "local" : remoteModel} custom={customModels}
                onChange={key => {
                  setHelp(key === "local");
                  if (key !== "local") {
                    setRemoteModel(key);
                    if (key !== "nvidia-direct") saveChatModel(key);
                  }
                  setResearch(null); setContext(""); setMemory(""); setIncludeDay(false); setFuture(false); setDocumentId("");
                  setHistoryOpen(false);
                }} />
              {!help && <span title={`Limite compartilhado de ${chatLimit} pedidos/min`}
                className="tabular-nums text-xs text-[var(--text-dark-secondary)]">
                {remaining !== null ? `${remaining}/${chatLimit} restantes` : `${chatLimit}/min`}
              </span>}
            </div>
            {!help && <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-9 cursor-pointer items-center gap-2 px-1 text-xs text-[var(--text-dark-primary)]">
                <input type="checkbox" checked={includeDay}
                  onChange={event => { setIncludeDay(event.target.checked); setFuture(false); }} className="size-3.5 accent-white" />
                <span>Usar meu dia</span>
              </label>
              <button type="button" className="min-h-9 rounded-lg border border-[var(--surface-dark-border)] px-3 text-xs" aria-pressed={research!==null}
                onClick={()=>setResearch(research===null?"":null)}>{research===null?"Buscar estudos":"Cancelar busca"}</button>
              <ProjectContext value={context} select={setContext}/>
              <Listen key={activeConversation?.id} text={activeConversation?.messages.findLast(m=>m.sender==="assistant")?.content??""}/>
              <Memory value={memory} select={setMemory} />
              {includeDay && <label className="flex min-h-9 items-center gap-2 text-xs">
                <input type="checkbox" checked={future} onChange={e => setFuture(e.target.checked)} />
                Incluir agenda futura neste envio
              </label>}
              {documents.length > 0 && <select aria-label="Documento para a próxima mensagem"
                className="min-h-9 min-w-0 max-w-full truncate rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2 text-xs sm:max-w-56"
                value={selected?.id ?? ""} onChange={e => setDocumentId(e.target.value)}>
                <option value="">Sem documento</option>
                {documents.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}
              </select>}
              {activeConversation && activeConversation.messages.length > 0 && (
                <div role="group" aria-label="Exportar conversa" className="flex items-center divide-x divide-[var(--surface-dark-border)] rounded-lg border border-[var(--surface-dark-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      const md = [
                        `# ${activeConversation.title}`,
                        "",
                        ...activeConversation.messages.map(
                          (m) => `**${m.sender === "user" ? "Você" : "Caderno IA"} (${m.timestamp}):**\n${m.content}`
                        ),
                      ].join("\n\n") + "\n";
                      downloadTextFile(`${activeConversation.id}.md`, md, "text/markdown;charset=utf-8");
                    }}
                    aria-label="Exportar conversa em Markdown"
                    title="Exportar conversa (.md)"
                    className="inline-flex min-h-9 items-center gap-2 px-3 text-xs hover:bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">.md</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadConversationPdf(
                        activeConversation.title,
                        activeConversation.messages
                      );
                    }}
                    aria-label="Baixar conversa em PDF"
                    title="Baixar conversa em PDF"
                    className="inline-flex min-h-9 items-center gap-2 px-3 text-xs hover:bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">PDF</span>
                  </button>
                </div>
              )}
            </div>}

          </div>
          <LocalHelp key={state.user.email} active={help} />
          {!help && <>
          <ChatMessageList
            conversation={activeConversation}
            pending={pending}
            onApplySuggestion={handleApplySuggestion}
            onApplyProposal={(convId, msgId, index) => handleApplyProposal(convId, msgId, index, false)}
            onApplyAndOpenProposal={(convId, msgId, index) => handleApplyProposal(convId, msgId, index, true)}
            onDismissProposal={dismissProposal}
            onQuickPrompt={(prompt) => {
              setDraft(current => [current, prompt].filter(Boolean).join("\n").slice(0, 2000));
              inputRef.current?.focus();
            }}
            onReusePrompt={(text) => {
              setDraft(text);
              inputRef.current?.focus();
            }}
            onCreateSlides={(content) => {
              const rawTitle = activeConversation?.title;
              const title =
                rawTitle && rawTitle !== "Nova conversa"
                  ? rawTitle
                  : "Apresentação";
              setSlidesDeck({
                title,
                slides: parseContentToSlides(title, content),
              });
            }}
            onCreateDocument={(content) => {
              const rawTitle = activeConversation?.title;
              const title =
                rawTitle && rawTitle !== "Nova conversa"
                  ? rawTitle
                  : "Documento";
              setDocPreview({ title, content });
            }}
            onCreateVariation={(label, style) => {
              void sendMessageText(variationCommandFor(label, style), style);
            }}
          />

          {/* Rodapé do chat */}
          <div className="max-h-[50dvh] overflow-y-auto px-4 pb-2 pt-2 [scrollbar-gutter:stable_both-edges] md:px-8 md:pb-3">
            <div className="mx-auto max-w-[46rem]">
              {attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-1 text-xs text-[var(--text-dark-primary)]"
                    >
                      {att.kind === "link" ? (
                        <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <FileText className="h-3 w-3 shrink-0 text-[var(--role-work)]" aria-hidden="true" />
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
                  <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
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

            {selected && <p role="status" className="w-full break-words text-xs text-[var(--text-dark-secondary)]">
              A próxima mensagem envia ao provedor de IA o título e os primeiros {Math.min(6000, selected.content!.length)} caracteres de “{selected.title}”.
            </p>}
            {includeDay && (
              <p className="w-full text-[11px] text-[var(--text-dark-secondary)]">
                Envia ao provedor de IA {future ? "até 30 tarefas de hoje em diante" : "tarefas de hoje"}, hábitos com totais de 7 dias, metas ativas e foco.
              </p>
            )}
            {research!==null&&<label className="mb-2 grid gap-1 text-xs">
              Termos para buscar na Crossref
              <input type="search" maxLength={160} placeholder="Ex.: generative AI productivity" value={research}
                onChange={e=>setResearch(e.target.value)} className="min-h-10 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3"/>
              Só os termos acima vão à Crossref. Escreva a pergunta abaixo. A IA receberá os resumos disponíveis neste envio.
            </label>}
            {context && <p className="text-xs break-words">Próximo envio · {context.split("\n")[0]} ({context.length} caracteres)</p>}
            {memory && <p className="text-xs text-[var(--text-dark-secondary)]">Memória incluída no envio.</p>}
              {draft.startsWith("/") && !draft.includes(" ") && (
                <div
                  role="listbox"
                  aria-label="Comandos rápidos"
                  className="mb-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-2"
                >
                  {SLASH_COMMANDS.filter((item) =>
                    item.cmd.startsWith(draft.toLowerCase())
                  ).map((item) => (
                    <button
                      key={item.cmd}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        setDraft(item.template);
                        if (item.cmd === "/semana" || item.cmd === "/ritmo") {
                          setIncludeDay(true);
                          setFuture(item.cmd === "/semana");
                        }
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-3 py-1 text-xs text-[var(--text-dark-primary)] transition-colors hover:border-white/40 cursor-pointer"
                    >
                      <span className="font-mono font-semibold">
                        {item.cmd}
                      </span>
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
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && draft === "/") setDraft("");
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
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
                  onClick={() => setLinkOpen((open) => !open)}
                  aria-label="Anexar link"
                  title="Anexar link"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                </button>

                {!draft && (
                  <button
                    type="button"
                    aria-label="Mostrar comandos rápidos"
                    onClick={() => {
                      setDraft("/");
                      inputRef.current?.focus();
                    }}
                    className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-xs text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-white"
                  >
                    <kbd className="font-mono">/</kbd>
                    <span className="hidden sm:inline">Atalhos</span>
                  </button>
                )}
                <span className="flex-1" />
                {draft.length > 1400 && (
                  <span className="tabular-nums self-center px-1 text-[10px] text-[var(--text-dark-secondary)]">
                    {draft.length}/2000
                  </span>
                )}

                <Dictation key={activeConversation?.id} append={text => {
                  setDraft(current => [current, text].filter(Boolean).join(" ").slice(0, 2000));
                  inputRef.current?.focus();
                }} />

                <button
                  type="submit"
                  aria-label="Enviar mensagem"
                  disabled={blocked || (research!==null && research.trim().length<3) || (!draft.trim() && attachments.length === 0)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
              <p role="status" className="mt-2 text-center text-[11px] leading-4 text-[var(--text-dark-secondary)]">
                {pending
                  ? "Preparando resposta…"
                  : blocked
                    ? `Tente novamente em ${wait}s.`
                    : "IA ativa (envia até 6 mensagens anteriores) · Confira antes de aplicar."}
              </p>

            </div>
          </div>
          </>}
        </section>
      </div>

      <SlidesPreviewModal
        key={slidesDeck ? slidesDeck.title + slidesDeck.slides.length : "slides-closed"}
        open={slidesDeck !== null}
        onClose={() => setSlidesDeck(null)}
        title={slidesDeck?.title ?? "Apresentação"}
        slides={slidesDeck?.slides ?? []}
        spaces={state.spaces}
        onSaveToLibrary={(spaceId) => {
          if (!slidesDeck) return;
          const markdown = slidesDeck.slides
            .map(
              (s) =>
                `## ${s.title}\n${s.bullets.map((b) => `- ${b}`).join("\n")}`
            )
            .join("\n\n");
          addLibraryItem({
            type: "Documento",
            title: slidesDeck.title,
            subtitle: `Apresentação · ${slidesDeck.slides.length} slides`,
            content: markdown,
            ...(spaceId ? { spaceId } : {}),
          });
          triggerActionCue({
            label: "Salvo na Biblioteca",
            detail: slidesDeck.title,
            role: "work",
            color: "var(--role-work)",
            route: "/biblioteca",
            routeLabel: "Biblioteca",
          });
        }}
      />

      <DocumentPreviewModal
        key={docPreview ? docPreview.title + docPreview.content.slice(0, 24) : "doc-closed"}
        open={docPreview !== null}
        onClose={() => setDocPreview(null)}
        title={docPreview?.title ?? "Documento"}
        content={docPreview?.content ?? ""}
        spaces={state.spaces}
        onSaveToLibrary={(spaceId) => {
          if (!docPreview) return;
          addLibraryItem({
            type: "Documento",
            title: docPreview.title,
            subtitle: "Documento gerado no Chat IA",
            content: docPreview.content,
            ...(spaceId ? { spaceId } : {}),
          });
          triggerActionCue({
            label: "Salvo na Biblioteca",
            detail: docPreview.title,
            role: "work",
            color: "var(--role-work)",
            route: "/biblioteca",
            routeLabel: "Biblioteca",
          });
        }}
      />
    </AppShell>
  );
}
