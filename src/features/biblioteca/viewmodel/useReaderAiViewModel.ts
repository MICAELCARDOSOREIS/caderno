"use client";

import { useEffect, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { effectiveModel, getSavedChatModel, saveChatModel } from "@/shared/lib/chat-models";
import { readerUseCases as defaultReaderUseCases } from "../di/container";
import type { AiConfigModel } from "../model/libraryTypes";
import type { IReaderUseCases } from "../usecase/ReaderUseCases";

export function useReaderAiViewModel(
  params: {
    title: string;
    content: string;
    selectedText: string;
    editable: boolean;
    writeDirectly?: boolean;
    autoInstruction?: { id: number; instruction: string } | null;
    onInsert?: (text: string) => void;
  },
  readerUseCases: IReaderUseCases = defaultReaderUseCases,
) {
  const { state } = useCaderno();
  const [prompt, setPrompt] = useState("");
  const [inserted, setInserted] = useState(false);
  const latest = useRef({ content: params.content, onInsert: params.onInsert });
  useEffect(() => {
    latest.current = { content: params.content, onInsert: params.onInsert };
  }, [params.content, params.onInsert]);
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [model, setModel] = useState("");
  const [customModels, setCustomModels] = useState<AiConfigModel[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const lastAutoId = useRef<number | null>(null);

  useEffect(() => {
    setCustomModels([]);
    setModel("");
    const controller = new AbortController();
    void readerUseCases
      .getAiConfig(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.models)) {
          setCustomModels(data.models);
          setModel(effectiveModel(getSavedChatModel(state.user.email), { models: data.models }));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [readerUseCases, state.user.email]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const hasSelection = params.selectedText.trim().length > 0;

  async function runInstruction(instruction: string, direct = false) {
    const clean = instruction.trim();
    if (!clean || pending || !model) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPending(true);
    setInserted(false);
    setReply("");
    setError("");

    try {
      const result = await readerUseCases.runAiInstruction({
        title: params.title,
        content: params.content,
        selectedText: params.selectedText,
        instruction: clean,
        model,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (
        direct &&
        params.writeDirectly &&
        params.editable &&
        !hasSelection &&
        latest.current.onInsert &&
        latest.current.content === params.content
      ) {
        latest.current.onInsert(result);
        setInserted(true);
      } else {
        setReply(result);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Erro ao consultar a IA.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  useEffect(() => {
    if (
      model &&
      params.autoInstruction &&
      params.autoInstruction.id !== lastAutoId.current
    ) {
      lastAutoId.current = params.autoInstruction.id;
      void runInstruction(params.autoInstruction.instruction);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.autoInstruction, model]);

  async function copyReply() {
    if (!reply) return;
    await navigator.clipboard?.writeText(reply).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function changeModel(next: string) {
    setModel(next);
    saveChatModel(state.user.email, next);
  }

  return [
    {
      prompt,
      inserted,
      reply,
      pending,
      error,
      copied,
      model,
      customModels,
      hasSelection,
    },
    {
      setPrompt,
      changeModel,
      runInstruction,
      copyReply,
      clearReply: () => setReply(""),
    },
  ] as const;
}
