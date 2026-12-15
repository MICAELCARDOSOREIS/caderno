"use client";

import { useCallback, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { chatUseCases as defaultChatUseCases } from "../di/container";
import type { IChatUseCases } from "../usecase/IChatUseCases";

export interface ChatMemoryState {
  open: boolean;
  draft: string;
  saved: string;
  error: string;
  loading: boolean;
}

export interface ChatMemoryActions {
  openModal: () => Promise<void>;
  closeModal: () => void;
  setDraft: (text: string) => void;
  save: () => Promise<void>;
  erase: () => Promise<void>;
  applySaved: () => void;
}

/**
 * ViewModel para gerenciamento da memória explícita da IA por conta.
 */
export function useChatMemoryViewModel(
  activeValue: string,
  onSelect: (text: string) => void,
  useCases: IChatUseCases = defaultChatUseCases,
): [ChatMemoryState, ChatMemoryActions] {
  const { state } = useCaderno();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const memory = await useCases.loadMemory();
      setDraft(memory);
      setSaved(memory);
      if (activeValue && activeValue !== memory) {
        onSelect("");
      }
    } catch (err) {
      setError(
        err instanceof DomainError
          ? err.message
          : "Não foi possível acessar a memória da conta.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeValue, onSelect, useCases]);

  const persist = useCallback(
    async (text: string) => {
      setLoading(true);
      setError("");
      try {
        const memory = await useCases.saveMemory(state.user.email, text);
        setDraft(memory);
        setSaved(memory);
        if (activeValue && activeValue !== memory) {
          onSelect("");
        }
      } catch (err) {
        setError(
          err instanceof DomainError
            ? err.message
            : "Não foi possível acessar a memória da conta.",
        );
      } finally {
        setLoading(false);
      }
    },
    [activeValue, onSelect, state.user.email, useCases],
  );

  const openModal = useCallback(async () => {
    setOpen(true);
    await load();
  }, [load]);

  const closeModal = useCallback(() => {
    setOpen(false);
  }, []);

  const save = useCallback(async () => {
    await persist(draft);
  }, [draft, persist]);

  const erase = useCallback(async () => {
    await persist("");
  }, [persist]);

  const applySaved = useCallback(() => {
    onSelect(saved);
    setOpen(false);
  }, [onSelect, saved]);

  return [
    { open, draft, saved, error, loading },
    { openModal, closeModal, setDraft, save, erase, applySaved },
  ];
}
