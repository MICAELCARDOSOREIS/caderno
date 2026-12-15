"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { shellUseCases as defaultShellUseCases } from "@/features/shell/di/container";
import {
  DEFAULT_SHELL_PREFERENCES,
  type ShellPreferences,
} from "@/features/shell/model/ShellTypes";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";

function suppressTransitionsOnThemeSwap() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.add("theme-switching");
  void root.offsetWidth;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  });
}

export interface PreferencesViewModelState {
  preferences: ShellPreferences;
}

export interface PreferencesViewModelActions {
  savePreferences: (patch: Partial<ShellPreferences>) => void;
}

/**
 * ViewModel para preferências locais do Shell (tema, primeiro módulo e atalho).
 */
export function usePreferencesViewModel(
  useCases: IShellUseCases = defaultShellUseCases,
): [PreferencesViewModelState, PreferencesViewModelActions] {
  const { state } = useCaderno();
  const storageKey = useCases.getPreferencesStorageKey(state.user.email);
  const [preferences, setPreferences] = useState<ShellPreferences>(
    DEFAULT_SHELL_PREFERENCES,
  );

  useEffect(() => {
    const read = () => {
      try {
        const parsed = JSON.parse(
          window.localStorage.getItem(storageKey) || "{}",
        ) as Partial<ShellPreferences>;
        setPreferences(useCases.normalizePreferences(parsed));
      } catch {
        setPreferences(DEFAULT_SHELL_PREFERENCES);
      }
    };

    read();
    window.addEventListener("caderno-prefs", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("caderno-prefs", read);
      window.removeEventListener("storage", read);
    };
  }, [storageKey, useCases]);

  const savePreferences = useCallback(
    (patch: Partial<ShellPreferences>) => {
      if (patch.theme && patch.theme !== preferences.theme) {
        suppressTransitionsOnThemeSwap();
      }
      const next = useCases.normalizePreferences({ ...preferences, ...patch });
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      setPreferences(next);
      window.dispatchEvent(new Event("caderno-prefs"));
    },
    [preferences, storageKey, useCases],
  );

  const viewState = useMemo<PreferencesViewModelState>(
    () => ({ preferences }),
    [preferences],
  );

  const actions = useMemo<PreferencesViewModelActions>(
    () => ({ savePreferences }),
    [savePreferences],
  );

  return [viewState, actions];
}
