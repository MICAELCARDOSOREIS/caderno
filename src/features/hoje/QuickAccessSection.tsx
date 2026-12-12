"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Lightbulb, Target } from "lucide-react";

const QUICK_ACCESS_ITEMS = [
  {
    href: "/ideias",
    title: "Ideias",
    Icon: Lightbulb,
    description: "Capture notas e inspirações.",
  },
  {
    href: "/metas",
    title: "Metas",
    Icon: Target,
    description: "Acompanhe o progresso dos seus objetivos.",
  },
  {
    href: "/biblioteca",
    title: "Biblioteca",
    Icon: BookOpen,
    description: "Reúna suas leituras e referências.",
  },
];

export function QuickAccessSection() {
  return (
    <section aria-labelledby="acesso-rapido-heading" className="mt-8">
      <h2
        id="acesso-rapido-heading"
        className="mb-3 text-sm font-medium text-[var(--text-dark-secondary)]"
      >
        Acesso rápido
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {QUICK_ACCESS_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between gap-4 rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-5 transition-colors hover:border-[var(--text-dark-muted)] hover:bg-[var(--surface-dark-elevated)]"
          >
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-dark-primary)]">
                <item.Icon size={16} aria-hidden="true" />
                {item.title}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
                {item.description}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] transition-colors group-hover:text-white"
            >
              <ArrowRight className="h-3.5 w-3.5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
