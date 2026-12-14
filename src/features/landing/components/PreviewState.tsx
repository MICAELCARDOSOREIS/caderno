"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { INITIAL_PREVIEW_AGENDA, INITIAL_PREVIEW_HABITS } from "../data/landing-data";
import type { PreviewAgendaItem, PreviewHabit } from "../types";

function usePreviewItems() {
  const [habits, setHabits] = useState<PreviewHabit[]>(INITIAL_PREVIEW_HABITS);
  const [agenda, setAgenda] = useState<PreviewAgendaItem[]>(
    INITIAL_PREVIEW_AGENDA
  );

  const handleToggleHabit = (habitId: string) => {
    setHabits((prev) =>
      prev.map((habit) =>
        habit.id === habitId ? { ...habit, completed: !habit.completed } : habit
      )
    );
  };

  const handleToggleAgenda = (itemId: string) => {
    setAgenda((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, completed: !item.completed } : item
      )
    );
  };

  return { habits, agenda, handleToggleHabit, handleToggleAgenda };
}

const PreviewContext = createContext<ReturnType<typeof usePreviewItems> | null>(null);

export function PreviewProvider({ children }: { children: ReactNode }) {
  const items = usePreviewItems();
  return <PreviewContext.Provider value={items}>{children}</PreviewContext.Provider>;
}

export function useOptionalPreview() {
  return useContext(PreviewContext);
}

export function usePreview() {
  const items = useContext(PreviewContext);
  if (!items) throw new Error("A prévia precisa de PreviewProvider");
  return items;
}
