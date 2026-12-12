"use client";

import React, { useState } from "react";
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
  User,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { SpaceIconName } from "@/shared/types/domain";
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
  const { state } = useCaderno();
  const [spaceModalOpen, setSpaceModalOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]">
      {/* Barra lateral fixa */}
      <aside
        aria-label="Navegação principal"
        className="sticky top-0 flex h-screen w-20 shrink-0 flex-col items-center justify-between border-r border-[var(--surface-dark-border)] bg-[var(--surface-dark-sidebar)] py-4"
      >
        <nav className="flex w-full flex-col items-center gap-1.5 overflow-y-auto px-2">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] leading-tight transition-colors ${
                  active
                    ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                    : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-white"
                }`}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2.5 bottom-2.5 w-0.5 rounded-full bg-white"
                  />
                ) : null}
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </Link>
            );
          })}

          {state.spaces.map((space) => {
            const href = `/espacos/${space.slug}`;
            const active = pathname === href;
            const Icon = SPACE_ICON_MAP[space.icon] ?? Calendar;
            return (
              <Link
                key={space.id}
                href={href}
                className={`relative flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] leading-tight transition-colors ${
                  active
                    ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                    : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-full">{space.name}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSpaceModalOpen(true)}
            className="mt-1 flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] leading-tight text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)]">
              <Plus className="h-4 w-4" />
            </span>
            <span>Criar espaço</span>
          </button>
        </nav>

        <Link
          href="/entrar"
          title="Conta"
          className="flex flex-col items-center gap-1 text-[10px] text-[var(--text-dark-secondary)] hover:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)]">
            <User className="h-4 w-4" />
          </span>
          <span className="max-w-[64px] truncate">{state.user.name}</span>
        </Link>
      </aside>

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {!hideTopbar ? (
          <header className="flex h-16 items-center justify-between px-6 md:px-10">
            <div className="flex items-center gap-2 text-xs text-[var(--text-dark-secondary)]">
              <Link
                href="/"
                className="rounded-full bg-[var(--surface-dark-elevated)] px-3 py-1 text-sm font-bold text-white"
              >
                Caderno.
              </Link>
              <span>Meu espaço</span>
              {breadcrumb ? (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="text-[var(--text-dark-primary)]">
                    {breadcrumb}
                  </span>
                </>
              ) : null}
            </div>
            {primaryAction ? <div>{primaryAction}</div> : null}
          </header>
        ) : null}

        <main className="flex-1 px-6 pb-12 pt-2 md:px-10">{children}</main>
      </div>

      <CreateSpaceModal
        open={spaceModalOpen}
        onClose={() => setSpaceModalOpen(false)}
      />
    </div>
  );
}
