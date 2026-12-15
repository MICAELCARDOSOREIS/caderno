"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getActionMeta } from "@/shared/lib/assistant-actions";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getSavedChatModel, saveChatModel } from "@/shared/lib/chat-models";
import { getTodayISO } from "@/shared/lib/date";
import { downloadConversationPdf } from "@/shared/lib/pdf-generator";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { StickerStyle } from "@/shared/types/diary";
import type {
  ChatConversation,
  ChatMessage,
  CustomSpace,
  LibraryItem,
} from "@/shared/types/domain";
import { chatUseCases as defaultChatUseCases } from "../di/container";
import {
  ChatRateLimitError,
  type ChatAttachment,
  type ChatModelOption,
  type DocumentPreview,
  type SlidesDeck,
} from "../model/ChatTypes";
import { downloadTextFile } from "../usecase/exportArtifacts";
import type { IChatUseCases } from "../usecase/IChatUseCases";

function formatNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}`;
}

export interface ChatViewModelState {
  userEmail: string;
  userAuthenticated: boolean;
  conversations: ChatConversation[];
  filteredConversations: ChatConversation[];
  activeConversation: ChatConversation | undefined;
  selectedId: string;
  searchQuery: string;
  draft: string;
  attachments: ChatAttachment[];
  linkOpen: boolean;
  linkDraft: string;
  remoteModel: string;
  help: boolean;
  customModels: ChatModelOption[];
  future: boolean;
  documentId: string;
  documents: LibraryItem[];
  selectedDocument: LibraryItem | undefined;
  research: string | null;
  context: string;
  memory: string;
  includeDay: boolean;
  remaining: number | null;
  wait: number;
  blocked: boolean;
  pending: boolean;
  slidesDeck: SlidesDeck | null;
  docPreview: DocumentPreview | null;
  spaces: CustomSpace[];
}

export interface ChatViewModelActions {
  setSearchQuery: (query: string) => void;
  setDraft: (value: string | ((prev: string) => string)) => void;
  appendDraft: (text: string, separator?: string) => void;
  setLinkOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  setLinkDraft: (value: string) => void;
  addFiles: (files: FileList | null) => Promise<void>;
  addLink: () => void;
  removeAttachment: (id: string) => void;
  selectConversation: (id: string) => void;
  selectConversationFromSidebar: (id: string) => void;
  createNewConversation: () => boolean;
  deleteConversation: (id: string) => void;
  selectModel: (key: string) => void;
  setIncludeDay: (checked: boolean) => void;
  setFuture: (checked: boolean) => void;
  setDocumentId: (id: string) => void;
  toggleResearch: () => void;
  setResearch: (value: string | null) => void;
  setContext: (value: string) => void;
  setMemory: (value: string) => void;
  applySlashCommand: (cmd: string, template: string) => void;
  sendMessage: (rawText?: string, styleOverride?: StickerStyle) => Promise<void>;
  createVariation: (label: string, style: StickerStyle) => Promise<void>;
  applySuggestion: (
    conversationId: string,
    messageId: string,
    suggestedTask: NonNullable<ChatMessage["suggestedTask"]>,
  ) => void;
  applyProposal: (
    conversationId: string,
    messageId: string,
    index: number,
  ) => string | null;
  dismissProposal: (
    conversationId: string,
    messageId: string,
    index: number,
  ) => void;
  openSlides: (content: string) => void;
  closeSlides: () => void;
  saveSlidesToLibrary: (spaceId?: string) => void;
  openDocument: (content: string) => void;
  closeDocument: () => void;
  saveDocumentToLibrary: (spaceId?: string) => void;
  exportConversationMarkdown: () => void;
  exportConversationPdf: () => void;
}

/**
 * ViewModel principal da feature Chat IA.
 */
export function useChatViewModel(
  useCases: IChatUseCases = defaultChatUseCases,
): [ChatViewModelState, ChatViewModelActions] {
  const {
    state,
    addChatMessage,
    createConversation,
    deleteConversation: storeDeleteConversation,
    addTask,
    addLibraryItem,
    markSuggestionApplied,
    applyProposal: storeApplyProposal,
    dismissProposal: storeDismissProposal,
    triggerActionCue,
  } = useCaderno();

  const [selectedId, setSelectedId] = useState<string>(
    () => state.conversations[0]?.id ?? "",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const [remoteModel, setRemoteModel] = useState("");
  const [showHelp, setShowHelp] = useState<boolean | null>(null);
  const help = showHelp ?? !remoteModel;
  const [customModels, setCustomModels] = useState<ChatModelOption[]>([]);
  const [future, setFuture] = useState(false);
  const [documentId, setDocumentId] = useState("");
  const [research, setResearch] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [memory, setMemory] = useState("");
  const [includeDay, setIncludeDayState] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  const [pendingByConversation, setPendingByConversation] = useState<
    Record<string, number>
  >({});
  const [slidesDeck, setSlidesDeck] = useState<SlidesDeck | null>(null);
  const [docPreview, setDocPreview] = useState<DocumentPreview | null>(null);

  const documents = useMemo(
    () => state.library.filter((i) => !i.trashed && !i.archived && i.content?.trim()),
    [state.library],
  );
  const selectedDocument = useMemo(
    () => documents.find((i) => i.id === documentId),
    [documents, documentId],
  );

  useEffect(() => {
    const initialConversation = new URLSearchParams(location.search).get("conversa");
    if (initialConversation) {
      setSelectedId(initialConversation);
    }
    try {
      const prefill = sessionStorage.getItem("caderno-chat-prefill");
      if (prefill) {
        setDraft(prefill.slice(0, 2000));
        sessionStorage.removeItem("caderno-chat-prefill");
      }
    } catch {
      // Preferência opcional
    }
  }, []);

  useEffect(() => {
    setCustomModels([]);
    setRemoteModel("");
    setShowHelp(null);
    if (!state.user.authenticated) return;
    const controller = new AbortController();
    useCases
      .loadAiConfig(true, getSavedChatModel(state.user.email), controller.signal)
      .then((result) => {
        if (!controller.signal.aborted && result) {
          setCustomModels(result.models);
          setRemoteModel(result.effectiveModel);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [state.user.authenticated, state.user.email, useCases]);

  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(
      () => setWait((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    if (remaining === null) return;
    const timer = window.setTimeout(() => setRemaining(null), 60000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const blocked = wait > 0;

  const filteredConversations = useMemo(
    () => useCases.filterConversations(state.conversations, searchQuery),
    [state.conversations, searchQuery, useCases],
  );

  const activeConversation = useMemo(
    () =>
      state.conversations.find((c) => c.id === selectedId) ??
      state.conversations[0],
    [state.conversations, selectedId],
  );

  useEffect(() => {
    const key = "caderno-find-chat";
    function locate() {
      const id = sessionStorage.getItem(key);
      if (!id) return;
      if (!state.conversations.some((c) => c.id === id)) return;
      setShowHelp(false);
      setSelectedId(id);
      setResearch(null);
      setContext("");
      setMemory("");
      setIncludeDayState(false);
      setFuture(false);
      setDocumentId("");
      sessionStorage.removeItem(key);
    }
    locate();
    window.addEventListener(key, locate);
    return () => window.removeEventListener(key, locate);
  }, [state.conversations]);

  const activeId = useRef(activeConversation?.id);
  useEffect(() => {
    activeId.current = activeConversation?.id;
  }, [activeConversation?.id]);

  const pending = (pendingByConversation[activeConversation?.id ?? ""] ?? 0) > 0;

  const resetComposeContext = useCallback(() => {
    setDocumentId("");
    setFuture(false);
    setResearch(null);
    setContext("");
    setMemory("");
    setIncludeDayState(false);
  }, []);

  const selectConversation = useCallback(
    (id: string) => {
      resetComposeContext();
      setSelectedId(id);
    },
    [resetComposeContext],
  );

  const selectConversationFromSidebar = useCallback(
    (id: string) => {
      setShowHelp(false);
      selectConversation(id);
    },
    [selectConversation],
  );

  const createNewConversation = useCallback((): boolean => {
    setShowHelp(!remoteModel);
    if (!remoteModel) {
      return false;
    }
    const newId = createConversation("Nova conversa");
    selectConversation(newId);
    setDraft("");
    return true;
  }, [remoteModel, createConversation, selectConversation]);

  const deleteConversation = useCallback(
    (id: string) => {
      storeDeleteConversation(id);
      if (selectedId === id) {
        const next = state.conversations.find((c) => c.id !== id);
        selectConversation(next?.id ?? "");
      }
    },
    [storeDeleteConversation, selectedId, state.conversations, selectConversation],
  );

  const selectModel = useCallback(
    (key: string) => {
      setShowHelp(key === "local");
      if (key !== "local") {
        setRemoteModel(key);
        saveChatModel(state.user.email, key);
      }
      resetComposeContext();
    },
    [state.user.email, resetComposeContext],
  );

  const setIncludeDay = useCallback((checked: boolean) => {
    setIncludeDayState(checked);
    setFuture(false);
  }, []);

  const toggleResearch = useCallback(() => {
    setResearch((prev) => (prev === null ? "" : null));
  }, []);

  const appendDraft = useCallback((text: string, separator = "\n") => {
    setDraft((current) =>
      [current, text].filter(Boolean).join(separator).slice(0, 2000),
    );
  }, []);

  const addFiles = useCallback(async (files: FileList | null) => {
    if (!files?.length) return;
    const added: ChatAttachment[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      let text = "";
      if (
        file.type.startsWith("text/") ||
        /\.(md|txt|csv|json|js|ts|tsx|py|html|css|log)$/i.test(file.name)
      ) {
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
  }, []);

  const addLink = useCallback(() => {
    const raw = linkDraft.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setAttachments((prev) =>
      [
        ...prev,
        {
          id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: "link" as const,
          label: normalized,
          content: `[Link: ${normalized}]`,
        },
      ].slice(0, 5),
    );
    setLinkDraft("");
    setLinkOpen(false);
  }, [linkDraft]);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const applySlashCommand = useCallback((cmd: string, template: string) => {
    setDraft(template);
    if (cmd === "/semana" || cmd === "/ritmo") {
      setIncludeDayState(true);
      setFuture(cmd === "/semana");
    }
  }, []);

  const sendMessage = useCallback(
    async (rawText = draft, styleOverride?: StickerStyle) => {
      const figure = useCases.isFigureMessage(rawText, research, styleOverride);
      const content = useCases.prepareOutgoingContent(rawText, attachments);
      if (!content || (research !== null && research.trim().length < 3)) return;
      if (blocked) {
        setDraft(rawText.trim());
        return;
      }
      if (!remoteModel) return;

      const currentDocId = selectedDocument?.id;
      const currentResearch = research?.trim() || undefined;
      const currentContext = context;
      const currentMemory = memory;
      const currentIncludeDay = includeDay;
      const currentFuture = future;

      setDocumentId("");
      setResearch(null);
      setContext("");
      setFuture(false);

      let targetId = activeConversation?.id;
      if (!targetId) {
        targetId = createConversation(content.slice(0, 32));
        setSelectedId(targetId);
        activeId.current = targetId;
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

      const history = (activeConversation?.messages ?? []).slice(-6).map((m) => ({
        role: m.sender,
        content: m.content.slice(0, 2000),
      }));

      try {
        const data = await useCases.sendMessage({
          model: remoteModel,
          content,
          history,
          figure,
          styleOverride,
          includeDay: currentIncludeDay,
          future: currentFuture,
          documentId: currentDocId,
          research: currentResearch,
          context: currentContext || undefined,
          memory: currentMemory || undefined,
        });

        if (typeof data.remaining === "number") {
          setRemaining(data.remaining);
        }

        if (data.local) {
          const fallback = useCases.resolveFallbackMessage(figure, content);
          addChatMessage(targetId, {
            sender: "assistant",
            timestamp: formatNowTime(),
            ...fallback,
          });
        } else {
          addChatMessage(targetId, {
            sender: "assistant",
            content: data.content ?? "",
            art: data.art,
            suggestedTask: data.suggestedTask,
            proposals: data.proposals,
            timestamp: formatNowTime(),
          });
        }
      } catch (error) {
        if (error instanceof ChatRateLimitError) {
          setWait(error.retryAfter);
          setRemaining(null);
          addChatMessage(targetId, {
            sender: "assistant",
            timestamp: formatNowTime(),
            content: error.message,
          });
          if (activeId.current === targetId) {
            setDraft((current) => current || content);
          }
          return;
        }

        const failure =
          error instanceof DomainError
            ? error.message
            : "Não foi possível conectar à IA. Confira a conexão e tente novamente.";
        if (activeId.current === targetId) {
          setDraft((current) => current || content);
        }
        addChatMessage(targetId, {
          sender: "assistant",
          timestamp: formatNowTime(),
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
    },
    [
      draft,
      research,
      attachments,
      blocked,
      remoteModel,
      selectedDocument?.id,
      context,
      memory,
      includeDay,
      future,
      activeConversation,
      createConversation,
      addChatMessage,
      useCases,
    ],
  );

  const createVariation = useCallback(
    async (label: string, style: StickerStyle) => {
      await sendMessage(useCases.buildVariationCommand(label, style), style);
    },
    [sendMessage, useCases],
  );

  const applySuggestion = useCallback(
    (
      conversationId: string,
      messageId: string,
      suggestedTask: NonNullable<ChatMessage["suggestedTask"]>,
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
        color:
          suggestedTask.category === "personal"
            ? "var(--role-personal)"
            : "var(--role-work)",
        route: "/agenda",
        routeLabel: "Agenda",
      });
    },
    [addTask, markSuggestionApplied, triggerActionCue],
  );

  const applyProposal = useCallback(
    (conversationId: string, messageId: string, index: number): string | null => {
      const conv = state.conversations.find((c) => c.id === conversationId);
      const proposal = conv?.messages.find((m) => m.id === messageId)?.proposals?.[index];
      storeApplyProposal(conversationId, messageId, index);
      if (!proposal) return null;
      const meta = getActionMeta(proposal.action);
      triggerActionCue({
        label: meta.label,
        detail: meta.title,
        role: meta.role,
        color: meta.color,
        route: meta.route,
        routeLabel: meta.routeLabel,
      });
      return meta.route;
    },
    [state.conversations, storeApplyProposal, triggerActionCue],
  );

  const dismissProposal = useCallback(
    (conversationId: string, messageId: string, index: number) => {
      storeDismissProposal(conversationId, messageId, index);
    },
    [storeDismissProposal],
  );

  const openSlides = useCallback(
    (content: string) => {
      setSlidesDeck(useCases.buildSlidesDeck(activeConversation?.title, content));
    },
    [activeConversation?.title, useCases],
  );

  const closeSlides = useCallback(() => setSlidesDeck(null), []);

  const saveSlidesToLibrary = useCallback(
    (spaceId?: string) => {
      if (!slidesDeck) return;
      addLibraryItem({
        type: "Documento",
        title: slidesDeck.title,
        subtitle: `Apresentação · ${slidesDeck.slides.length} slides`,
        content: useCases.buildSlidesMarkdown(slidesDeck),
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
    },
    [slidesDeck, addLibraryItem, triggerActionCue, useCases],
  );

  const openDocument = useCallback(
    (content: string) => {
      const rawTitle = activeConversation?.title;
      const title =
        rawTitle && rawTitle !== "Nova conversa" ? rawTitle : "Documento";
      setDocPreview({ title, content });
    },
    [activeConversation?.title],
  );

  const closeDocument = useCallback(() => setDocPreview(null), []);

  const saveDocumentToLibrary = useCallback(
    (spaceId?: string) => {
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
    },
    [docPreview, addLibraryItem, triggerActionCue],
  );

  const exportConversationMarkdown = useCallback(() => {
    if (!activeConversation) return;
    const md = useCases.buildMarkdownTranscript(activeConversation);
    downloadTextFile(`${activeConversation.id}.md`, md, "text/markdown;charset=utf-8");
  }, [activeConversation, useCases]);

  const exportConversationPdf = useCallback(() => {
    if (!activeConversation) return;
    downloadConversationPdf(
      activeConversation.title,
      activeConversation.messages,
    );
  }, [activeConversation]);

  const vmState: ChatViewModelState = {
    userEmail: state.user.email,
    userAuthenticated: state.user.authenticated,
    conversations: state.conversations,
    filteredConversations,
    activeConversation,
    selectedId,
    searchQuery,
    draft,
    attachments,
    linkOpen,
    linkDraft,
    remoteModel,
    help,
    customModels,
    future,
    documentId,
    documents,
    selectedDocument,
    research,
    context,
    memory,
    includeDay,
    remaining,
    wait,
    blocked,
    pending,
    slidesDeck,
    docPreview,
    spaces: state.spaces,
  };

  const actions: ChatViewModelActions = {
    setSearchQuery,
    setDraft,
    appendDraft,
    setLinkOpen,
    setLinkDraft,
    addFiles,
    addLink,
    removeAttachment,
    selectConversation,
    selectConversationFromSidebar,
    createNewConversation,
    deleteConversation,
    selectModel,
    setIncludeDay,
    setFuture,
    setDocumentId,
    toggleResearch,
    setResearch,
    setContext,
    setMemory,
    applySlashCommand,
    sendMessage,
    createVariation,
    applySuggestion,
    applyProposal,
    dismissProposal,
    openSlides,
    closeSlides,
    saveSlidesToLibrary,
    openDocument,
    closeDocument,
    saveDocumentToLibrary,
    exportConversationMarkdown,
    exportConversationPdf,
  };

  return [vmState, actions];
}
