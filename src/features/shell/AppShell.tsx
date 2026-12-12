"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  LayoutGrid,
  Lightbulb,
  MessageCircle,
  Plus,
  Target,
  LogOut, KeyRound, PanelLeft,
  Menu,
  X,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { SpaceIconName } from "@/shared/types/domain";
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
  const { state, hydrated, syncStatus, logout } = useCaderno();
  const [spaceModalOpen, setSpaceModalOpen] = useState(false);

  const [recovery, setRecovery] = useState(false);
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
        {[NAV_ITEMS, spaces].map((group, index) => (
          <React.Fragment key={index}>
            {index === 1 && (
              <p className="mt-5 mb-2 border-t border-[var(--surface-dark-border)] px-3 pt-5 text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Espaços
              </p>
            )}
            {group.map(({ href, label, Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={closeMenu}
                  title={label} aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={`mb-1 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                    active
                      ? "bg-[var(--surface-dark-elevated)] font-medium"
                      : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-[var(--text-dark-primary)]"
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className="truncate">{label}</span>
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

      {recovery && <RecoveryModal onClose={() => setRecovery(false)} />}
      <CreateSpaceModal
        open={spaceModalOpen}
        onClose={() => setSpaceModalOpen(false)}
      />
    </div>
  );
}
