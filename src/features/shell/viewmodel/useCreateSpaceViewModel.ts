"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { SpaceIconName } from "@/shared/types/domain";
import { shellUseCases as defaultShellUseCases } from "@/features/shell/di/container";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";

export interface CreateSpaceViewModelState {
  name: string;
  icon: SpaceIconName;
  error: string | null;
}

export interface CreateSpaceViewModelActions {
  setName: (name: string) => void;
  setIcon: (icon: SpaceIconName) => void;
  reset: () => void;
  submit: () => string | null;
}

/**
 * ViewModel do modal de criação de espaço personalizado.
 * Não importa `next/navigation`; retorna a rota do espaço criado para a View navegar.
 */
export function useCreateSpaceViewModel(
  useCases: IShellUseCases = defaultShellUseCases,
): [CreateSpaceViewModelState, CreateSpaceViewModelActions] {
  const { addSpace } = useCaderno();
  const [name, setNameState] = useState("");
  const [icon, setIcon] = useState<SpaceIconName>("projetos");
  const [error, setError] = useState<string | null>(null);

  const setName = useCallback((nextName: string) => {
    setNameState(nextName);
    setError(null);
  }, []);

  const reset = useCallback(() => {
    setNameState("");
    setIcon("projetos");
    setError(null);
  }, []);

  const submit = useCallback((): string | null => {
    try {
      setError(null);
      const validated = useCases.validateCreateSpace({ name, icon });
      const created = addSpace(validated.name, validated.icon);
      setNameState("");
      setIcon("projetos");
      return `/espacos/${created.slug}`;
    } catch (err) {
      setError(
        err instanceof DomainError
          ? err.message
          : "Não foi possível criar o espaço.",
      );
      return null;
    }
  }, [addSpace, icon, name, useCases]);

  const viewState = useMemo<CreateSpaceViewModelState>(
    () => ({ name, icon, error }),
    [name, icon, error],
  );

  const actions = useMemo<CreateSpaceViewModelActions>(
    () => ({ setName, setIcon, reset, submit }),
    [setName, reset, submit],
  );

  return [viewState, actions];
}
