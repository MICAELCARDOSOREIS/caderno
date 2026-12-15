"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { settingsUseCases as defaultSettingsUseCases } from "@/features/configuracoes/di/container";
import type {
  McpAccessLevel,
  McpDraft,
  McpStatus,
} from "@/features/configuracoes/model/SettingsTypes";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";

export interface McpAccessViewModelState {
  status: McpStatus | undefined;
  token: string;
  level: McpAccessLevel;
  busy: boolean;
  message: string;
}

export interface McpAccessViewModelActions {
  loadStatus: () => Promise<boolean>;
  issueToken: (password: string) => Promise<boolean>;
  revokeAccess: () => Promise<boolean>;
  discardDraft: (id: string) => Promise<boolean>;
  sendDraftToChat: (draft: McpDraft) => Promise<boolean>;
  setLevel: (level: McpAccessLevel) => void;
  hideToken: () => void;
  copyToken: () => Promise<void>;
}

/**
 * ViewModel do módulo de acesso MCP externo.
 */
export function useMcpAccessViewModel(
  useCases: ISettingsUseCases = defaultSettingsUseCases,
): [McpAccessViewModelState, McpAccessViewModelActions] {
  const { createConversation, addChatMessage } = useCaderno();
  const [status, setStatus] = useState<McpStatus | undefined>(undefined);
  const [token, setToken] = useState("");
  const [level, setLevel] = useState<McpAccessLevel>("full");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadStatus = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    setMessage("");
    try {
      const next = await useCases.loadMcpStatus();
      setStatus(next);
      return true;
    } catch (err) {
      setMessage(
        err instanceof DomainError
          ? err.message
          : "Não foi possível consultar o acesso MCP.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }, [useCases]);

  const issueToken = useCallback(
    async (password: string): Promise<boolean> => {
      setBusy(true);
      setMessage("");
      try {
        const result = await useCases.issueMcpToken({ password, level });
        setToken(result.token);
        setStatus(result.status);
        return true;
      } catch (err) {
        setMessage(
          err instanceof DomainError
            ? err.message
            : "Não foi possível concluir. Confira a sessão e a senha.",
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [level, useCases],
  );

  const revokeAccess = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    setMessage("");
    try {
      const next = await useCases.revokeMcpAccess();
      setToken("");
      setStatus(next);
      return true;
    } catch (err) {
      setMessage(
        err instanceof DomainError
          ? err.message
          : "Não foi possível consultar o acesso MCP.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }, [useCases]);

  const discardDraft = useCallback(
    async (id: string): Promise<boolean> => {
      setBusy(true);
      setMessage("");
      try {
        const next = await useCases.discardMcpDraft(id);
        setStatus(next);
        return true;
      } catch (err) {
        setMessage(
          err instanceof DomainError
            ? err.message
            : "Não foi possível consultar o acesso MCP.",
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [useCases],
  );

  const sendDraftToChat = useCallback(
    async (draft: McpDraft): Promise<boolean> => {
      const conversationId = createConversation("Proposta MCP");
      addChatMessage(conversationId, {
        sender: "assistant",
        content: "Revise as ações recebidas pelo MCP.",
        timestamp: new Date().toLocaleTimeString("pt-BR"),
        proposals: draft.plan.map((action) => ({ action })),
      });
      return discardDraft(draft.id);
    },
    [addChatMessage, createConversation, discardDraft],
  );

  const hideToken = useCallback(() => {
    setToken("");
  }, []);

  const copyToken = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(token);
      setMessage("Token copiado.");
    } catch {
      setMessage("Selecione o token no campo e copie manualmente.");
    }
  }, [token]);

  const viewState = useMemo<McpAccessViewModelState>(
    () => ({
      status,
      token,
      level,
      busy,
      message,
    }),
    [busy, level, message, status, token],
  );

  const actions = useMemo<McpAccessViewModelActions>(
    () => ({
      loadStatus,
      issueToken,
      revokeAccess,
      discardDraft,
      sendDraftToChat,
      setLevel,
      hideToken,
      copyToken,
    }),
    [
      copyToken,
      discardDraft,
      hideToken,
      issueToken,
      loadStatus,
      revokeAccess,
      sendDraftToChat,
    ],
  );

  return [viewState, actions];
}
