"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { settingsUseCases as defaultSettingsUseCases } from "@/features/configuracoes/di/container";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";

export interface PushViewModelState {
  active: boolean;
  status: string;
  busy: boolean;
}

export interface PushViewModelActions {
  toggle: () => Promise<void>;
}

/**
 * ViewModel de assinatura de notificações Web Push.
 */
export function usePushViewModel(
  useCases: ISettingsUseCases = defaultSettingsUseCases,
): [PushViewModelState, PushViewModelActions] {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "PushManager" in window) {
      let cancelled = false;
      useCases
        .loadPushStatus()
        .then((data) => {
          if (!cancelled) {
            setActive(Boolean(data.enabled));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setStatus("Conexão indisponível.");
          }
        });
      return () => {
        cancelled = true;
      };
    }
  }, [useCases]);

  const toggle = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)
    ) {
      setStatus("Este navegador não oferece notificações em segundo plano.");
      return;
    }

    setBusy(true);
    try {
      if (!active && (await Notification.requestPermission()) !== "granted") {
        throw new Error("Permissão negada.");
      }

      const registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration?.active) {
        throw new Error("Service Worker inativo.");
      }

      const manager = registration.pushManager;
      let subscription = await manager.getSubscription();

      if (active) {
        await useCases.disablePush();
        await subscription?.unsubscribe();
        setActive(false);
        setStatus("Envios desativados.");
      } else {
        if (!subscription) {
          const publicKey = await useCases.getPushPublicKey();
          subscription = await manager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey,
          });
        }
        const serialized =
          typeof subscription.toJSON === "function"
            ? (subscription.toJSON() as Record<string, unknown>)
            : (subscription as unknown as Record<string, unknown>);
        await useCases.enablePush(serialized);
        setActive(true);
        setStatus("Lembretes ativados enquanto a sessão estiver válida.");
      }
    } catch {
      setStatus(
        "Confira a permissão de notificações e se o aplicativo está instalado e conectado.",
      );
    } finally {
      setBusy(false);
    }
  }, [active, useCases]);

  const viewState = useMemo<PushViewModelState>(
    () => ({ active, status, busy }),
    [active, busy, status],
  );

  const actions = useMemo<PushViewModelActions>(
    () => ({ toggle }),
    [toggle],
  );

  return [viewState, actions];
}
