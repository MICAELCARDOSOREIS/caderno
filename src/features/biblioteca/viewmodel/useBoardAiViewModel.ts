"use client";

import { useEffect, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { effectiveModel, getSavedChatModel, saveChatModel } from "@/shared/lib/chat-models";
import type { LibraryItem } from "@/shared/types/domain";
import { boardUseCases as defaultBoardUseCases } from "../di/container";
import { BOARD_AI_ACTIONS } from "../model/boardConstants";
import type {
  AiConfigModel,
  BoardAiAction,
  BoardAiExternalRequest,
  BoardAiResult,
} from "../model/libraryTypes";
import type { IBoardUseCases } from "../usecase/BoardUseCases";

export function useBoardAiViewModel(
  boardTitle: string,
  selectedItems: LibraryItem[],
  boardUseCases: IBoardUseCases = defaultBoardUseCases,
  initialAction: BoardAiAction = "mindmap",
) {
  const { state } = useCaderno();
  const [action, setAction] = useState<BoardAiAction>(initialAction);
  const [prompt, setPrompt] = useState("");
  const [approvedContextKey, setApprovedContextKey] = useState("");
  const [model, setModel] = useState("local");
  const [customModels, setCustomModels] = useState<AiConfigModel[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<BoardAiResult | null>(null);
  const [externalRequest, setExternalRequest] = useState<BoardAiExternalRequest | null>(null);
  const [approvedExternalKey, setApprovedExternalKey] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void boardUseCases
      .getAiConfig(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.models) && data.models.length) {
          setCustomModels(data.models);
          const preferred = effectiveModel(getSavedChatModel(state.user.email), {
            models: data.models,
          });
          if (preferred) setModel(preferred);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [boardUseCases, state.user.email]);

  const currentAction = BOARD_AI_ACTIONS.find((a) => a.id === action)!;
  const needsSelection = Boolean("needsSelection" in currentAction && currentAction.needsSelection);
  const selectionMissing = needsSelection && selectedItems.length === 0;
  const localContextKey = JSON.stringify([
    action,
    selectedItems.map((item) => [item.id, item.title, item.content ?? ""]),
  ]);
  const contextBlocked =
    needsSelection && model === "local" && approvedContextKey !== localContextKey;
  const externalInstruction = boardUseCases.buildExternalAiInstruction(
    action,
    prompt,
    selectedItems,
    boardTitle,
  );
  const currentExternalKey = JSON.stringify([action, model, externalInstruction]);
  const externalRequestIsCurrent = externalRequest?.key === currentExternalKey;

  useEffect(() => {
    setApprovedContextKey("");
  }, [localContextKey]);

  useEffect(() => {
    setApprovedExternalKey("");
  }, [currentExternalKey]);

  function selectAction(nextAction: BoardAiAction) {
    setAction(nextAction);
    setPreview(null);
    setExternalRequest(null);
    setApprovedContextKey("");
    setApprovedExternalKey("");
    setError("");
  }

  function selectModel(nextModel: string) {
    setModel(nextModel);
    if (nextModel !== "local") saveChatModel(state.user.email, nextModel);
  }

  async function generate() {
    if (pending || selectionMissing || contextBlocked) return;
    setError("");
    const localFallback = boardUseCases.buildLocalAiResult(
      action,
      prompt,
      selectedItems,
      boardTitle,
    );

    if (model === "local" || action === "cluster") {
      setPreview(localFallback);
      setExternalRequest(null);
      return;
    }

    setPreview(null);
    setApprovedExternalKey("");
    setExternalRequest({
      model,
      instruction: externalInstruction,
      key: currentExternalKey,
    });
  }

  async function sendExternalRequest() {
    if (
      pending ||
      !externalRequest ||
      !externalRequestIsCurrent ||
      approvedExternalKey !== externalRequest.key
    ) {
      return;
    }
    setError("");
    setPending(true);
    try {
      const { result, usedFallback } = await boardUseCases.runExternalAi(
        action,
        prompt,
        selectedItems,
        boardTitle,
        externalRequest,
      );
      setPreview(result);
      setExternalRequest(null);
      setApprovedExternalKey("");
      if (usedFallback) {
        setError("Modelo externo indisponível; prévia gerada no modo local.");
      }
    } finally {
      setPending(false);
    }
  }

  return [
    {
      action,
      currentAction,
      needsSelection,
      selectionMissing,
      localContextKey,
      contextBlocked,
      prompt,
      approvedContextKey,
      model,
      customModels,
      pending,
      error,
      preview,
      externalRequest,
      externalRequestIsCurrent,
      approvedExternalKey,
    },
    {
      selectAction,
      setPrompt,
      setApprovedContextKey,
      selectModel,
      generate,
      setApprovedExternalKey,
      sendExternalRequest,
      clearPreview: () => setPreview(null),
    },
  ] as const;
}
