"use client";

import { useCallback, useMemo, useState } from "react";
import {
  INITIAL_PREVIEW_AGENDA,
  INITIAL_PREVIEW_HABITS,
} from "../model/landingData";
import type {
  PreviewAgendaItem,
  PreviewFilter,
  PreviewHabit,
  PreviewViewId,
} from "../model/landingTypes";
import {
  computePreviewStats,
  filterPreviewAgenda,
  toggleAgendaCompletion,
  toggleHabitCompletion,
} from "../usecase/previewUseCases";

export interface PreviewItemsViewModel {
  habits: PreviewHabit[];
  agenda: PreviewAgendaItem[];
  handleToggleHabit: (habitId: string) => void;
  handleToggleAgenda: (itemId: string) => void;
}

/**
 * ViewModel de estado compartilhado dos itens da prévia (hábitos e compromissos).
 */
export function usePreviewItemsViewModel(
  initialHabits: PreviewHabit[] = INITIAL_PREVIEW_HABITS,
  initialAgenda: PreviewAgendaItem[] = INITIAL_PREVIEW_AGENDA,
): PreviewItemsViewModel {
  const [habits, setHabits] = useState<PreviewHabit[]>(initialHabits);
  const [agenda, setAgenda] = useState<PreviewAgendaItem[]>(initialAgenda);

  const handleToggleHabit = useCallback((habitId: string) => {
    setHabits((prev) => toggleHabitCompletion(prev, habitId));
  }, []);

  const handleToggleAgenda = useCallback((itemId: string) => {
    setAgenda((prev) => toggleAgendaCompletion(prev, itemId));
  }, []);

  return { habits, agenda, handleToggleHabit, handleToggleAgenda };
}

export interface InteractivePreviewViewModelParams {
  habits?: PreviewHabit[];
  agenda?: PreviewAgendaItem[];
  isFocusRunning?: boolean;
}

export interface InteractivePreviewViewModel {
  view: PreviewViewId;
  filter: PreviewFilter;
  visibleAgenda: PreviewAgendaItem[];
  completedHabits: number;
  habitPercent: number;
  completedCount: number;
  pendingAgendaCount: number;
  focusRunning: boolean;
  setView: (view: PreviewViewId) => void;
  setFilter: (filter: PreviewFilter) => void;
}

/**
 * ViewModel da prévia interativa da landing page.
 * Gerencia a aba ativa, o filtro de contexto e os contadores derivados da rotina.
 */
export function useInteractivePreviewViewModel({
  habits = INITIAL_PREVIEW_HABITS,
  agenda = INITIAL_PREVIEW_AGENDA,
  isFocusRunning = false,
}: InteractivePreviewViewModelParams = {}): InteractivePreviewViewModel {
  const [view, setView] = useState<PreviewViewId>("hoje");
  const [filter, setFilter] = useState<PreviewFilter>("tudo");

  const visibleAgenda = useMemo(
    () => filterPreviewAgenda(agenda, filter),
    [agenda, filter],
  );

  const stats = useMemo(
    () => computePreviewStats(habits, agenda, visibleAgenda),
    [habits, agenda, visibleAgenda],
  );

  return {
    view,
    filter,
    visibleAgenda,
    completedHabits: stats.completedHabits,
    habitPercent: stats.habitPercent,
    completedCount: stats.completedCount,
    pendingAgendaCount: stats.pendingAgendaCount,
    focusRunning: Boolean(isFocusRunning),
    setView,
    setFilter,
  };
}
