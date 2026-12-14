"use client";

import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/shared/ui";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let offer: InstallEvent | undefined;
export function InstallListener() {
  useEffect(() => {
    function capture(event: Event) {
      event.preventDefault();
      offer = event as InstallEvent;
      window.dispatchEvent(new Event("caderno-install"));
    }
    function installed() {
      offer = undefined;
      window.dispatchEvent(new Event("caderno-install"));
    }
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return null;
}

export function Install() {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    function refresh() {
      setReady(!!offer);
      if (window.matchMedia?.("(display-mode: standalone)").matches) {
        setStatus("Você está usando o aplicativo instalado.");
      }
    }
    refresh();
    window.addEventListener("caderno-install", refresh);
    return () => window.removeEventListener("caderno-install", refresh);
  }, []);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium text-[var(--text-dark-primary)]">Instalar o Caderno</p>
        <p role="status" className="text-xs leading-relaxed text-[var(--text-dark-secondary)]">
          {status ||
            "No menu do navegador, escolha Instalar aplicativo ou Adicionar à Tela de Início. No iPhone, abra Compartilhar no Safari."}
        </p>
      </div>
      {ready && (
        <Button
          size="sm"
          className="shrink-0 self-start gap-1.5 sm:self-center"
          onClick={async () => {
            const event = offer;
            if (!event) return;
            offer = undefined;
            setReady(false);
            try {
              await event.prompt();
              if ((await event.userChoice).outcome === "accepted") {
                setStatus("Instalação solicitada.");
              }
            } catch {
              setStatus("Abra o menu do navegador para instalar.");
            }
          }}
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Instalar neste dispositivo</span>
        </Button>
      )}
    </div>
  );
}
