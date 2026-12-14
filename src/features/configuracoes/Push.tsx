"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/ui";

export function Push() {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if ("PushManager" in window) {
      fetch("/api/push")
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => {
          if (d) setActive(Boolean(d.enabled));
        })
        .catch(() => setStatus("Conexão indisponível."));
    }
  }, []);

  async function toggle() {
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      setStatus("Este navegador não oferece notificações em segundo plano.");
      return;
    }
    setBusy(true);
    try {
      if (!active && (await Notification.requestPermission()) !== "granted") throw Error();
      const registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration?.active) throw Error();
      const manager = registration.pushManager;
      let sub = await manager.getSubscription();
      if (!active && !sub) {
        const { key } = await (await fetch("/api/push")).json();
        sub = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      }
      const response = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(active ? { disable: true } : sub),
      });
      if (!response.ok) throw Error();
      if (active) await sub?.unsubscribe();
      setActive(!active);
      setStatus(active ? "Envios desativados." : "Lembretes ativados enquanto a sessão estiver válida.");
    } catch {
      setStatus("Confira a permissão de notificações e se o aplicativo está instalado e conectado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5 border-t border-[var(--surface-dark-border)] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium text-[var(--text-dark-primary)]">
              Notificações push (app fechado)
            </p>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                active
                  ? "border-[var(--role-habit)]/40 bg-[var(--role-habit)]/10 text-[var(--role-habit)]"
                  : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)]"
              }`}
            >
              {active ? "Ativo" : "Desativado"}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-dark-secondary)]">
            Avisos de tarefas no horário, hábitos diários às 19h e metas às segundas às 9h (São Paulo).
          </p>
        </div>
        <Button
          size="sm"
          variant={active ? "focus" : "secondary"}
          aria-pressed={active}
          disabled={busy}
          onClick={toggle}
          className="shrink-0"
        >
          {active ? "Desativar push" : "Ativar push"}
        </Button>
      </div>
      <p role="status" className={`text-xs text-[var(--text-dark-secondary)] ${status ? "" : "sr-only"}`}>
        {status}
      </p>
    </div>
  );
}
