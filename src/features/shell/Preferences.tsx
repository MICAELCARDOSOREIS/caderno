"use client";
import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Card } from "@/shared/ui";

const defaults = { theme: "grafite", shortcut: "k", first: "/hoje" };

function suppressTransitionsOnThemeSwap() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.add("theme-switching");
  void root.offsetWidth;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  });
}

export function usePreferences() {
  const { state } = useCaderno();
  const key = "caderno-prefs:" + state.user.email;
  const [value, setValue] = useState(defaults);
  useEffect(() => {
    const read = () => {
      try { setValue({ ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") }); }
      catch { setValue(defaults); }
    };
    read();
    window.addEventListener("caderno-prefs", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("caderno-prefs", read);
      window.removeEventListener("storage", read);
    };
  }, [key]);
  return {
    value,
    save(patch: Partial<typeof defaults>) {
      if (patch.theme && patch.theme !== value.theme) {
        suppressTransitionsOnThemeSwap();
      }
      localStorage.setItem(key, JSON.stringify({ ...value, ...patch }));
      window.dispatchEvent(new Event("caderno-prefs"));
    },
  };
}

export function Preferences() {
  const { value, save } = usePreferences();
  const selectClass =
    "mt-1.5 block min-h-11 w-full min-w-0 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-base text-[var(--text-dark-primary)] transition-colors hover:border-[var(--text-dark-muted)] sm:text-sm";

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-start gap-3.5 border-b border-[var(--surface-dark-border)] pb-4">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-personal)]"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
            Personalização neste navegador
          </h3>
          <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
            Escolha o tema visual, a tela inicial do menu e o atalho da busca rápida para esta conta.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="block text-xs font-medium text-[var(--text-dark-secondary)]">
          Tema do painel
          <select
            className={selectClass}
            value={value.theme}
            onChange={(e) => save({ theme: e.target.value })}
          >
            <option value="claro">Claro</option>
            <option value="grafite">Grafite</option>
            <option value="preto">Preto intenso</option>
            <option value="contraste">Alto contraste</option>
          </select>
        </label>
        <label className="block text-xs font-medium text-[var(--text-dark-secondary)]">
          Primeiro módulo do menu
          <select
            className={selectClass}
            value={value.first}
            onChange={(e) => save({ first: e.target.value })}
          >
            {[
              { label: "Hoje", href: "/hoje" },
              { label: "Chat", href: "/chat" },
              { label: "Agenda", href: "/agenda" },
              { label: "Foco", href: "/foco" },
              { label: "Hábitos", href: "/habitos" },
              { label: "Ideias", href: "/ideias" },
              { label: "Diário", href: "/diario" },
              { label: "Metas", href: "/metas" },
              { label: "Biblioteca", href: "/biblioteca" },
            ].map(({ label, href }) => (
              <option key={href} value={href}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[var(--text-dark-secondary)]">
          Atalho de busca
          <select
            className={selectClass}
            value={value.shortcut}
            onChange={(e) => save({ shortcut: e.target.value })}
          >
            <option value="k">Ctrl / ⌘ + K</option>
            <option value="j">Ctrl / ⌘ + J</option>
            <option value="off">Desativado</option>
          </select>
        </label>
      </div>
    </Card>
  );
}
