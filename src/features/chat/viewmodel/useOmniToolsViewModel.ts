"use client";

import { useCallback, useState } from "react";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { chatUseCases as defaultChatUseCases } from "../di/container";
import type { OmniTool } from "../model/ChatTypes";
import type { IChatUseCases } from "../usecase/IChatUseCases";

export interface OmniToolsState {
  open: boolean;
  token: string;
  tools: OmniTool[];
  selectedToolName: string;
  currentTool: OmniTool | undefined;
  args: string;
  busy: boolean;
  error: string;
  output: string;
}

export interface OmniToolsActions {
  openModal: () => void;
  closeModal: () => void;
  setToken: (token: string) => void;
  selectTool: (name: string) => void;
  setArgs: (args: string) => void;
  listTools: () => Promise<void>;
  executeTool: () => Promise<void>;
  insertOutput: () => void;
}

/**
 * ViewModel para descoberta e execução de ferramentas MCP do OmniRoute.
 */
export function useOmniToolsViewModel(
  onInsert: (text: string) => void,
  useCases: IChatUseCases = defaultChatUseCases,
): [OmniToolsState, OmniToolsActions] {
  const [open, setOpen] = useState(false);
  const [token, setTokenState] = useState("");
  const [tools, setTools] = useState<OmniTool[]>([]);
  const [selectedToolName, setSelectedToolName] = useState("");
  const [args, setArgs] = useState("{}");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState("");

  const currentTool = tools.find((t) => t.name === selectedToolName);

  const resetPanelState = useCallback(() => {
    setTokenState("");
    setTools([]);
    setSelectedToolName("");
    setArgs("{}");
    setBusy(false);
    setError("");
    setOutput("");
  }, []);

  const openModal = useCallback(() => {
    setOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setOpen(false);
    resetPanelState();
  }, [resetPanelState]);

  const setToken = useCallback((value: string) => {
    setTokenState(value);
    setTools([]);
    setSelectedToolName("");
    setOutput("");
    setArgs("{}");
  }, []);

  const selectTool = useCallback((name: string) => {
    setSelectedToolName(name);
    setArgs("{}");
    setOutput("");
    setError("");
  }, []);

  const listTools = useCallback(async () => {
    setError("");
    setOutput("");
    setBusy(true);
    try {
      const nextTools = await useCases.listOmniTools(token);
      setTools(nextTools);
      if (!nextTools.length) {
        setError("A chave não disponibilizou ferramentas.");
      }
    } catch (err) {
      setError(
        err instanceof DomainError
          ? err.message
          : "Falha de conexão. Confira o resultado antes de repetir a operação.",
      );
    } finally {
      setBusy(false);
    }
  }, [token, useCases]);

  const executeTool = useCallback(async () => {
    if (!selectedToolName) return;
    setError("");
    setOutput("");
    setBusy(true);
    try {
      const result = await useCases.executeOmniTool(token, selectedToolName, args);
      if (result.failed) {
        setError("A ferramenta informou um erro.");
      }
      setOutput(result.output);
    } catch (err) {
      setError(
        err instanceof DomainError
          ? err.message
          : "Falha de conexão. Confira o resultado antes de repetir a operação.",
      );
    } finally {
      setBusy(false);
    }
  }, [args, selectedToolName, token, useCases]);

  const insertOutput = useCallback(() => {
    onInsert(output.slice(0, 1800));
    closeModal();
  }, [closeModal, onInsert, output]);

  return [
    {
      open,
      token,
      tools,
      selectedToolName,
      currentTool,
      args,
      busy,
      error,
      output,
    },
    {
      openModal,
      closeModal,
      setToken,
      selectTool,
      setArgs,
      listTools,
      executeTool,
      insertOutput,
    },
  ];
}
