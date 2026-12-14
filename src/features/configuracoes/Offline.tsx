"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, HardDrive, Trash2 } from "lucide-react";
import { Install } from "@/features/shell";
import { Button, Card } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";

const key = "caderno-offline-note";

export function Offline() {
  const { addIdea, state } = useCaderno();
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setNote(localStorage.getItem(key) || "");
    read();
    window.addEventListener("storage", read);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.ready.then(() => setReady(true));
    return () => window.removeEventListener("storage", read);
  }, []);

  const imported = state.ideas.some((i) => i.content === note);

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[var(--surface-dark-border)] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-work)]"
          >
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
                Instalação e uso offline
              </h3>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  ready
                    ? "border-[var(--role-habit)]/40 bg-[var(--role-habit)]/10 text-[var(--role-habit)]"
                    : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)]"
                }`}
              >
                {ready ? "Offline disponível" : "Sem cache offline"}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
              {ready
                ? "Prepare uma cópia cifrada neste dispositivo antes de ficar sem conexão."
                : "O modo offline ainda não está disponível neste navegador."}
            </p>
          </div>
        </div>
        <a
          href="/offline.html"
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-4 py-2 text-xs font-medium text-[var(--text-dark-primary)] transition-colors hover:border-[var(--text-dark-muted)] sm:self-center"
        >
          <span>Abrir área offline</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="mt-4 space-y-4">
        <Install />

        {note.trim() && (
          <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Rascunho salvo neste navegador
              </p>
              {imported && (
                <span className="inline-flex items-center rounded-full border border-[var(--role-habit)]/40 bg-[var(--role-habit)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--role-habit)]">
                  Já importado
                </span>
              )}
            </div>
            <p className="max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-3 text-sm text-[var(--text-dark-primary)]">
              {note}
            </p>
            {imported && (
              <p className="text-xs text-[var(--text-dark-secondary)]">
                Já existe uma ideia com este texto. Confira a sincronização antes de apagar a cópia local.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!imported && (
                <Button
                  size="sm"
                  onClick={() =>
                    addIdea({
                      title: note.trim().split("\n")[0].slice(0, 80),
                      content: note,
                      pinned: false,
                      draft: false,
                      category: "personal",
                    })
                  }
                >
                  Importar como ideia
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5 text-[var(--role-urgent)]"
                onClick={() => {
                  if (localStorage.getItem(key) === note && confirm("Apagar este rascunho do navegador?")) {
                    localStorage.removeItem(key);
                    setNote("");
                  }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apagar cópia local</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
