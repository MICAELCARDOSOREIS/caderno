"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { shellUseCases as defaultShellUseCases } from "@/features/shell/di/container";
import type {
  BackupData,
  BackupFileExport,
  BackupSummary,
} from "@/features/shell/model/backupSchema";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";

export interface BackupViewModelState {
  pending: BackupData | null;
  pendingSummary: BackupSummary | null;
  status: string;
  error: string;
}

export interface BackupViewModelActions {
  createJsonExport: () => BackupFileExport;
  createMarkdownExport: () => BackupFileExport;
  inspectBackupFile: (file: File | null | undefined) => Promise<boolean>;
  confirmRestore: () => boolean;
  cancelRestore: () => void;
  clearFeedback: () => void;
}

/**
 * ViewModel para exportação e restauração de backups do Caderno.
 */
export function useBackupViewModel(
  useCases: IShellUseCases = defaultShellUseCases,
): [BackupViewModelState, BackupViewModelActions] {
  const { state, importBackup } = useCaderno();
  const [pending, setPending] = useState<BackupData | null>(null);
  const [pendingSummary, setPendingSummary] = useState<BackupSummary | null>(
    null,
  );
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const createJsonExport = useCallback((): BackupFileExport => {
    setError("");
    const fileExport = useCases.buildBackupExportJson(state);
    setStatus("Backup exportado com sucesso.");
    return fileExport;
  }, [state, useCases]);

  const createMarkdownExport = useCallback((): BackupFileExport => {
    setError("");
    const fileExport = useCases.buildMarkdownSummary(state);
    setStatus("Resumo em Markdown exportado com sucesso.");
    return fileExport;
  }, [state, useCases]);

  const inspectBackupFile = useCallback(
    async (file: File | null | undefined): Promise<boolean> => {
      if (!file) return false;
      setPending(null);
      setPendingSummary(null);
      setError("");
      setStatus("");

      try {
        const raw = await file.text();
        const parsed = useCases.parseAndValidateBackup(raw, state, file.size);
        setPending(parsed.data);
        setPendingSummary(parsed.summary);
        return true;
      } catch (err) {
        setError(
          err instanceof DomainError
            ? err.message
            : "Não foi possível ler o arquivo selecionado.",
        );
        return false;
      }
    },
    [state, useCases],
  );

  const confirmRestore = useCallback((): boolean => {
    if (!pending) return false;
    importBackup(pending);
    setPending(null);
    setPendingSummary(null);
    setStatus("Dados importados. Confira a sincronização da conta.");
    return true;
  }, [importBackup, pending]);

  const cancelRestore = useCallback(() => {
    setPending(null);
    setPendingSummary(null);
  }, []);

  const clearFeedback = useCallback(() => {
    setStatus("");
    setError("");
  }, []);

  const viewState = useMemo<BackupViewModelState>(
    () => ({ pending, pendingSummary, status, error }),
    [pending, pendingSummary, status, error],
  );

  const actions = useMemo<BackupViewModelActions>(
    () => ({
      createJsonExport,
      createMarkdownExport,
      inspectBackupFile,
      confirmRestore,
      cancelRestore,
      clearFeedback,
    }),
    [
      createJsonExport,
      createMarkdownExport,
      inspectBackupFile,
      confirmRestore,
      cancelRestore,
      clearFeedback,
    ],
  );

  return [viewState, actions];
}
