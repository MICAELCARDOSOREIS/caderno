"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useCaderno,
  type ActionCue,
  type SyncStatus,
} from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { useFocusTimer } from "@/shared/lib/focus-clock";
import type { CustomSpace } from "@/shared/types/domain";
import { shellUseCases as defaultShellUseCases } from "@/features/shell/di/container";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";
import { usePreferencesViewModel } from "@/features/shell/viewmodel/usePreferencesViewModel";

export interface ShellViewModelState {
  theme: string;
  firstModule: string;
  shortcutLabel: string;
  userName: string;
  userInitial: string;
  spaces: CustomSpace[];
  hydrated: boolean;
  syncStatus: SyncStatus;
  actionCue: ActionCue | null;
  collapsed: boolean;
  menuOpen: boolean;
  searchOpen: boolean;
  spaceModalOpen: boolean;
}

export interface ShellViewModelActions {
  openSearch: () => void;
  closeSearch: () => void;
  openSpaceModal: () => void;
  closeSpaceModal: () => void;
  toggleCollapsed: () => void;
  openMenu: () => void;
  setMenuOpen: (open: boolean) => void;
  clearActionCue: () => void;
  logout: () => void;
  sortNavItems: <T extends { href: string }>(items: readonly T[]) => T[];
}

/**
 * ViewModel principal do AppShell: gerencia estado de navegação, busca rápida,
 * lembretes de tarefas/foco e preferências da barra lateral.
 */
export function useShellViewModel(
  useCases: IShellUseCases = defaultShellUseCases,
): [ShellViewModelState, ShellViewModelActions] {
  const [{ preferences }] = usePreferencesViewModel(useCases);
  const {
    state,
    hydrated,
    syncStatus,
    actionCue,
    triggerActionCue,
    clearActionCue,
    recordFocusSession,
    logout,
  } = useCaderno();
  const { status: focusStatus, completedAt } = useFocusTimer();

  const [spaceModalOpen, setSpaceModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [remindersOn, setRemindersOn] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifiedTasks = useRef<Set<string>>(new Set());
  const prevFocusStatus = useRef(focusStatus);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    const syncReminders = () => {
      try {
        setRemindersOn(localStorage.getItem("caderno-reminders") === "on");
      } catch {
        /* Preferência opcional */
      }
    };
    syncReminders();
    window.addEventListener("caderno-reminders-changed", syncReminders);
    return () =>
      window.removeEventListener("caderno-reminders-changed", syncReminders);
  }, []);

  useEffect(() => {
    try {
      setCollapsed(sessionStorage.getItem("compact-menu") === "true");
    } catch {
      /* Preferência opcional */
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        preferences.shortcut !== "off" &&
        event.key.toLowerCase() === preferences.shortcut
      ) {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preferences.shortcut]);

  const notifyUser = useCallback(
    (
      title: string,
      body: string,
      route: string,
      routeLabel: string,
      role: "focus" | "work" | "personal",
      color: string,
    ) => {
      triggerActionCue({ label: title, detail: body, role, color, route, routeLabel });
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(title, { body });
        } catch {
          /* Ambiente sem suporte */
        }
      }
    },
    [triggerActionCue],
  );

  useEffect(() => {
    if (!remindersOn) return;
    const checkDueTasks = () => {
      const today = getTodayISO();
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const dueNotifications = useCases.findDueTaskNotifications(
        state.tasks,
        today,
        hhmm,
        notifiedTasks.current,
      );
      for (const item of dueNotifications) {
        notifiedTasks.current.add(item.key);
        notifyUser(
          item.title,
          item.detail,
          item.route,
          item.routeLabel,
          item.role,
          item.color,
        );
      }
    };
    checkDueTasks();
    const timer = window.setInterval(checkDueTasks, 30000);
    return () => window.clearInterval(timer);
  }, [notifyUser, remindersOn, state.tasks, useCases]);

  useEffect(() => {
    if (focusStatus === "completed" && completedAt) {
      if (useCases.shouldRecordCompletedFocusSession(state.focus.durationMinutes)) {
        recordFocusSession(
          state.focus.durationMinutes,
          state.focus.priorityTitle || "Sessão de foco",
          completedAt,
        );
      }
      if (remindersOn && prevFocusStatus.current === "running") {
        notifyUser(
          "Bloco de foco concluído!",
          state.focus.priorityTitle || "Hora de uma pausa.",
          "/foco",
          "Foco do Dia",
          "focus",
          "var(--role-focus)",
        );
      }
    }
    prevFocusStatus.current = focusStatus;
  }, [
    completedAt,
    focusStatus,
    notifyUser,
    recordFocusSession,
    remindersOn,
    state.focus.durationMinutes,
    state.focus.priorityTitle,
    useCases,
  ]);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const openSpaceModal = useCallback(() => setSpaceModalOpen(true), []);
  const closeSpaceModal = useCallback(() => setSpaceModalOpen(false), []);
  const openMenu = useCallback(() => setMenuOpen(true), []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem("compact-menu", String(next));
      } catch {
        /* Preferência opcional */
      }
      return next;
    });
  }, []);

  const sortNavItems = useCallback(
    <T extends { href: string }>(items: readonly T[]): T[] =>
      useCases.sortNavItemsByFirst(items, preferences.first),
    [preferences.first, useCases],
  );

  const shortcutLabel = useMemo(
    () => useCases.formatShortcutLabel(preferences.shortcut),
    [preferences.shortcut, useCases],
  );

  const viewState = useMemo<ShellViewModelState>(
    () => ({
      theme: preferences.theme,
      firstModule: preferences.first,
      shortcutLabel,
      userName: state.user.name,
      userInitial: state.user.name.slice(0, 1),
      spaces: state.spaces,
      hydrated,
      syncStatus,
      actionCue,
      collapsed,
      menuOpen,
      searchOpen,
      spaceModalOpen,
    }),
    [
      actionCue,
      collapsed,
      hydrated,
      menuOpen,
      preferences.first,
      preferences.theme,
      searchOpen,
      shortcutLabel,
      spaceModalOpen,
      state.spaces,
      state.user.name,
      syncStatus,
    ],
  );

  const actions = useMemo<ShellViewModelActions>(
    () => ({
      openSearch,
      closeSearch,
      openSpaceModal,
      closeSpaceModal,
      toggleCollapsed,
      openMenu,
      setMenuOpen,
      clearActionCue,
      logout,
      sortNavItems,
    }),
    [
      clearActionCue,
      closeSearch,
      closeSpaceModal,
      logout,
      openMenu,
      openSearch,
      openSpaceModal,
      sortNavItems,
      toggleCollapsed,
    ],
  );

  return [viewState, actions];
}
