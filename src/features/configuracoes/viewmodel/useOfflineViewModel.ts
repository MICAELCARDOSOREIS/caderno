"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { settingsUseCases as defaultSettingsUseCases } from "@/features/configuracoes/di/container";
import { OFFLINE_NOTE_STORAGE_KEY } from "@/features/configuracoes/model/SettingsTypes";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";

export interface OfflineViewModelState {
  note: string;
  ready: boolean;
  imported: boolean;
}

export interface OfflineViewModelActions {
  importNoteAsIdea: () => boolean;
  clearLocalNote: () => void;
}

/**
 * ViewModel do módulo de instalação e rascunho offline.
 */
export function useOfflineViewModel(
  useCases: ISettingsUseCases = defaultSettingsUseCases,
): [OfflineViewModelState, OfflineViewModelActions] {
  const { addIdea, state } = useCaderno();
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => {
      try {
        setNote(window.localStorage.getItem(OFFLINE_NOTE_STORAGE_KEY) || "");
      } catch {
        setNote("");
      }
    };
    read();
    window.addEventListener("storage", read);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.ready.then(() => setReady(true));
    }
    return () => window.removeEventListener("storage", read);
  }, []);

  const imported = useMemo(
    () => state.ideas.some((idea) => idea.content === note),
    [note, state.ideas],
  );

  const importNoteAsIdea = useCallback((): boolean => {
    if (!note.trim()) return false;
    const draft = useCases.buildIdeaFromOfflineNote(note);
    addIdea(draft);
    return true;
  }, [addIdea, note, useCases]);

  const clearLocalNote = useCallback(() => {
    try {
      if (window.localStorage.getItem(OFFLINE_NOTE_STORAGE_KEY) === note) {
        window.localStorage.removeItem(OFFLINE_NOTE_STORAGE_KEY);
        setNote("");
      }
    } catch {
      setNote("");
    }
  }, [note]);

  const viewState = useMemo<OfflineViewModelState>(
    () => ({ note, ready, imported }),
    [imported, note, ready],
  );

  const actions = useMemo<OfflineViewModelActions>(
    () => ({ importNoteAsIdea, clearLocalNote }),
    [clearLocalNote, importNoteAsIdea],
  );

  return [viewState, actions];
}
