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
  ChatMode,
  CustomSpace,
  LibraryItem,
} from "@/shared/types/domain";
import { chatUseCases as defaultChatUseCases } from "../di/container";
import {
  ChatAbortedError,
  ChatRateLimitError,
  type ChatAttachment,
  type ChatHistoryEntry,
  type ChatModelOption,
  type DocumentPreview,
  type SlidesDeck,
} from "../model/ChatTypes";
import { downloadTextFile } from "../usecase/exportArtifacts";
import {
  extractAttachmentText,
  isSupportedImageFile,
  readImageAsDataUrl,
} from "../usecase/extractAttachmentText";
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
  streamingText: string;
  conversationMode: ChatMode;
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
  addPastedText: (text: string) => void;
  addLink: () => void;
  removeAttachment: (id: string) => void;
  selectConversation: (id: string) => void;
  selectConversationFromSidebar: (id: string) => void;
  createNewConversation: () => boolean;
  renameConversation: (id: string, title: string) => void;
  togglePinConversation: (id: string) => void;
  setConversationMode: (mode: ChatMode) => void;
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
  sendMessage: (
    rawText?: string,
    styleOverride?: StickerStyle,
    overrideAttachments?: ChatAttachment[],
    overrideHistory?: ChatHistoryEntry[],
  ) => Promise<void>;
  cancelPending: () => void;
  regenerateLastReply: () => Promise<void>;
  continueLastReply: () => Promise<void>;
  editAndResendMessage: (
    conversationId: string,
    messageId: string,
    newContent: string,
  ) => Promise<void>;
  createVariation: (label: string, style: StickerStyle) => Promise<void>;
  saveReplyAsIdea: (content: string) => void;
  saveReplyAsSpaceNote: (content: string, spaceId: string) => void;
  summarizeConversation: () => Promise<void>;
  autoTitleConversation: () => void;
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
  saveConversationToLibrary: () => void;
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
    renameConversation: storeRenameConversation,
    togglePinConversation: storeTogglePinConversation,
    setConversationMode: storeSetConversationMode,
    truncateConversationFrom,
    deleteConversation: storeDeleteConversation,
    addTask,
    addIdea,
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
  const [draftMode, setDraftMode] = useState<ChatMode>("editorial");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  const [pendingByConversation, setPendingByConversation] = useState<
    Record<string, number>
  >({});
  const [streamingByConversation, setStreamingByConversation] = useState<
    Record<string, string>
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

  const pendingControllersRef = useRef<Map<string, AbortController>>(new Map());
  useEffect(() => {
    const controllers = pendingControllersRef.current;
    return () => {
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
    };
  }, []);

  const pending = (pendingByConversation[activeConversation?.id ?? ""] ?? 0) > 0;
  const streamingText = streamingByConversation[activeConversation?.id ?? ""] ?? "";
  const conversationMode: ChatMode = activeConversation?.mode ?? draftMode;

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

  const renameConversation = useCallback(
    (id: string, title: string) => {
      storeRenameConversation(id, title);
    },
    [storeRenameConversation],
  );

  const togglePinConversation = useCallback(
    (id: string) => {
      storeTogglePinConversation(id);
    },
    [storeTogglePinConversation],
  );

  const setConversationMode = useCallback(
    (mode: ChatMode) => {
      setDraftMode(mode);
      if (activeConversation?.id) {
        storeSetConversationMode(activeConversation.id, mode);
      }
    },
    [activeConversation?.id, storeSetConversationMode],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      pendingControllersRef.current.get(id)?.abort();
      pendingControllersRef.current.delete(id);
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
      if (isSupportedImageFile(file)) {
        const imageDataUrl = await readImageAsDataUrl(file);
        if (imageDataUrl) {
          added.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "image",
            label: file.name,
            content: "",
            imageDataUrl,
          });
        } else {
          added.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "file",
            label: `${file.name} (imagem acima de 2 MB)`,
            content: `[Imagem não anexada: ${file.name} excede o limite de 2 MB]`,
          });
        }
        continue;
      }
      const { text, notice } = await extractAttachmentText(file);
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      added.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: "file",
        label: notice ? `${file.name} (${notice})` : file.name,
        content: text
          ? `[Arquivo: ${file.name}]\n${text}`
          : `[Arquivo: ${file.name} (${sizeKb} KB${notice ? ` — ${notice}` : ""})]`,
      });
    }
    setAttachments((prev) => [...prev, ...added].slice(0, 5));
  }, []);

  const addPastedText = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const excerpt = trimmed.slice(0, 1200);
    setAttachments((prev) =>
      [
        ...prev,
        {
          id: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: "file" as const,
          label: `Texto colado (${trimmed.length} caracteres)`,
          content: `[Texto colado]\n${excerpt}`,
        },
      ].slice(0, 5),
    );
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
    if (cmd === "/estudo") {
      setResearch((prev) => prev ?? "");
    }
  }, []);

  const cancelPending = useCallback(() => {
    const id = activeId.current;
    if (!id) return;
    pendingControllersRef.current.get(id)?.abort();
  }, []);

  const sendMessage = useCallback(
    async (
      rawText = draft,
      styleOverride?: StickerStyle,
      overrideAttachments?: ChatAttachment[],
      overrideHistory?: ChatHistoryEntry[],
    ) => {
      if (activeConversation?.id && (pendingByConversation[activeConversation.id] ?? 0) > 0) {
        return;
      }
      const rawDraft = rawText.trim();
      const activeAttachments = overrideAttachments ?? attachments;
      const attachedImages = activeAttachments
        .filter((a) => a.kind === "image" && Boolean(a.imageDataUrl))
        .map((a) => a.imageDataUrl!)
        .slice(0, 2);
      const textAttachments = activeAttachments.filter((a) => a.kind !== "image");
      const figure =
        attachedImages.length === 0 &&
        useCases.isFigureMessage(rawText, research, styleOverride);
      const preparedContent = useCases.prepareOutgoingContent(rawText, textAttachments);
      const content =
        preparedContent || (attachedImages.length > 0 ? "Analise a imagem anexada." : "");
      if (!content || (research !== null && research.trim().length < 3)) return;
      if (blocked) {
        if (overrideAttachments === undefined) {
          setDraft(rawDraft);
        }
        return;
      }
      if (!remoteModel) return;

      const currentDocId = selectedDocument?.id;
      const currentResearch = research;
      const currentResearchQuery = research?.trim() || undefined;
      const currentContext = context;
      const currentMemory = memory;
      const currentIncludeDay = includeDay;
      const currentFuture = future;

      setDocumentId("");
      setResearch(null);
      setContext("");
      setFuture(false);

      let targetId = activeConversation?.id;
      const activeMode: ChatMode = activeConversation?.mode ?? draftMode;
      if (!targetId) {
        targetId = createConversation(content.slice(0, 32));
        if (activeMode !== "editorial") {
          storeSetConversationMode(targetId, activeMode);
        }
        setSelectedId(targetId);
        activeId.current = targetId;
      }

      const history =
        overrideHistory ??
        (activeConversation?.messages ?? [])
          .filter((m) => m.content.trim().length > 0)
          .slice(-6)
          .map((m) => ({
            role: m.sender,
            content: m.content.slice(0, 2000),
          }));

      addChatMessage(targetId, {
        sender: "user",
        content,
        ...(attachedImages.length > 0 ? { images: attachedImages } : {}),
        timestamp: formatNowTime(),
      });

      if (overrideAttachments === undefined) {
        setDraft("");
        setAttachments([]);
        setLinkOpen(false);
      }
      setPendingByConversation((prev) => ({
        ...prev,
        [targetId]: (prev[targetId] ?? 0) + 1,
      }));
      setStreamingByConversation((prev) => ({ ...prev, [targetId]: "" }));

      const controller = new AbortController();
      pendingControllersRef.current.set(targetId, controller);

      const restoreCompose = () => {
        if (activeId.current !== targetId) return;
        if (overrideAttachments === undefined) {
          if (rawDraft) {
            setDraft((current) => current || rawDraft);
          }
          if (activeAttachments.length > 0) {
            setAttachments((current) => (current.length ? current : activeAttachments));
          }
        }
        if (currentDocId) setDocumentId((current) => current || currentDocId);
        if (currentResearch !== null) setResearch((current) => current ?? currentResearch);
        if (currentContext) setContext((current) => current || currentContext);
        if (currentFuture) setFuture(true);
      };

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
          research: currentResearchQuery,
          context: currentContext || undefined,
          memory: currentMemory || undefined,
          mode: activeMode,
          ...(attachedImages.length > 0 ? { images: attachedImages } : {}),
          signal: controller.signal,
          onStreamDelta: (partialText) => {
            if (controller.signal.aborted) return;
            setStreamingByConversation((prev) =>
              prev[targetId] === partialText ? prev : { ...prev, [targetId]: partialText },
            );
          },
        });

        if (controller.signal.aborted) {
          restoreCompose();
          return;
        }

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
        if (
          error instanceof ChatAbortedError ||
          controller.signal.aborted ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          restoreCompose();
          return;
        }

        if (error instanceof ChatRateLimitError) {
          setWait(error.retryAfter);
          setRemaining(null);
          addChatMessage(targetId, {
            sender: "assistant",
            timestamp: formatNowTime(),
            content: error.message,
          });
          restoreCompose();
          return;
        }

        const failure =
          error instanceof DomainError
            ? error.message
            : "Não foi possível conectar à IA. Confira a conexão e tente novamente.";
        restoreCompose();
        addChatMessage(targetId, {
          sender: "assistant",
          timestamp: formatNowTime(),
          content: failure,
        });
      } finally {
        if (pendingControllersRef.current.get(targetId) === controller) {
          pendingControllersRef.current.delete(targetId);
        }
        setStreamingByConversation((prev) => {
          if (!(targetId in prev)) return prev;
          const rest = { ...prev };
          delete rest[targetId];
          return rest;
        });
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
      draftMode,
      activeConversation,
      pendingByConversation,
      createConversation,
      storeSetConversationMode,
      addChatMessage,
      useCases,
    ],
  );

  const regenerateLastReply = useCallback(async () => {
    const lastUser = activeConversation?.messages.findLast(
      (m) => m.sender === "user" && m.content.trim().length > 0,
    );
    if (!lastUser) return;
    await sendMessage(lastUser.content, undefined, []);
  }, [activeConversation?.messages, sendMessage]);

  const continueLastReply = useCallback(async () => {
    const lastAssistant = activeConversation?.messages.findLast(
      (m) => m.sender === "assistant",
    );
    if (!lastAssistant) return;
    await sendMessage(
      "Continue de onde parou, sem repetir o que já foi escrito.",
      undefined,
      [],
    );
  }, [activeConversation?.messages, sendMessage]);

  const editAndResendMessage = useCallback(
    async (conversationId: string, messageId: string, newContent: string) => {
      const trimmed = newContent.trim();
      if (!trimmed) return;
      const conv = state.conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const idx = conv.messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return;
      const priorHistory: ChatHistoryEntry[] = conv.messages
        .slice(0, idx)
        .filter((m) => m.content.trim().length > 0)
        .slice(-6)
        .map((m) => ({
          role: m.sender,
          content: m.content.slice(0, 2000),
        }));
      truncateConversationFrom(conversationId, messageId);
      await sendMessage(trimmed, undefined, [], priorHistory);
    },
    [state.conversations, truncateConversationFrom, sendMessage],
  );

  const saveReplyAsIdea = useCallback(
    (content: string) => {
      const firstLine = content
        .split("\n")
        .map((l) => l.replace(/^#+\s*/, "").trim())
        .find(Boolean);
      const title = (firstLine || activeConversation?.title || "Ideia do Chat IA").slice(0, 90);
      addIdea({
        title,
        content: content.trim().slice(0, 800),
        category: "personal",
        pinned: false,
        draft: false,
      });
      triggerActionCue({
        label: "Salvo em Ideias",
        detail: title,
        role: "personal",
        color: "var(--role-personal)",
        route: "/ideias",
        routeLabel: "Ideias",
      });
    },
    [activeConversation?.title, addIdea, triggerActionCue],
  );

  const saveReplyAsSpaceNote = useCallback(
    (content: string, spaceId: string) => {
      const firstLine = content
        .split("\n")
        .map((l) => l.replace(/^#+\s*/, "").trim())
        .find(Boolean);
      const title = (firstLine || activeConversation?.title || "Nota do Chat IA").slice(0, 90);
      const spaceName = state.spaces.find((s) => s.id === spaceId)?.name ?? "Espaço";
      addLibraryItem({
        type: "Documento",
        title,
        subtitle: `Nota do Chat IA · ${spaceName}`,
        content: content.trim(),
        spaceId,
      });
      triggerActionCue({
        label: `Salvo em ${spaceName}`,
        detail: title,
        role: "work",
        color: "var(--role-work)",
        route: "/biblioteca",
        routeLabel: "Biblioteca",
      });
    },
    [activeConversation?.title, state.spaces, addLibraryItem, triggerActionCue],
  );

  const summarizeConversation = useCallback(async () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    await sendMessage(
      "Resuma os pontos principais, decisões e próximos passos desta conversa em até 5 tópicos objetivos.",
      undefined,
      [],
    );
  }, [activeConversation, sendMessage]);

  const autoTitleConversation = useCallback(() => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const seedMessage =
      activeConversation.messages.find((m) => m.sender === "user" && m.content.trim()) ??
      activeConversation.messages.find((m) => m.content.trim());
    if (!seedMessage) return;
    const cleaned = seedMessage.content
      .replace(/^\[(?:Arquivo|Texto colado|Link):[^\]]*\]\s*/i, "")
      .replace(/^\/[a-z]+\s*/i, "")
      .replace(/^#+\s*/, "")
      .replace(/\s+/g, " ")
      .trim();
    const generated = (cleaned || "Conversa do Chat IA").slice(0, 48).trim();
    if (generated) {
      storeRenameConversation(activeConversation.id, generated);
    }
  }, [activeConversation, storeRenameConversation]);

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

  const saveConversationToLibrary = useCallback(() => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const title =
      activeConversation.title && activeConversation.title !== "Nova conversa"
        ? activeConversation.title
        : activeConversation.messages.find((m) => m.sender === "user")?.content.split("\n")[0].slice(0, 80) ||
          "Conversa do Chat IA";
    addLibraryItem({
      type: "Documento",
      title,
      subtitle: `Conversa do Chat IA · ${activeConversation.messages.length} mensagens`,
      content: useCases.buildMarkdownTranscript(activeConversation),
    });
    triggerActionCue({
      label: "Salvo na Biblioteca",
      detail: title,
      role: "work",
      color: "var(--role-work)",
      route: "/biblioteca",
      routeLabel: "Biblioteca",
    });
  }, [activeConversation, addLibraryItem, triggerActionCue, useCases]);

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
    streamingText,
    conversationMode,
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
    addPastedText,
    addLink,
    removeAttachment,
    selectConversation,
    selectConversationFromSidebar,
    createNewConversation,
    renameConversation,
    togglePinConversation,
    setConversationMode,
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
    cancelPending,
    regenerateLastReply,
    continueLastReply,
    editAndResendMessage,
    createVariation,
    saveReplyAsIdea,
    saveReplyAsSpaceNote,
    summarizeConversation,
    autoTitleConversation,
    applySuggestion,
    applyProposal,
    dismissProposal,
    openSlides,
    closeSlides,
    saveSlidesToLibrary,
    openDocument,
    closeDocument,
    saveDocumentToLibrary,
    saveConversationToLibrary,
    exportConversationMarkdown,
    exportConversationPdf,
  };

  return [vmState, actions];
}
