"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCaderno } from "@/shared/lib/caderno-store";

export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const { hydrated, state } = useCaderno();
  const router = useRouter();
  useEffect(() => {
    if (hydrated && !state.user.authenticated) router.replace("/entrar");
  }, [hydrated, state.user.authenticated, router]);

  if (!hydrated || !state.user.authenticated) {
    return (
      <div
        role="status"
        aria-label="Carregando o Caderno…"
        className="flex min-h-dvh bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]"
      >
        <aside className="hidden w-60 shrink-0 border-r border-[var(--surface-dark-border)] bg-[var(--surface-dark-sidebar)] p-4 lg:flex lg:flex-col lg:gap-4">
          <div className="h-6 w-24 animate-pulse rounded-lg bg-[var(--surface-dark-elevated)]" />
          <div className="space-y-2 pt-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-9 animate-pulse rounded-xl bg-[var(--surface-dark-card)]" />
            ))}
          </div>
        </aside>
        <div className="flex-1 p-6 md:p-10">
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="h-8 w-48 animate-pulse rounded-xl bg-[var(--surface-dark-card)]" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="h-64 animate-pulse rounded-2xl bg-[var(--surface-dark-card)] lg:col-span-7" />
              <div className="h-64 animate-pulse rounded-2xl bg-[var(--surface-dark-card)] lg:col-span-5" />
            </div>
          </div>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
