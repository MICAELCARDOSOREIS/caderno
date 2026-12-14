"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  BookHeart,
  Calendar,
  CheckSquare,
  Clock,
  LayoutGrid,
  Lightbulb,
  MessageCircle,
  Plus,
  Search,
  Settings,
  Target,
  LogOut, PanelLeft,
  Menu,
  X,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { useFocusTimer } from "@/shared/lib/focus-clock";
import { getTodayISO } from "@/shared/lib/date";
import type { SpaceIconName } from "@/shared/types/domain";
import { usePreferences } from "./Preferences";
import { QuickSearchModal } from "./QuickSearchModal";
import { CreateSpaceModal } from "./CreateSpaceModal";

const NAV_ITEMS = [
  { href: "/hoje", label: "Hoje", Icon: LayoutGrid },
  { href: "/chat", label: "Chat IA", Icon: MessageCircle },
  { href: "/agenda", label: "Agenda", Icon: Calendar },
  { href: "/foco", label: "Foco do Dia", Icon: Clock },
  { href: "/habitos", label: "Hábitos", Icon: CheckSquare },
  { href: "/ideias", label: "Ideias", Icon: Lightbulb },
  { href: "/diario", label: "Diário", Icon: BookHeart },
  { href: "/metas", label: "Metas", Icon: Target },
  { href: "/biblioteca", label: "Biblioteca", Icon: BookOpen },
];

const SPACE_ICON_MAP: Record<
  SpaceIconName,
  React.ComponentType<{ className?: string }>
> = {
  projetos: Calendar,
  ideias: Lightbulb,
  metas: Target,
  leitura: BookOpen,
};

interface AppShellProps {
  breadcrumb?: string;
  primaryAction?: React.ReactNode;
  hideTopbar?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  breadcrumb,
  primaryAction,
  hideTopbar = false,
  children,
}: AppShellProps) {
  const { value: prefs } = usePreferences();
  const shortcut = prefs.shortcut === "off" ? "" : "Ctrl+" + prefs.shortcut.toUpperCase();
  const navigationItems = [...NAV_ITEMS].sort((a,b) => Number(b.href === prefs.first) - Number(a.href === prefs.first));
  const pathname = usePathname();
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  const { state, hydrated, syncStatus, actionCue, triggerActionCue, clearActionCue, recordFocusSession, logout } = useCaderno();
  const { status: focusStatus, completedAt } = useFocusTimer();
  const [spaceModalOpen, setSpaceModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [remindersOn, setRemindersOn] = useState(false);
  const notifiedTasks = useRef<Set<string>>(new Set());
  const prevFocusStatus = useRef(focusStatus);

  useEffect(() => {
    const syncReminders = () => {
      try {
        setRemindersOn(localStorage.getItem("caderno-reminders") === "on");
      } catch { /* Preferência opcional */ }
    };
    syncReminders();
    window.addEventListener("caderno-reminders-changed", syncReminders);
    return () => window.removeEventListener("caderno-reminders-changed", syncReminders);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && prefs.shortcut !== "off" && event.key.toLowerCase() === prefs.shortcut) {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prefs.shortcut]);

  const notifyUser = React.useCallback((title: string, body: string, route: string, routeLabel: string, role: "focus" | "work" | "personal", color: string) => {
    triggerActionCue({ label: title, detail: body, role, color, route, routeLabel });
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification(title, { body }); } catch { /* Ambiente sem suporte */ }
    }
  }, [triggerActionCue]);

  useEffect(() => {
    if (!remindersOn) return;
    const checkDueTasks = () => {
      const today = getTodayISO();
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      for (const task of state.tasks) {
        if (task.completed || task.date !== today || task.time !== hhmm) continue;
        const key = `${task.id}-${today}-${hhmm}`;
        if (notifiedTasks.current.has(key)) continue;
        notifiedTasks.current.add(key);
        notifyUser(
          `Lembrete · ${task.time}`,
          task.title,
          "/agenda",
          "Agenda",
          task.category,
          task.category === "personal" ? "var(--role-personal)" : "var(--role-work)"
        );
      }
    };
    checkDueTasks();
    const timer = window.setInterval(checkDueTasks, 30000);
    return () => window.clearInterval(timer);
  }, [remindersOn, state.tasks, notifyUser]);

  useEffect(() => {
    if (focusStatus === "completed" && completedAt) {
      if (state.focus.durationMinutes > 15) {
        recordFocusSession(state.focus.durationMinutes, state.focus.priorityTitle || "Sessão de foco", completedAt);
      }
      if (remindersOn && prevFocusStatus.current === "running") {
        notifyUser("Bloco de foco concluído!", state.focus.priorityTitle || "Hora de uma pausa.", "/foco", "Foco do Dia", "focus", "var(--role-focus)");
      }
    }
    prevFocusStatus.current = focusStatus;
  }, [focusStatus, completedAt, remindersOn, state.focus.durationMinutes, state.focus.priorityTitle, recordFocusSession, notifyUser]);

  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try { setCollapsed(sessionStorage.getItem("compact-menu") === "true"); } catch { /* Preferência opcional */ }
  }, []);
  const drawer = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => {
    if (drawer.current?.open) drawer.current.close();
  };

  useEffect(() => {
    if (!menuOpen) return;
    const dialog = drawer.current;
    dialog?.showModal();
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialog?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [menuOpen]);

  const spaces = state.spaces.map((space) => ({
    href: `/espacos/${space.slug}`,
    label: space.name,
    Icon: SPACE_ICON_MAP[space.icon] ?? Calendar,
  }));

  const navigation = (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <Link href="/" className="text-xl font-bold tracking-tight">
          Caderno.
        </Link>
        {!menuOpen && <button type="button" aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          aria-expanded={!collapsed} className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-dark-elevated)]"
          onClick={() => {
            setCollapsed(!collapsed);
            try { sessionStorage.setItem("compact-menu", String(!collapsed)); } catch { /* Preferência opcional */ }
          }}><PanelLeft size={18} /></button>}
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={closeMenu}
          className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-dark-elevated)]"
          hidden={!menuOpen}
        >
          <X size={20} />
        </button>
      </div>
      <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-3 pb-4">
        <button
          type="button"
          onClick={() => { closeMenu(); setSearchOpen(true); }}
          aria-label={shortcut ? `Busca rápida (${shortcut})` : "Busca rápida"}
          title={shortcut ? `Busca rápida (${shortcut})` : "Busca rápida"}
          className="mb-3 flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1 truncate text-left">Busca rápida</span>
          <kbd className="hidden rounded border border-[var(--surface-dark-border)] px-1.5 py-0.5 text-[10px] sm:inline">{shortcut}</kbd>
        </button>
        {[navigationItems, spaces].map((group, index) => (
          <React.Fragment key={index}>
            {index === 1 && (
              <p className="mt-5 mb-2 border-t border-[var(--surface-dark-border)] px-3 pt-5 text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Espaços
              </p>
            )}
            {group.map(({ href, label, Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              const highlighted = actionCue?.route === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={closeMenu}
                  title={label} aria-label={label}
                  aria-current={active ? "page" : undefined}
                  style={highlighted ? { boxShadow: `0 0 0 1px ${actionCue.color}` } : undefined}
                  className={`mb-1 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                    active
                      ? "bg-[var(--surface-dark-elevated)] font-medium"
                      : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-[var(--text-dark-primary)]"
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className="truncate">{label}</span>
                  {highlighted && (
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: actionCue.color }}
                      className="ml-auto h-2 w-2 shrink-0 rounded-full animate-pulse"
                    />
                  )}
                </Link>
              );
            })}
          </React.Fragment>
        ))}
        <button
          type="button"
          aria-label="Criar espaço" title="Criar espaço"
          onClick={() => {
            closeMenu();
            setSpaceModalOpen(true);
          }}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-[var(--text-dark-primary)]"
        >
          <Plus className="shrink-0" size={18} />
          <span>Criar espaço</span>
        </button>
      </nav>
      {syncStatus !== "idle" && (
        <p
          role="status"
          className="border-t border-[var(--surface-dark-border)] px-4 py-1.5 text-xs text-[var(--text-dark-secondary)]"
        >
          {syncStatus === "saving"
            ? "Salvando alterações…"
            : syncStatus === "saved"
              ? "Alterações salvas"
              : "Falha ao sincronizar"}
        </p>
      )}
      <div className="flex items-center gap-2 border-t border-[var(--surface-dark-border)] p-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--surface-dark-elevated)] text-sm font-semibold uppercase">
          {state.user.name.slice(0, 1)}
        </span>
        <span className="flex-1 truncate text-sm">{state.user.name}</span>
        <Link
          href="/configuracoes"
          onClick={closeMenu}
          title="Configurações"
          aria-label="Configurações"
          aria-current={pathname === "/configuracoes" ? "page" : undefined}
          className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors hover:bg-[var(--surface-dark-elevated)] ${pathname === "/configuracoes" ? "bg-[var(--surface-dark-elevated)] text-white" : "text-[var(--text-dark-secondary)]"}`}
        >
          <Settings size={17} />
        </Link>
        <button
          type="button"
          onClick={logout}
          title="Sair"
          aria-label="Sair"
          className="grid size-11 place-items-center rounded-xl text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)]"
        >
          <LogOut size={18} />
        </button>
      </div>
    </>
  );

  return (
    <div data-panel={prefs.theme} className="flex min-h-dvh bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]">
      <aside data-compact={collapsed} className="app-nav sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-[var(--surface-dark-border)] bg-[var(--surface-dark-sidebar)] lg:flex">
        {!menuOpen && navigation}
      </aside>
      <dialog
        ref={drawer}
        aria-label="Menu"
        onClose={() => setMenuOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
        className="m-0 h-dvh max-h-dvh w-72 max-w-[90vw] bg-[var(--surface-dark-sidebar)] text-[var(--text-dark-primary)] backdrop:bg-black/60"
      >
        {menuOpen && <div className="flex h-full flex-col">{navigation}</div>}
      </dialog>
      <div className="app-page min-w-0 flex-1">
        <header className={`flex min-h-16 items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] px-4 py-2 md:px-10 ${hideTopbar ? "lg:hidden" : ""}`}>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <button
              type="button"
              aria-label="Abrir menu"
              aria-haspopup="dialog"
              onClick={() => setMenuOpen(true)}
              className="-ml-2 grid size-10 shrink-0 place-items-center rounded-xl hover:bg-[var(--surface-dark-elevated)] lg:hidden"
            >
              <Menu size={20} />
            </button>
            <span className="hidden text-[var(--text-dark-secondary)] sm:inline">Meu espaço</span>
            <span aria-hidden="true" className="hidden text-[var(--text-dark-muted)] sm:inline">/</span>
            <span className="truncate font-medium">{breadcrumb ?? "Caderno."}</span>
          </div>
          {primaryAction && <div className="shrink-0">{primaryAction}</div>}
        </header>
        <main aria-busy={!hydrated} className={hideTopbar ? "px-6 pt-2 pb-12 md:px-10" : "px-4 pt-6 pb-12 md:px-10 md:pt-8"}>
          {children}
        </main>
      </div>

      <QuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <CreateSpaceModal
        open={spaceModalOpen}
        onClose={() => setSpaceModalOpen(false)}
      />

      {actionCue && (
        <div
          key={actionCue.id}
          role="status"
          aria-live="polite"
          style={{ borderLeftColor: actionCue.color }}
          className="fixed bottom-5 right-5 z-50 flex w-[calc(100vw-2.5rem)] max-w-xs items-start gap-2.5 rounded-2xl border border-l-4 border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-3.5 text-xs text-[var(--text-dark-primary)] shadow-xl"
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[var(--text-dark-primary)]">
              {actionCue.label}
            </p>
            <p className="mt-0.5 truncate text-[var(--text-dark-secondary)]">
              {actionCue.detail}
            </p>
            {pathname !== actionCue.route && (
              <Link
                href={actionCue.route}
                onClick={clearActionCue}
                style={{ color: actionCue.color }}
                className="mt-2 inline-block font-medium underline underline-offset-4 hover:opacity-80"
              >
                Ver em {actionCue.routeLabel} →
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={clearActionCue}
            aria-label="Fechar aviso"
            className="rounded-full p-1 text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
