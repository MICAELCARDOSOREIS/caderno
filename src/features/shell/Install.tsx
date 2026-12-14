"use client";

import { useEffect, useState } from "react";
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
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",installed);
    return () => {
      window.removeEventListener("beforeinstallprompt",capture);
      window.removeEventListener("appinstalled",installed);
    };
  },[]);
  return null;
}

export function Install() {
  const [ready,setReady] = useState(false);
  const [status,setStatus] = useState("");
  useEffect(() => {
    function refresh() {
      setReady(!!offer);
      if (window.matchMedia?.("(display-mode: standalone)").matches) setStatus("Você está usando o aplicativo instalado.");
    }
    refresh();
    window.addEventListener("caderno-install",refresh);
    return () => window.removeEventListener("caderno-install",refresh);
  },[]);
  return <div className="space-y-2 text-sm">
    <h3 className="font-medium">Instalar o Caderno</h3>
    {ready && <Button size="sm" onClick={async () => {
      const event = offer;
      if (!event) return;
      offer = undefined;
      setReady(false);
      try {
        await event.prompt();
        if ((await event.userChoice).outcome === "accepted") setStatus("Instalação solicitada.");
      } catch { setStatus("Abra o menu do navegador para instalar."); }
    }}>Instalar neste dispositivo</Button>}
    <p role="status" className="text-xs text-[var(--text-dark-secondary)]">{status || "No menu do navegador, escolha Instalar aplicativo ou Adicionar à Tela de Início. No iPhone, abra Compartilhar no Safari."}</p>
  </div>;
}
