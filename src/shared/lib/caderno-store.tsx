"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  AgendaTask,
  CadernoState,
  ChatMessage,
  CustomSpace,
  GoalItem,
  HabitItem,
  IdeaItem,
  LibraryItem,
  SpaceIconName,
  TaskCategory,
} from "@/shared/types/domain";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";

const STORAGE_KEY = "caderno.state.v1";

function loadStateFromStorage(): CadernoState {
  if (typeof window === "undefined") {
    return INITIAL_CADERNO_STATE;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CADERNO_STATE;
    const parsed = JSON.parse(raw) as Partial<CadernoState>;
    return {
      ...INITIAL_CADERNO_STATE,
      ...parsed,
      user: { ...INITIAL_CADERNO_STATE.user, ...(parsed.user ?? {}) },
      focus: { ...INITIAL_CADERNO_STATE.focus, ...(parsed.focus ?? {}) },
    };
  } catch {
    return INITIAL_CADERNO_STATE;
  }
}

export interface CadernoContextValue {
  state: CadernoState;
  hydrated: boolean;
  login: (email: string, name?: string) => void;
  logout: () => void;
  toggleTask: (taskId: string) => void;
  addTask: (input: Omit<AgendaTask, "id" | "completed">) => void;
  updateFocusPriority: (priorityTitle: string, priorityDescription: string) => void;
  toggleHabit: (habitId: string) => void;
  addHabit: (input: Omit<HabitItem, "id" | "completedToday">) => void;
  addIdea: (input: Omit<IdeaItem, "id" | "dateLabel">) => void;
  togglePinIdea: (ideaId: string) => void;
  updateIdea: (ideaId: string, patch: Partial<IdeaItem>) => void;
  addGoal: (input: Omit<GoalItem, "id">) => void;
  incrementGoal: (goalId: string) => void;
  addLibraryItem: (input: Omit<LibraryItem, "id" | "addedLabel">) => void;
  addSpace: (name: string, icon: SpaceIconName) => CustomSpace;
  addChatMessage: (
    conversationId: string,
    message: Omit<ChatMessage, "id">
  ) => void;
  createConversation: (title: string) => string;
  markSuggestionApplied: (conversationId: string, messageId: string) => void;
}

const CadernoContext = createContext<CadernoContextValue | null>(null);

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function CadernoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CadernoState>(INITIAL_CADERNO_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadStateFromStorage());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora erro de quota no navegador
    }
  }, [state, hydrated]);

  const login = useCallback((email: string, name?: string) => {
    setState((prev) => ({
      ...prev,
      user: {
        name: name?.trim() || prev.user.name || email.split("@")[0] || "Marina",
        email: email.trim(),
        authenticated: true,
      },
    }));
  }, []);

  const logout = useCallback(() => {
    setState((prev) => ({
      ...prev,
      user: { ...prev.user, authenticated: false },
    }));
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    }));
  }, []);

  const addTask = useCallback(
    (input: Omit<AgendaTask, "id" | "completed">) => {
      const newTask: AgendaTask = {
        ...input,
        id: `task-${Date.now()}`,
        completed: false,
      };
      setState((prev) => ({
        ...prev,
        tasks: [...prev.tasks, newTask].sort((a, b) =>
          a.time.localeCompare(b.time)
        ),
      }));
    },
    []
  );

  const updateFocusPriority = useCallback(
    (priorityTitle: string, priorityDescription: string) => {
      setState((prev) => ({
        ...prev,
        focus: {
          ...prev.focus,
          priorityTitle,
          priorityDescription,
        },
      }));
    },
    []
  );

  const toggleHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId ? { ...h, completedToday: !h.completedToday } : h
      ),
    }));
  }, []);

  const addHabit = useCallback(
    (input: Omit<HabitItem, "id" | "completedToday">) => {
      const newHabit: HabitItem = {
        ...input,
        id: `habit-${Date.now()}`,
        completedToday: false,
      };
      setState((prev) => ({
        ...prev,
        habits: [...prev.habits, newHabit],
      }));
    },
    []
  );

  const addIdea = useCallback(
    (input: Omit<IdeaItem, "id" | "dateLabel">) => {
      const newIdea: IdeaItem = {
        ...input,
        id: `idea-${Date.now()}`,
        dateLabel: "11 dez",
      };
      setState((prev) => ({
        ...prev,
        ideas: [newIdea, ...prev.ideas],
      }));
    },
    []
  );

  const togglePinIdea = useCallback((ideaId: string) => {
    setState((prev) => ({
      ...prev,
      ideas: prev.ideas.map((i) =>
        i.id === ideaId ? { ...i, pinned: !i.pinned } : i
      ),
    }));
  }, []);

  const updateIdea = useCallback(
    (ideaId: string, patch: Partial<IdeaItem>) => {
      setState((prev) => ({
        ...prev,
        ideas: prev.ideas.map((i) =>
          i.id === ideaId ? { ...i, ...patch } : i
        ),
      }));
    },
    []
  );

  const addGoal = useCallback((input: Omit<GoalItem, "id">) => {
    const newGoal: GoalItem = {
      ...input,
      id: `goal-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      goals: [...prev.goals, newGoal],
    }));
  }, []);

  const incrementGoal = useCallback((goalId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, current: Math.min(g.target, g.current + 1) }
          : g
      ),
    }));
  }, []);

  const addLibraryItem = useCallback(
    (input: Omit<LibraryItem, "id" | "addedLabel">) => {
      const newItem: LibraryItem = {
        ...input,
        id: `lib-${Date.now()}`,
        addedLabel: "11 dez",
      };
      setState((prev) => ({
        ...prev,
        library: [newItem, ...prev.library],
      }));
    },
    []
  );

  const addSpace = useCallback((name: string, icon: SpaceIconName) => {
    const baseSlug = slugify(name) || "espaco";
    const space: CustomSpace = {
      id: `space-${Date.now()}`,
      slug: `${baseSlug}-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      icon,
    };
    setState((prev) => ({
      ...prev,
      spaces: [...prev.spaces, space],
    }));
    return space;
  }, []);

  const addChatMessage = useCallback(
    (conversationId: string, message: Omit<ChatMessage, "id">) => {
      const newMsg: ChatMessage = {
        ...message,
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? { ...c, messages: [...c.messages, newMsg] }
            : c
        ),
      }));
    },
    []
  );

  const createConversation = useCallback((title: string) => {
    const id = `conv-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      conversations: [
        {
          id,
          title: title.trim() || "Nova conversa",
          dateLabel: "Hoje",
          messages: [],
        },
        ...prev.conversations,
      ],
    }));
    return id;
  }, []);

  const markSuggestionApplied = useCallback(
    (conversationId: string, messageId: string) => {
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === messageId && m.suggestedTask
                    ? {
                        ...m,
                        suggestedTask: { ...m.suggestedTask, applied: true },
                      }
                    : m
                ),
              }
            : c
        ),
      }));
    },
    []
  );

  const value = useMemo<CadernoContextValue>(
    () => ({
      state,
      hydrated,
      login,
      logout,
      toggleTask,
      addTask,
      updateFocusPriority,
      toggleHabit,
      addHabit,
      addIdea,
      togglePinIdea,
      updateIdea,
      addGoal,
      incrementGoal,
      addLibraryItem,
      addSpace,
      addChatMessage,
      createConversation,
      markSuggestionApplied,
    }),
    [
      state,
      hydrated,
      login,
      logout,
      toggleTask,
      addTask,
      updateFocusPriority,
      toggleHabit,
      addHabit,
      addIdea,
      togglePinIdea,
      updateIdea,
      addGoal,
      incrementGoal,
      addLibraryItem,
      addSpace,
      addChatMessage,
      createConversation,
      markSuggestionApplied,
    ]
  );

  return (
    <CadernoContext.Provider value={value}>{children}</CadernoContext.Provider>
  );
}

export function useCaderno(): CadernoContextValue {
  const ctx = useContext(CadernoContext);
  if (!ctx) {
    throw new Error("useCaderno deve ser usado dentro de CadernoProvider.");
  }
  return ctx;
}

export function getCategoryLabel(category: TaskCategory): string {
  return category === "work" ? "Trabalho" : "Pessoal";
}
