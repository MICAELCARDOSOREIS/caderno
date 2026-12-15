"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

let capturedInstallOffer: InstallPromptEvent | undefined;

export function resetCapturedInstallOfferForTests() {
  capturedInstallOffer = undefined;
}

/**
 * Registra ouvintes globais de instalação PWA no navegador.
 */
export function useInstallPromptListener() {
  useEffect(() => {
    function capture(event: Event) {
      event.preventDefault();
      capturedInstallOffer = event as InstallPromptEvent;
      window.dispatchEvent(new Event("caderno-install"));
    }

    function installed() {
      capturedInstallOffer = undefined;
      window.dispatchEvent(new Event("caderno-install"));
    }

    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
}

export interface InstallViewModelState {
  ready: boolean;
  status: string;
}

export interface InstallViewModelActions {
  promptInstall: () => Promise<void>;
}

/**
 * ViewModel para o cartão de instalação PWA do Caderno.
 */
export function useInstallViewModel(): [
  InstallViewModelState,
  InstallViewModelActions,
] {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    function refresh() {
      setReady(!!capturedInstallOffer);
      if (window.matchMedia?.("(display-mode: standalone)").matches) {
        setStatus("Você está usando o aplicativo instalado.");
      }
    }

    refresh();
    window.addEventListener("caderno-install", refresh);
    return () => window.removeEventListener("caderno-install", refresh);
  }, []);

  const promptInstall = useCallback(async () => {
    const event = capturedInstallOffer;
    if (!event) return;
    capturedInstallOffer = undefined;
    setReady(false);
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "accepted") {
        setStatus("Instalação solicitada.");
      }
    } catch {
      setStatus("Abra o menu do navegador para instalar.");
    }
  }, []);

  const viewState = useMemo<InstallViewModelState>(
    () => ({ ready, status }),
    [ready, status],
  );

  const actions = useMemo<InstallViewModelActions>(
    () => ({ promptInstall }),
    [promptInstall],
  );

  return [viewState, actions];
}
