"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { CadernoState, LibraryItem } from "@/shared/types/domain";
import { settingsUseCases as defaultSettingsUseCases } from "@/features/configuracoes/di/container";
import type {
  HistoryOverview,
  HistoryTrashEntry,
} from "@/features/configuracoes/model/SettingsTypes";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";

const DEFAULT_HISTORY_ERROR =
  "Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.";

export interface HistoryViewModelState {
  history: HistoryOverview | undefined;
  libraryTrash: LibraryItem[];
  error: string;
  busy: boolean;
  disabled: boolean;
}

export interface HistoryViewModelActions {
  loadHistory: () => Promise<boolean>;
  restoreRevision: (revision: number) => Promise<boolean>;
  restoreTrashEntry: (entry: HistoryTrashEntry) => Promise<boolean>;
  deleteTrashEntry: (entry: HistoryTrashEntry) => Promise<boolean>;
  restoreLibraryItem: (id: string) => void;
}

/**
 * ViewModel da seção de lixeira e versões automáticas.
 */
export function useHistoryViewModel(
  useCases: ISettingsUseCases = defaultSettingsUseCases,
): [HistoryViewModelState, HistoryViewModelActions] {
  const { state, syncStatus, importBackup, updateLibraryItem } = useCaderno();
  const [history, setHistory] = useState<HistoryOverview | undefined>(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const disabled = busy || syncStatus === "saving" || syncStatus === "error";

  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError("");
    try {
      await action();
      return true;
    } catch (err) {
      setError(
        err instanceof DomainError ? err.message : DEFAULT_HISTORY_ERROR,
      );
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const loadHistory = useCallback(async (): Promise<boolean> => {
    return run(async () => {
      const overview = await useCases.loadHistoryOverview(state.user.email);
      setHistory(overview);
    });
  }, [run, state.user.email, useCases]);

  const restoreRevision = useCallback(
    async (revision: number): Promise<boolean> => {
      return run(async () => {
        const { data } = await useCases.restoreRevision(
          revision,
          state.user.email,
        );
        importBackup(data as Omit<CadernoState, "user">, { replaceAll: true });
        setHistory(undefined);
      });
    },
    [importBackup, run, state.user.email, useCases],
  );

  const restoreTrashEntry = useCallback(
    async (entry: HistoryTrashEntry): Promise<boolean> => {
      return run(async () => {
        const { data } = await useCases.restoreTrashItem(
          entry.kind,
          entry.item,
          state.user.email,
        );
        const currentList = state[entry.kind] as Array<{ id: string }>;
        if (
          data.id === entry.item &&
          !currentList.some((item) => item.id === entry.item)
        ) {
          importBackup({
            ...state,
            [entry.kind]: [...currentList, data],
          } as Omit<CadernoState, "user">);
        }
        setHistory(undefined);
      });
    },
    [importBackup, run, state, useCases],
  );

  const deleteTrashEntry = useCallback(
    async (entry: HistoryTrashEntry): Promise<boolean> => {
      return run(async () => {
        const updated = await useCases.deleteTrashItem(entry, state.user.email);
        setHistory(updated);
      });
    },
    [run, state.user.email, useCases],
  );

  const restoreLibraryItem = useCallback(
    (id: string) => {
      updateLibraryItem(id, { trashed: false });
    },
    [updateLibraryItem],
  );

  const libraryTrash = useMemo(
    () => state.library.filter((item) => item.trashed),
    [state.library],
  );

  const viewState = useMemo<HistoryViewModelState>(
    () => ({
      history,
      libraryTrash,
      error,
      busy,
      disabled,
    }),
    [busy, disabled, error, history, libraryTrash],
  );

  const actions = useMemo<HistoryViewModelActions>(
    () => ({
      loadHistory,
      restoreRevision,
      restoreTrashEntry,
      deleteTrashEntry,
      restoreLibraryItem,
    }),
    [
      deleteTrashEntry,
      loadHistory,
      restoreLibraryItem,
      restoreRevision,
      restoreTrashEntry,
    ],
  );

  return [viewState, actions];
}
