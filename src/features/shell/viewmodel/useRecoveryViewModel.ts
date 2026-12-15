"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { shellUseCases as defaultShellUseCases } from "@/features/shell/di/container";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";

export interface RecoveryViewModelState {
  code: string;
  busy: boolean;
  error: string;
}

export interface RecoveryViewModelActions {
  issueCode: (password: string) => Promise<boolean>;
  clearError: () => void;
}

const DEFAULT_ERROR_MESSAGE =
  "Confira sua senha e a conexão e tente novamente.";

/**
 * ViewModel do modal de geração de código de recuperação de conta.
 */
export function useRecoveryViewModel(
  useCases: IShellUseCases = defaultShellUseCases,
): [RecoveryViewModelState, RecoveryViewModelActions] {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlightRef = useRef(false);

  const clearError = useCallback(() => {
    setError("");
  }, []);

  const issueCode = useCallback(
    async (password: string): Promise<boolean> => {
      if (inFlightRef.current) return false;
      inFlightRef.current = true;
      setBusy(true);
      setError("");

      try {
        const result = await useCases.issueRecoveryCode({ password });
        setCode(result.code);
        return true;
      } catch (err) {
        setError(
          err instanceof DomainError ? err.message : DEFAULT_ERROR_MESSAGE,
        );
        return false;
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [useCases],
  );

  const viewState = useMemo<RecoveryViewModelState>(
    () => ({ code, busy, error }),
    [code, busy, error],
  );

  const actions = useMemo<RecoveryViewModelActions>(
    () => ({ issueCode, clearError }),
    [issueCode, clearError],
  );

  return [viewState, actions];
}
