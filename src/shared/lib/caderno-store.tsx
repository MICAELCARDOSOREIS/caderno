"use client";

import { FocusClock } from "./focus-clock";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  SpaceNoteItem,
  TaskCategory,
} from "@/shared/types/domain";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";

import { getShortDateLabel, getTodayISO } from "@/shared/lib/date";
import { applyAction, type ActionRole } from "@/shared/lib/assistant-actions";

export interface ActionCue {
  id: string;
  label: string;
  detail: string;
  role: ActionRole;
  color: string;
  route: string;
  routeLabel: string;
}

type Snapshot = { state: CadernoState; revision: number };
const headers = { "Content-Type": "application/json" };
const anonymous: CadernoState = {
  user: { name: "", email: "", authenticated: false },
  tasks: [], habits: [], ideas: [], goals: [], library: [], spaces: [], conversations: [],
  focus: { priorityTitle: "", priorityDescription: "", durationMinutes: 25 },
};

export type SyncStatus = "idle" | "saving" | "saved" | "error";

export interface CadernoContextValue {
  state: CadernoState;
  hydrated: boolean;
  syncStatus: SyncStatus;
  revertUnsaved: () => void;
  actionCue: ActionCue | null;
  triggerActionCue: (cue: Omit<ActionCue, "id">) => void;
  clearActionCue: () => void;
  login: (email: string, password: string, name?: string) => Promise<void>;
  changeSpaceIcon: (slug: string, icon: SpaceIconName) => void;
  updateNotes: (slug: string, update: (notes: SpaceNoteItem[]) => SpaceNoteItem[]) => void;
  logout: () => void;
  toggleTask: (taskId: string) => void;
  addTask: (input: Omit<AgendaTask, "id" | "completed">) => void;
  updateTask: (taskId: string, patch: Partial<Omit<AgendaTask, "id">>) => void;
  deleteTask: (taskId: string) => void;
  addTaskSubtask: (taskId: string, title: string) => void;
  toggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  deleteTaskSubtask: (taskId: string, subtaskId: string) => void;
  updateFocusPriority: (priorityTitle: string, priorityDescription: string) => void;
  updateFocusDuration: (minutes: number) => void;
  recordFocusSession: (minutes: number, label: string) => void;
  toggleHabit: (habitId: string) => void;
  addHabit: (input: Omit<HabitItem, "id" | "completedToday">) => void;
  updateHabit: (habitId: string, patch: Partial<Omit<HabitItem, "id">>) => void;
  deleteHabit: (habitId: string) => void;
  addIdea: (input: Omit<IdeaItem, "id" | "dateLabel">) => void;
  togglePinIdea: (ideaId: string) => void;
  updateIdea: (ideaId: string, patch: Partial<IdeaItem>) => void;
  deleteIdea: (ideaId: string) => void;
  addGoal: (input: Omit<GoalItem, "id">) => void;
  incrementGoal: (goalId: string) => void;
  updateGoal: (goalId: string, patch: Partial<Omit<GoalItem, "id">>) => void;
  deleteGoal: (goalId: string) => void;
  addLibraryItem: (input: Omit<LibraryItem, "id" | "addedLabel">) => void;
  updateLibraryItem: (itemId: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
  deleteLibraryItem: (itemId: string) => void;
  addSpace: (name: string, icon: SpaceIconName) => CustomSpace;
  deleteSpace: (slug: string) => void;
  importBackup: (backup: Omit<CadernoState, "user">) => void;
  addChatMessage: (
    conversationId: string,
    message: Omit<ChatMessage, "id">
  ) => void;
  createConversation: (title: string) => string;
  deleteConversation: (conversationId: string) => void;
  markSuggestionApplied: (conversationId: string, messageId: string) => void;
  applyProposal: (conversationId: string, messageId: string, index: number) => void;
  dismissProposal: (conversationId: string, messageId: string, index: number) => void;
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

export function CadernoProvider({ children, initialState }: {
  children: React.ReactNode;
  initialState?: CadernoState;
}) {
  const offline = process.env.NODE_ENV === "test" || !!initialState;
  const [state, setState] = useState<CadernoState>(initialState ?? (offline ? INITIAL_CADERNO_STATE : anonymous));
  const [hydrated, setHydrated] = useState(offline);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [actionCue, setActionCue] = useState<ActionCue | null>(null);
  const [retry, setRetry] = useState(0);
  const cueTimer = useRef<number | null>(null);
  const current = useRef({ state, revision: 0 });
  const pending = useRef(Promise.resolve());
  const channel = useRef<BroadcastChannel | null>(null);
  const savedTimer = useRef<number | null>(null);

  const restore = useCallback((snapshot: Snapshot) => {
    current.current = snapshot;
    setState(snapshot.state);
    setHydrated(true);
    setLoadError(false);
    setSaveError("");
    setSyncStatus("idle");
  }, []);

  const revertUnsaved = useCallback(() => {
    setState(current.current.state);
    setSaveError("");
    setSyncStatus("idle");
  }, []);

  const clearActionCue = useCallback(() => {
    if (cueTimer.current) {
      window.clearTimeout(cueTimer.current);
      cueTimer.current = null;
    }
    setActionCue(null);
  }, []);

  const triggerActionCue = useCallback((cue: Omit<ActionCue, "id">) => {
    if (cueTimer.current) window.clearTimeout(cueTimer.current);
    setActionCue({ ...cue, id: `cue-${Date.now()}` });
    cueTimer.current = window.setTimeout(() => {
      setActionCue(null);
      cueTimer.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    const initial = current.current;
    fetch("/api/session", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (response.status === 401) return { state: anonymous, revision: 0 };
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(snapshot => {
        if (!controller.signal.aborted && current.current === initial) restore(snapshot);
      })
      .catch(() => {
        if (!controller.signal.aborted && current.current === initial) setLoadError(true);
      });
    if ("BroadcastChannel" in window) {
      channel.current = new BroadcastChannel("caderno-session");
      channel.current.onmessage = () => window.location.reload();
    }
    return () => {
      controller.abort();
      channel.current?.close();
    };
  }, [offline, restore]);

  useEffect(() => {
    if (offline || !state.user.authenticated || current.current.state === state) return;
    const session = current.current;
    if (savedTimer.current) {
      window.clearTimeout(savedTimer.current);
      savedTimer.current = null;
    }
    setSyncStatus("saving");
    pending.current = pending.current.then(async () => {
      if (session !== current.current || state === session.state) return;
      try {
        const body = JSON.stringify({ state, revision: session.revision });
        const response = await fetch("/api/data", {
          method: "PUT", headers, body, keepalive: body.length < 16000,
        });
        if (session !== current.current) return;
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/entrar");
          return;
        }
        if (response.status === 409) {
          setSaveError("Outra aba alterou seu Caderno. Copie as alterações antes de recarregar.");
          setSyncStatus("error");
          return;
        }
        if (response.status === 413) {
          setSaveError("O Caderno excedeu 5 MB. Reduza o conteúdo para salvar.");
          setSyncStatus("error");
          return;
        }
        if (!response.ok) throw new Error();
        session.revision = (await response.json()).revision;
        session.state = state;
        setSaveError("");
        setSyncStatus("saved");
        savedTimer.current = window.setTimeout(() => {
          setSyncStatus((curr) => (curr === "saved" ? "idle" : curr));
        }, 2000);
      } catch {
        setSaveError("Não foi possível salvar. Confira sua conexão.");
        setSyncStatus("error");
      }
    });
    const warn = (event: BeforeUnloadEvent) => {
      if (session === current.current && session.state !== state) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state, offline, retry]);

  const login = useCallback(async (email: string, password: string, name?: string) => {
    const response = await fetch("/api/session", {
      method: "POST", headers, body: JSON.stringify({ email, password, name }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível entrar.");
    restore(data);
    channel.current?.postMessage("changed");
  }, [restore]);

  const logout = useCallback(async () => {
    await pending.current;
    if (current.current.state !== state && !window.confirm("Há alterações não salvas. Sair mesmo assim?")) return;
    try {
      const result = await fetch("/api/session", { method: "DELETE", headers });
      if (!result.ok) throw new Error();
      restore({ state: anonymous, revision: 0 });
      channel.current?.postMessage("changed");
      window.location.replace("/entrar");
    } catch {
      setSaveError("Não foi possível sair. Confira sua conexão e tente sair novamente.");
    }
  }, [restore, state]);

  const changeSpaceIcon = useCallback((slug: string, icon: SpaceIconName) => {
    setState(prev => ({ ...prev, spaces: prev.spaces.map(s => s.slug === slug ? { ...s, icon } : s) }));
  }, []);

  const updateNotes = useCallback((slug: string, update: (notes: SpaceNoteItem[]) => SpaceNoteItem[]) => {
    setState(prev => ({
      ...prev,
      spaces: prev.spaces.map(space => space.slug === slug
        ? { ...space, notes: update(space.notes ?? []) }
        : space),
    }));
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const nextCompleted = !target.completed;
      const updated = prev.tasks.map((t) =>
        t.id === taskId ? { ...t, completed: nextCompleted } : t
      );
      if (nextCompleted && (target.recurrence === "daily" || target.recurrence === "weekly")) {
        const base = new Date(`${target.date}T12:00:00Z`);
        base.setUTCDate(base.getUTCDate() + (target.recurrence === "daily" ? 1 : 7));
        const nextDate = base.toISOString().slice(0, 10);
        const alreadyExists = updated.some(
          (t) => t.date === nextDate && t.time === target.time && t.title === target.title
        );
        if (!alreadyExists) {
          updated.push({
            ...target,
            id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            date: nextDate,
            completed: false,
            subtasks: target.subtasks?.map((s) => ({ ...s, completed: false })),
          });
          updated.sort((a, b) => a.time.localeCompare(b.time));
        }
      }
      return { ...prev, tasks: updated };
    });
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

  const updateTask = useCallback((taskId: string, patch: Partial<Omit<AgendaTask, "id">>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks
        .map((t) => (t.id === taskId ? { ...t, ...patch } : t))
        .sort((a, b) => a.time.localeCompare(b.time)),
    }));
  }, []);

  const deleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const addTaskSubtask = useCallback((taskId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [
                ...(t.subtasks ?? []),
                { id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, title: trimmed, completed: false },
              ],
            }
          : t
      ),
    }));
  }, []);

  const toggleTaskSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).map((s) =>
                s.id === subtaskId ? { ...s, completed: !s.completed } : s
              ),
            }
          : t
      ),
    }));
  }, []);

  const deleteTaskSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: (t.subtasks ?? []).filter((s) => s.id !== subtaskId) }
          : t
      ),
    }));
  }, []);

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

  const updateFocusDuration = useCallback((minutes: number) => {
    const safeMinutes = Math.max(1, Math.min(180, Math.round(minutes)));
    setState((prev) => ({
      ...prev,
      focus: {
        ...prev.focus,
        durationMinutes: safeMinutes,
      },
    }));
  }, []);

  const recordFocusSession = useCallback((minutes: number, label: string) => {
    setState((prev) => ({
      ...prev,
      focus: {
        ...prev.focus,
        sessions: [
          {
            id: `focus-${Date.now()}`,
            date: getTodayISO(),
            minutes: Math.max(1, Math.round(minutes)),
            label: label.trim() || "Sessão de foco",
          },
          ...(prev.focus.sessions ?? []),
        ].slice(0, 100),
      },
    }));
  }, []);

  const toggleHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map(h => {
        if (h.id !== habitId) return h;
        const today = getTodayISO();
        const dates = h.dates ?? (h.completedToday ? [today] : []);
        const done = dates.includes(today);
        return { ...h, completedToday: !done, dates: done ? dates.filter(d => d !== today) : [...dates, today] };
      }),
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

  const updateHabit = useCallback((habitId: string, patch: Partial<Omit<HabitItem, "id">>) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, ...patch } : h)),
    }));
  }, []);

  const deleteHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  }, []);

  const addIdea = useCallback(
    (input: Omit<IdeaItem, "id" | "dateLabel">) => {
      const newIdea: IdeaItem = {
        ...input,
        id: `idea-${Date.now()}`,
        dateLabel: getShortDateLabel(),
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

  const deleteIdea = useCallback((ideaId: string) => {
    setState((prev) => ({
      ...prev,
      ideas: prev.ideas.filter((i) => i.id !== ideaId),
    }));
  }, []);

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

  const updateGoal = useCallback((goalId: string, patch: Partial<Omit<GoalItem, "id">>) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextTarget = patch.target !== undefined ? Math.max(1, patch.target) : g.target;
        return {
          ...g,
          ...patch,
          target: nextTarget,
          current: Math.min(nextTarget, patch.current ?? g.current),
        };
      }),
    }));
  }, []);

  const deleteGoal = useCallback((goalId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  }, []);

  const addLibraryItem = useCallback(
    (input: Omit<LibraryItem, "id" | "addedLabel">) => {
      const newItem: LibraryItem = {
        ...input,
        id: `lib-${Date.now()}`,
        addedLabel: getShortDateLabel(),
      };
      setState((prev) => ({
        ...prev,
        library: [newItem, ...prev.library],
      }));
    },
    []
  );

  const updateLibraryItem = useCallback((itemId: string, patch: Partial<Omit<LibraryItem, "id">>) => {
    setState((prev) => ({
      ...prev,
      library: prev.library.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  }, []);

  const deleteLibraryItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      library: prev.library.filter((item) => item.id !== itemId),
    }));
  }, []);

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

  const deleteSpace = useCallback((slug: string) => {
    setState((prev) => ({
      ...prev,
      spaces: prev.spaces.filter((s) => s.slug !== slug),
    }));
  }, []);

  const importBackup = useCallback((backup: Omit<CadernoState, "user">) => {
    setState((prev) => ({
      ...prev,
      tasks: backup.tasks,
      habits: backup.habits,
      ideas: backup.ideas,
      goals: backup.goals,
      library: backup.library,
      spaces: backup.spaces,
      conversations: backup.conversations,
      focus: backup.focus,
    }));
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

  const deleteConversation = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.filter((c) => c.id !== conversationId),
    }));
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

  const applyProposal = useCallback(
    (conversationId: string, messageId: string, index: number) => {
      setState((prev) => {
        const conv = prev.conversations.find((c) => c.id === conversationId);
        const msg = conv?.messages.find((m) => m.id === messageId);
        const proposal = msg?.proposals?.[index];
        if (!proposal || proposal.status === "applied") return prev;
        let nextState = prev;
        let errorMsg: string | undefined;
        try {
          const generatedId = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          nextState = applyAction(prev, proposal.action, generatedId);
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : "Não foi possível aplicar esta ação.";
        }
        return {
          ...nextState,
          conversations: nextState.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === messageId && m.proposals
                      ? {
                          ...m,
                          proposals: m.proposals.map((p, i) =>
                            i === index
                              ? errorMsg
                                ? { ...p, error: errorMsg }
                                : { ...p, status: "applied", error: undefined }
                              : p
                          ),
                        }
                      : m
                  ),
                }
              : c
          ),
        };
      });
    },
    []
  );

  const dismissProposal = useCallback(
    (conversationId: string, messageId: string, index: number) => {
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === messageId && m.proposals
                    ? {
                        ...m,
                        proposals: m.proposals.map((p, i) =>
                          i === index ? { ...p, status: "dismissed", error: undefined } : p
                        ),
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

  const [day, setDay] = useState(getTodayISO);
  useEffect(() => {
    const syncDay = () => setDay(getTodayISO());
    const timer = window.setInterval(syncDay, 30000);
    document.addEventListener("visibilitychange", syncDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", syncDay);
    };
  }, []);

  const value = useMemo<CadernoContextValue>(
    () => ({
      state: {
        ...state,
        habits: state.habits.map(h => h.dates ? { ...h, completedToday: h.dates.includes(day) } : h),
      },
      hydrated,
      syncStatus,
      revertUnsaved,
      actionCue,
      triggerActionCue,
      clearActionCue,
      login,
      changeSpaceIcon,
      updateNotes,
      logout,
      toggleTask,
      addTask,
      updateTask,
      deleteTask,
      addTaskSubtask,
      toggleTaskSubtask,
      deleteTaskSubtask,
      updateFocusPriority,
      updateFocusDuration,
      recordFocusSession,
      toggleHabit,
      addHabit,
      updateHabit,
      deleteHabit,
      addIdea,
      togglePinIdea,
      updateIdea,
      deleteIdea,
      addGoal,
      incrementGoal,
      updateGoal,
      deleteGoal,
      addLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      addSpace,
      deleteSpace,
      importBackup,
      addChatMessage,
      createConversation,
      deleteConversation,
      markSuggestionApplied,
      applyProposal,
      dismissProposal,
    }),
    [
      day,
      state,
      hydrated,
      syncStatus,
      revertUnsaved,
      actionCue,
      triggerActionCue,
      clearActionCue,
      login,
      changeSpaceIcon,
      updateNotes,
      logout,
      toggleTask,
      addTask,
      updateTask,
      deleteTask,
      addTaskSubtask,
      toggleTaskSubtask,
      deleteTaskSubtask,
      updateFocusPriority,
      updateFocusDuration,
      recordFocusSession,
      toggleHabit,
      addHabit,
      updateHabit,
      deleteHabit,
      addIdea,
      togglePinIdea,
      updateIdea,
      deleteIdea,
      addGoal,
      incrementGoal,
      updateGoal,
      deleteGoal,
      addLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      addSpace,
      deleteSpace,
      importBackup,
      addChatMessage,
      createConversation,
      deleteConversation,
      markSuggestionApplied,
      applyProposal,
      dismissProposal,
    ]
  );

  return (
    <CadernoContext.Provider value={value}>
      {loadError && (
        <p role="alert" className="bg-black p-3 text-center text-sm text-white">
          Não foi possível carregar a sessão.{" "}
          <button className="underline" onClick={() => window.location.reload()}>Recarregar</button>
        </p>
      )}
      {saveError && (
        <p role="alert" className="fixed inset-x-0 top-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-black p-3 text-center text-sm text-white">
          <span>{saveError}</span>
          <button type="button" className="underline cursor-pointer" onClick={() => setRetry(n => n + 1)}>Tentar salvar</button>
          <button type="button" className="underline cursor-pointer" onClick={revertUnsaved}>Desfazer</button>
        </p>
      )}
      <FocusClock key={JSON.stringify([state.user.email, state.user.authenticated, state.focus.durationMinutes])} minutes={state.focus.durationMinutes}>{children}</FocusClock>
    </CadernoContext.Provider>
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
