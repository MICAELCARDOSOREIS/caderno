"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  Download,
  LayoutGrid,
  Lightbulb,
  MessageCircle,
  Plus,
  Search,
  Target,
  LogOut, KeyRound, PanelLeft,
  Menu,
  MousePointer2,
  X,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { useFocusTimer } from "@/shared/lib/focus-clock";
import { getTodayISO } from "@/shared/lib/date";
import type { SpaceIconName } from "@/shared/types/domain";
import { BackupModal } from "./BackupModal";
import { QuickSearchModal } from "./QuickSearchModal";
import { RecoveryModal } from "./RecoveryModal";
import { CreateSpaceModal } from "./CreateSpaceModal";

const NAV_ITEMS = [
  { href: "/hoje", label: "Hoje", Icon: LayoutGrid },
  { href: "/chat", label: "Chat IA", Icon: MessageCircle },
  { href: "/agenda", label: "Agenda", Icon: Calendar },
  { href: "/foco", label: "Foco do Dia", Icon: Clock },
  { href: "/habitos", label: "Hábitos", Icon: CheckSquare },
  { href: "/ideias", label: "Ideias", Icon: Lightbulb },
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
  const pathname = usePathname();
  const { state, hydrated, syncStatus, actionCue, triggerActionCue, clearActionCue, recordFocusSession, logout } = useCaderno();
  const { status: focusStatus } = useFocusTimer();
  const [spaceModalOpen, setSpaceModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [remindersOn, setRemindersOn] = useState(false);
  const notifiedTasks = useRef<Set<string>>(new Set());
  const prevFocusStatus = useRef(focusStatus);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    try {
      setRemindersOn(localStorage.getItem("caderno-reminders") === "on");
    } catch { /* Preferência opcional */ }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
    if (prevFocusStatus.current === "running" && focusStatus === "completed") {
      if (state.focus.durationMinutes > 15) {
        recordFocusSession(state.focus.durationMinutes, state.focus.priorityTitle || "Sessão de foco");
      }
      if (remindersOn) {
        notifyUser("Bloco de foco concluído!", state.focus.priorityTitle || "Hora de uma pausa.", "/foco", "Foco do Dia", "focus", "var(--role-focus)");
      }
    }
    prevFocusStatus.current = focusStatus;
  }, [focusStatus, remindersOn, state.focus.durationMinutes, state.focus.priorityTitle, recordFocusSession, notifyUser]);

  const toggleReminders = async () => {
    const next = !remindersOn;
    if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => {});
    }
    setRemindersOn(next);
    try { localStorage.setItem("caderno-reminders", next ? "on" : "off"); } catch { /* Preferência opcional */ }
  };

  useEffect(() => {
    if (!actionCue) {
      setCursorPos(null);
      return;
    }
    const startX = Math.round(window.innerWidth * 0.56);
    const startY = Math.round(window.innerHeight * 0.62);
    setCursorPos({ x: startX, y: startY });

    const raf = window.requestAnimationFrame(() => {
      const target = document.querySelector(`aside.app-nav a[href="${actionCue.route}"]`);
      if (target) {
        const rect = target.getBoundingClientRect();
        setCursorPos({ x: Math.round(rect.left + rect.width - 20), y: Math.round(rect.top + rect.height / 2) });
      } else {
        setCursorPos({ x: 24, y: 84 });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [actionCue]);

  const [recovery, setRecovery] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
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
          aria-label="Busca rápida (Ctrl+K)"
          title="Busca rápida (Ctrl+K)"
          className="mb-3 flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Busca rápida</span>
          </span>
          <kbd className="hidden rounded border border-[var(--surface-dark-border)] px-1.5 py-0.5 text-[10px] sm:inline">Ctrl+K</kbd>
        </button>
        {[NAV_ITEMS, spaces].map((group, index) => (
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
        <button
          type="button"
          title={remindersOn ? "Desativar lembretes" : "Ativar lembretes"}
          aria-label={remindersOn ? "Desativar lembretes" : "Ativar lembretes"}
          aria-pressed={remindersOn}
          className={`grid size-10 shrink-0 place-items-center rounded-xl hover:bg-[var(--surface-dark-elevated)] ${remindersOn ? "text-[var(--role-focus)]" : ""}`}
          onClick={toggleReminders}
        >
          {remindersOn ? <Bell size={17} /> : <BellOff size={17} />}
        </button>
        <button type="button" title="Backup do Caderno" aria-label="Backup do Caderno"
          className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-[var(--surface-dark-elevated)]"
          onClick={() => { closeMenu(); setBackupOpen(true); }}>
          <Download size={17} />
        </button>
        <button type="button" title="Recuperação da conta" aria-label="Recuperação da conta"
          className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-[var(--surface-dark-elevated)]"
          onClick={() => { closeMenu(); setRecovery(true); }}>
          <KeyRound size={17} />
        </button>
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
    <div className="flex min-h-dvh bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]">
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
      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
      {recovery && <RecoveryModal onClose={() => setRecovery(false)} />}
      <CreateSpaceModal
        open={spaceModalOpen}
        onClose={() => setSpaceModalOpen(false)}
      />

      {actionCue && (
        <div
          key={actionCue.id}
          role="status"
          aria-live="polite"
          style={{
            left: cursorPos ? `${cursorPos.x}px` : "56vw",
            top: cursorPos ? `${cursorPos.y}px` : "62vh",
            transition: "left 750ms cubic-bezier(0.22, 1, 0.36, 1), top 750ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="fixed z-50 flex items-start gap-2"
        >
          <span
            aria-hidden="true"
            style={{ color: actionCue.color, filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.65))" }}
            className="-mt-1 -ml-1 shrink-0"
          >
            <MousePointer2 className="h-6 w-6 fill-current" />
          </span>
          <div
            style={{ borderColor: actionCue.color }}
            className="action-cue-float flex max-w-[16rem] items-start gap-2 rounded-2xl border bg-[var(--surface-dark-card)] p-3 text-xs text-[var(--text-dark-primary)] shadow-xl"
          >
            <div className="min-w-0 flex-1">
              <p style={{ color: actionCue.color }} className="font-semibold">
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
                  className="mt-1.5 inline-block font-medium underline underline-offset-4 hover:opacity-80"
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
        </div>
      )}
    </div>
  );
}
