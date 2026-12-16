"use client";

import type { DiaryEntry, Journal, Sticker } from "@/shared/types/diary";
import { FocusClock } from "./focus-clock";
import { purgeableLibraryFileIds, purgeableLibraryItemIds } from "./library-trash";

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
  ChatMode,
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
import { sharedContainer } from "@/shared/di/container";
import {
  AuthError,
  ConflictError,
  DomainError,
  QuotaExceededError,
} from "@/shared/model/errors/DomainErrors";

import { getShortDateLabel, getTodayISO } from "@/shared/lib/date";
import { applyAction, type ActionRole } from "@/shared/lib/assistant-actions";
import {
  movePendingTasksToTomorrowInState,
  recordFocusSessionInState,
  toggleHabitInState,
  toggleTaskInState,
} from "@/shared/lib/caderno-mutations";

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
  refreshBookmark: (id: string, page: number, marked: boolean) => Promise<number[]>;
  revertUnsaved: () => void;
  actionCue: ActionCue | null;
  triggerActionCue: (cue: Omit<ActionCue, "id">) => void;
  clearActionCue: () => void;
  login: (email: string, password: string, name?: string) => Promise<void>;
  changeSpaceIcon: (slug: string, icon: SpaceIconName) => void;
  updateJournals: (update: (items: Journal[]) => Journal[]) => void;
  deleteJournal: (journalId: string) => void;
  writeDiary: (journalId: string, date: string, entry: DiaryEntry | null) => void;
  writeCoverStickers: (journalId: string, stickers: Sticker[] | undefined) => void;
  deleteDiarySheet: (journalId: string, date: string, sheetIndex: number) => void;
  updateNotes: (slug: string, update: (notes: SpaceNoteItem[]) => SpaceNoteItem[]) => void;
  logout: () => void;
  toggleTask: (taskId: string) => void;
  addTask: (input: Omit<AgendaTask, "id" | "completed">) => string;
  updateTask: (taskId: string, patch: Partial<Omit<AgendaTask, "id">>) => void;
  deleteTask: (taskId: string) => void;
  addTaskSubtask: (taskId: string, title: string) => void;
  toggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  deleteTaskSubtask: (taskId: string, subtaskId: string) => void;
  updateFocusPriority: (priorityTitle: string, priorityDescription: string, goalId?: string) => void;
  updateFocusDuration: (minutes: number) => void;
  recordFocusSession: (minutes: number, label: string, end: number) => void;
  movePendingTasksToTomorrow: () => number;
  toggleHabit: (habitId: string) => void;
  addHabit: (input: Omit<HabitItem, "id" | "completedToday">) => void;
  updateHabit: (habitId: string, patch: Partial<Omit<HabitItem, "id">>) => void;
  deleteHabit: (habitId: string) => void;
  addIdea: (input: Omit<IdeaItem, "id" | "dateLabel">) => void;
  togglePinIdea: (ideaId: string) => void;
  updateIdea: (ideaId: string, patch: Partial<IdeaItem>) => void;
  deleteIdea: (ideaId: string) => void;
  addGoal: (input: Omit<GoalItem, "id">) => string;
  incrementGoal: (goalId: string) => void;
  updateGoal: (goalId: string, patch: Partial<Omit<GoalItem, "id">>) => void;
  deleteGoal: (goalId: string) => void;
  addLibraryItem: (input: Omit<LibraryItem, "id" | "addedLabel">) => string;
  toggleLink: (from:string,to:string) => void;
  updateLibraryItem: (itemId: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
  deleteLibraryItem: (itemId: string) => void;
  emptyLibraryTrash: () => Promise<void>;
  addSpace: (name: string, icon: SpaceIconName) => CustomSpace;
  deleteSpace: (slug: string) => void;
  importBackup: (backup: Omit<CadernoState, "user">, options?: { replaceAll?: boolean }) => void;
  addChatMessage: (
    conversationId: string,
    message: Omit<ChatMessage, "id">
  ) => void;
  createConversation: (title: string) => string;
  renameConversation: (conversationId: string, title: string) => void;
  togglePinConversation: (conversationId: string) => void;
  setConversationMode: (conversationId: string, mode: ChatMode) => void;
  truncateConversationFrom: (conversationId: string, messageId: string) => void;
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

  const [removed, setRemoved] = useState<{ label: string; undo: (s: CadernoState) => CadernoState }[]>([]);
  useEffect(() => {
    if (!removed.length) return;
    const timer = window.setTimeout(() => setRemoved([]), 15000);
    return () => window.clearTimeout(timer);
  }, [removed]);

  const restore = useCallback((snapshot: Snapshot) => {
    setRemoved([]);
    current.current = snapshot;
    setState(snapshot.state);
    setHydrated(true);
    setLoadError(false);
    setSaveError("");
    setSyncStatus("idle");
  }, []);

  // A aba de origem pode ter avançado a revisão antes de fechar.
  const refreshBookmark = useCallback(async (id: string, page: number, marked: boolean) => {
    const session = current.current;
    const snapshot = await sharedContainer.cadernoSyncUseCases.loadSession();
    const item = snapshot.state.library.find(entry => entry.id === id && !entry.trashed);
    if (current.current !== session || session.state !== state || session.revision > snapshot.revision ||
        snapshot.state.user.email !== state.user.email || !item?.pages || page > item.pages) throw new Error();
    const pages = new Set(item.bookmarks);
    if (marked) pages.add(page);
    else pages.delete(page);
    const bookmarks = [...pages].sort((a,b) => a-b);
    current.current = snapshot;
    setState({ ...snapshot.state, library: snapshot.state.library.map(entry =>
      entry === item ? { ...entry, bookmarks } : entry) });
    return bookmarks;
  }, [state]);

  const revertUnsaved = useCallback(() => {
    setRemoved([]);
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
    sharedContainer.cadernoSyncUseCases
      .loadSession({
        signal: controller.signal,
        fallbackOnUnauthorized: { state: anonymous, revision: 0 },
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
        const nextRevision = await sharedContainer.cadernoSyncUseCases.saveState(
          state,
          session.revision,
        );
        if (session !== current.current) return;
        session.revision = nextRevision;
        session.state = state;
        setSaveError("");
        setSyncStatus("saved");
        savedTimer.current = window.setTimeout(() => {
          setSyncStatus((curr) => (curr === "saved" ? "idle" : curr));
        }, 2000);
      } catch (err) {
        if (session !== current.current) return;
        if (err instanceof AuthError) {
          window.location.replace("/entrar");
          return;
        }
        if (err instanceof ConflictError || err instanceof QuotaExceededError) {
          setSaveError(err.message);
          setSyncStatus("error");
          return;
        }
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
    const data = await sharedContainer.cadernoSyncUseCases.authenticate({
      email,
      password,
      name,
    });
    restore(data);
    channel.current?.postMessage("changed");
  }, [restore]);

  const logout = useCallback(async () => {
    await pending.current;
    if (current.current.state !== state && !window.confirm("Há alterações não salvas. Sair mesmo assim?")) return;
    try {
      await sharedContainer.cadernoSyncUseCases.logout();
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

  const updateJournals = useCallback((update: (items: Journal[]) => Journal[]) => {
    setState(prev => ({ ...prev, journals: update(prev.journals ?? []) }));
  }, []);

  const writeDiary = useCallback((journalId: string, date: string, entry: DiaryEntry | null) => {
    function change(pages: Record<string, DiaryEntry> = {}) {
      const next = { ...pages };
      if (entry) next[date] = entry;
      else delete next[date];
      return next;
    }
    if (journalId === "principal") {
      setState(prev => ({ ...prev, diary: change(prev.diary) }));
    } else {
      updateJournals(items => items.map(item => item.id === journalId
        ? { ...item, entries: change(item.entries) } : item));
    }
  }, [updateJournals]);

  const writeCoverStickers = useCallback((journalId: string, stickers: Sticker[] | undefined) => {
    if (journalId === "principal") {
      setState(prev => ({ ...prev, coverStickers: stickers }));
    } else {
      updateJournals(items => items.map(item => item.id === journalId
        ? { ...item, coverStickers: stickers } : item));
    }
  }, [updateJournals]);

  const deleteJournal = useCallback((journalId: string) => {
    const list = state.journals ?? [];
    const index = list.findIndex(item => item.id === journalId);
    const item = list[index];
    if (!item) return;
    setRemoved(stack => [...stack, {
      label: `Diário "${item.name}" excluído`,
      undo: prev => ({ ...prev, journals: reinsert(prev.journals ?? [], item, index) }),
    }]);
    setState(prev => ({
      ...prev,
      journals: (prev.journals ?? []).filter(entry => entry.id !== journalId),
    }));
  }, [state.journals]);

  const deleteDiarySheet = useCallback((journalId: string, date: string, sheetIndex: number) => {
    const source = journalId === "principal"
      ? state.diary
      : state.journals?.find(item => item.id === journalId)?.entries;
    const previous = source?.[date];
    const currentPages = previous
      ? (() => {
          const { more = [], ...first } = previous;
          return [first, ...more];
        })()
      : [];
    const nextPages = currentPages.filter((_, i) => i !== sheetIndex);
    const nextEntry: DiaryEntry | null = nextPages.length
      ? (nextPages.length > 1 ? { ...nextPages[0], more: nextPages.slice(1) } : nextPages[0])
      : null;

    if (previous) {
      const restore = (pages: Record<string, DiaryEntry> = {}) => ({ ...pages, [date]: previous });
      setRemoved(stack => [...stack, {
        label: nextEntry ? "Folha excluída" : "Página do diário excluída",
        undo: prev => journalId === "principal"
          ? { ...prev, diary: restore(prev.diary) }
          : {
              ...prev,
              journals: (prev.journals ?? []).map(item => item.id === journalId
                ? { ...item, entries: restore(item.entries) } : item),
            },
      }]);
    }
    writeDiary(journalId, date, nextEntry);
  }, [state.diary, state.journals, writeDiary]);

  const updateNotes = useCallback((slug: string, update: (notes: SpaceNoteItem[]) => SpaceNoteItem[]) => {
    setState(prev => ({
      ...prev,
      spaces: prev.spaces.map(space => space.slug === slug
        ? { ...space, notes: update(space.notes ?? []) }
        : space),
    }));
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setState((prev) => toggleTaskInState(prev, taskId));
  }, []);

  const movePendingTasksToTomorrow = useCallback(() => {
    const today = getTodayISO();
    const pendingCount = state.tasks.filter(
      (t) => t.date === today && !t.completed
    ).length;
    if (pendingCount > 0) {
      setState((prev) => movePendingTasksToTomorrowInState(prev, today).nextState);
    }
    return pendingCount;
  }, [state.tasks]);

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
      return newTask.id;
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

  function reinsert<T extends { id: string }>(list: T[], item: T, index: number) {
    if (list.some(entry => entry.id === item.id)) return list;
    const next = list.slice();
    next.splice(index, 0, item);
    return next;
  }

  const deleteTask = useCallback((taskId: string) => {
    const list = state.tasks;
    const index = list.findIndex(entry => entry.id === taskId);
    const item = list[index];
    if (!item) return;
    setRemoved(stack => [...stack, {
      label: "Tarefa excluída",
      undo: prev => ({ ...prev, tasks: reinsert(prev.tasks, item, index) }),
    }]);
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, [state.tasks]);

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
    const list = state.tasks.find(t => t.id === taskId)?.subtasks ?? [];
    const index = list.findIndex(entry => entry.id === subtaskId);
    const item = list[index];
    if (!item) return;
    setRemoved(stack => [...stack, {
      label: "Subtarefa excluída",
      undo: prev => ({
        ...prev,
        tasks: prev.tasks.map(t => t.id === taskId
          ? { ...t, subtasks: reinsert(t.subtasks ?? [], item, index) } : t),
      }),
    }]);
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: (t.subtasks ?? []).filter((s) => s.id !== subtaskId) }
          : t
      ),
    }));
  }, [state.tasks]);

  const updateFocusPriority = useCallback(
    (priorityTitle: string, priorityDescription: string, goalId?: string) => {
      setState((prev) => ({
        ...prev,
        focus: {
          ...prev.focus,
          priorityTitle,
          priorityDescription,
          goalId: goalId || undefined,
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

  const recordFocusSession = useCallback((minutes: number, label: string, end: number) => {
    setState((prev) =>
      recordFocusSessionInState(prev, minutes, label, getTodayISO(new Date(end)), `focus-${end}`)
    );
  }, []);

  const toggleHabit = useCallback((habitId: string) => {
    setState((prev) => toggleHabitInState(prev, habitId, getTodayISO()));
  }, []);

  const addHabit = useCallback(
    (input: Omit<HabitItem, "id" | "completedToday">) => {
      const newHabit: HabitItem = {
        ...input,
        id: `habit-${Date.now()}`,
        completedToday: input.dates?.includes(getTodayISO()) ?? false,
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
    const list = state.habits;
    const index = list.findIndex(entry => entry.id === habitId);
    const item = list[index];
    if (!item) return;
    setRemoved(stack => [...stack, {
      label: "Hábito excluído",
      undo: prev => ({ ...prev, habits: reinsert(prev.habits, item, index) }),
    }]);
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  }, [state.habits]);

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
    const list = state.ideas;
    const index = list.findIndex(entry => entry.id === ideaId);
    const item = list[index];
    if (!item) return;
    setRemoved(stack => [...stack, {
      label: "Ideia excluída",
      undo: prev => ({ ...prev, ideas: reinsert(prev.ideas, item, index) }),
    }]);
    setState((prev) => ({
      ...prev,
      ideas: prev.ideas.filter((i) => i.id !== ideaId),
    }));
  }, [state.ideas]);

  const addGoal = useCallback((input: Omit<GoalItem, "id">) => {
    const newGoal: GoalItem = {
      ...input,
      id: `goal-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      goals: [...prev.goals, newGoal],
    }));
    return newGoal.id;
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
    const list = state.goals;
    const index = list.findIndex(entry => entry.id === goalId);
    const item = list[index];
    if (!item) return;
    setRemoved(stack => [...stack, {
      label: "Meta excluída",
      undo: prev => ({ ...prev, goals: reinsert(prev.goals, item, index) }),
    }]);
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  }, [state.goals]);

  const toggleLink = useCallback((from:string,to:string) => {
    if (from===to) return;
    setState(prev => {
      const links = prev.links ?? [];
      const kept = links.filter(l => !(l.from===from && l.to===to || l.from===to && l.to===from));
      return {...prev,links:kept.length===links.length ? [...links,{from,to}] : kept};
    });
  },[]);

  const addLibraryItem = useCallback(
    (input: Omit<LibraryItem, "id" | "addedLabel">) => {
      const newItem: LibraryItem = {
        ...input,
        id: `lib-${crypto.randomUUID()}`,
        addedLabel: getShortDateLabel(),
        editedAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        library: [newItem, ...prev.library],
      }));
      return newItem.id;
    },
    []
  );

  const updateLibraryItem = useCallback((itemId: string, patch: Partial<Omit<LibraryItem, "id">>) => {
    const now = Date.now();
    const fields = Object.keys(patch).filter(key =>
      !["accessed", "favorite", "pinned", "archived", "trashed", "page", "reading"].includes(key)
    ) as (keyof typeof patch)[];
    setState((prev) => ({
      ...prev,
      library: prev.library.map(item => {
        if (item.id !== itemId) return item;
        const changed = fields.some(key => patch[key] !== item[key]);
        return { ...item, ...patch, ...(changed ? { editedAt: now } : {}) };
      }),
    }));
  }, []);

  const deleteLibraryItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      library: prev.library.map((item) => item.id === itemId ? { ...item, trashed: true } : item),
    }));
  }, []);

  const emptyLibraryTrash = useCallback(async () => {
    if (offline) {
      setState(prev => {
        const purgeableIds = purgeableLibraryItemIds(prev.library);
        return { ...prev, library: prev.library.filter(item => !purgeableIds.has(item.id)) };
      });
      return;
    }

    const targetState = state;
    if (!targetState.user.authenticated) {
      throw new Error("Entre na conta para esvaziar a lixeira.");
    }
    const purgeableIds = purgeableLibraryItemIds(targetState.library);
    const operation = pending.current.then(async () => {
      const session = current.current;
      if (session.state !== targetState) {
        throw new Error("A biblioteca ainda está sincronizando. Aguarde e tente novamente.");
      }
      let serverSnapshot: Snapshot;
      try {
        serverSnapshot = await sharedContainer.cadernoSyncUseCases.purgeLibraryFiles({
          ownerEmail: targetState.user.email,
          fileIds: [...purgeableLibraryFileIds(targetState.library)],
          revision: session.revision,
        });
      } catch (err) {
        if (err instanceof DomainError) {
          throw new Error(err.message);
        }
        throw new Error("Não foi possível esvaziar a lixeira.");
      }
      current.current = serverSnapshot;
      setRemoved([]);
      setHydrated(true);
      setLoadError(false);
      setSaveError("");
      setSyncStatus("idle");
      setState(previous => ({
        ...serverSnapshot.state,
        ...previous,
        user: serverSnapshot.state.user,
        library: previous.library.filter(item => !purgeableIds.has(item.id)),
      }));
      channel.current?.postMessage("changed");
    });
    pending.current = operation.then(() => undefined, () => undefined);
    await operation;
  }, [offline, state]);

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

  const importBackup = useCallback((backup: Omit<CadernoState, "user">, options?: { replaceAll?: boolean }) => {
    setRemoved([]);
    setState((prev) => ({
      ...prev,
      links: backup.links,
      tasks: backup.tasks,
      habits: backup.habits,
      ideas: backup.ideas,
      diary: options?.replaceAll ? backup.diary : (backup.diary ?? prev.diary),
      journals: options?.replaceAll ? backup.journals : (backup.journals ?? prev.journals),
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
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          let nextTitle = c.title;
          if (
            c.title === "Nova conversa" &&
            message.sender === "user" &&
            c.messages.length === 0
          ) {
            const firstLine = message.content
              .split(/\r?\n/)[0]
              .replace(/^\[(?:Link|Arquivo):[^\]]+\]\s*/i, "")
              .trim();
            if (firstLine) {
              nextTitle =
                firstLine.length > 44
                  ? `${firstLine.slice(0, 44).trimEnd()}…`
                  : firstLine;
            }
          }
          return { ...c, title: nextTitle, messages: [...c.messages, newMsg] };
        }),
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

  const renameConversation = useCallback((conversationId: string, title: string) => {
    const trimmed = title.trim().slice(0, 80);
    if (!trimmed) return;
    setState((prev) => ({ ...prev, conversations: prev.conversations.map((c) => (c.id === conversationId ? { ...c, title: trimmed } : c)) }));
  }, []);

  const togglePinConversation = useCallback((conversationId: string) => {
    setState((prev) => ({ ...prev, conversations: prev.conversations.map((c) => (c.id === conversationId ? { ...c, pinned: !c.pinned } : c)) }));
  }, []);

  const setConversationMode = useCallback((conversationId: string, mode: ChatMode) => {
    setState((prev) => ({ ...prev, conversations: prev.conversations.map((c) => (c.id === conversationId ? { ...c, mode } : c)) }));
  }, []);

  const truncateConversationFrom = useCallback((conversationId: string, messageId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        const idx = c.messages.findIndex((m) => m.id === messageId);
        return idx === -1 ? c : { ...c, messages: c.messages.slice(0, idx) };
      }),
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
      refreshBookmark,
      revertUnsaved,
      actionCue,
      triggerActionCue,
      clearActionCue,
      login,
      changeSpaceIcon,
      updateJournals,
      deleteJournal,
      writeDiary,
      writeCoverStickers,
      deleteDiarySheet,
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
      movePendingTasksToTomorrow,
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
      toggleLink,
      addLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      emptyLibraryTrash,
      addSpace,
      deleteSpace,
      importBackup,
      addChatMessage,
      createConversation,
      renameConversation,
      togglePinConversation,
      setConversationMode,
      truncateConversationFrom,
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
      refreshBookmark,
      revertUnsaved,
      actionCue,
      triggerActionCue,
      clearActionCue,
      login,
      changeSpaceIcon,
      updateJournals,
      deleteJournal,
      writeDiary,
      writeCoverStickers,
      deleteDiarySheet,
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
      movePendingTasksToTomorrow,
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
      toggleLink,
      addLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      emptyLibraryTrash,
      addSpace,
      deleteSpace,
      importBackup,
      addChatMessage,
      createConversation,
      renameConversation,
      togglePinConversation,
      setConversationMode,
      truncateConversationFrom,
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
      {!saveError && removed.length > 0 && (
        <div className="fixed inset-x-3 bottom-5 z-50 mx-auto flex w-fit max-w-[90vw] items-center gap-4 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-4 text-sm text-[var(--text-dark-primary)] shadow-lg">
          <span role="status">{removed.at(-1)?.label}</span>
          <button type="button" className="min-h-11 cursor-pointer underline" onClick={() => {
            setState(removed[removed.length - 1].undo);
            setRemoved(stack => stack.slice(0, -1));
          }}>Desfazer</button>
        </div>
      )}
      <FocusClock account={state.user.authenticated ? state.user.email : undefined} key={JSON.stringify([state.user.email, state.user.authenticated, state.focus.durationMinutes])} minutes={state.focus.durationMinutes}>{children}</FocusClock>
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
