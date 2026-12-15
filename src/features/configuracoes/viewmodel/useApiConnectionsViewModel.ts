"use client";

import { useCallback, useMemo, useState } from "react";
import { settingsUseCases as defaultSettingsUseCases } from "@/features/configuracoes/di/container";
import type {
  AiConnectionAction,
  PrivateAiConfigPatch,
  PublicAiConfig,
} from "@/features/configuracoes/model/SettingsTypes";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";

function extractOrigin(address: string): string {
  try {
    return new URL(address).origin;
  } catch {
    return "";
  }
}

export interface ApiConnectionsViewModelState {
  action: AiConnectionAction | undefined;
  url: string;
  imageModel: string;
  secret: string;
  visible: boolean;
  changingOrigin: boolean;
}

export interface ApiConnectionsViewModelActions {
  openAction: (nextAction: AiConnectionAction) => void;
  closeModal: () => void;
  changeUrl: (value: string) => void;
  setImageModel: (value: string) => void;
  setSecret: (value: string) => void;
  toggleSecretVisibility: () => void;
  submit: () => Promise<boolean>;
}

/**
 * ViewModel do modal e cartão de conexão da API de IA.
 */
export function useApiConnectionsViewModel(
  config: PublicAiConfig,
  busy: boolean,
  clear: () => void,
  save: (patch: PrivateAiConfigPatch, message: string) => Promise<boolean>,
  useCases: ISettingsUseCases = defaultSettingsUseCases,
): [ApiConnectionsViewModelState, ApiConnectionsViewModelActions] {
  const [action, setAction] = useState<AiConnectionAction | undefined>(undefined);
  const [url, setUrl] = useState("");
  const [imageModel, setImageModel] = useState("");
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);

  const changingOrigin = extractOrigin(config.apiBaseUrl) !== extractOrigin(url);

  const changeUrl = useCallback(
    (value: string) => {
      const parsed = useCases.parseEndpointInput(url, value);
      if (parsed.extractedToken) {
        setSecret(parsed.extractedToken);
        setVisible(false);
        setUrl(parsed.url);
        return;
      }
      if (parsed.originChanged) {
        setSecret("");
        setVisible(false);
      }
      setUrl(parsed.url);
    },
    [url, useCases],
  );

  const openAction = useCallback(
    (nextAction: AiConnectionAction) => {
      clear();
      setUrl(config.apiBaseUrl || "");
      setImageModel(config.imageModel || "");
      setSecret("");
      setVisible(false);
      setAction(nextAction);
    },
    [clear, config.apiBaseUrl, config.imageModel],
  );

  const closeModal = useCallback(() => {
    setSecret("");
    setVisible(false);
    setUrl("");
    setImageModel("");
    setAction(undefined);
  }, []);

  const toggleSecretVisibility = useCallback(() => {
    setVisible((prev) => !prev);
  }, []);

  const submit = useCallback(async (): Promise<boolean> => {
    if (busy || !action) return false;
    const { patch, successMessage } = useCases.buildAiConnectionPatch(action, {
      apiBaseUrl: url,
      apiKey: secret,
      imageModel,
    });
    const ok = await save(patch, successMessage);
    if (ok) {
      closeModal();
    }
    return ok;
  }, [action, busy, closeModal, imageModel, save, secret, url, useCases]);

  const viewState = useMemo<ApiConnectionsViewModelState>(
    () => ({
      action,
      url,
      imageModel,
      secret,
      visible,
      changingOrigin,
    }),
    [action, changingOrigin, imageModel, secret, url, visible],
  );

  const actions = useMemo<ApiConnectionsViewModelActions>(
    () => ({
      openAction,
      closeModal,
      changeUrl,
      setImageModel,
      setSecret,
      toggleSecretVisibility,
      submit,
    }),
    [
      changeUrl,
      closeModal,
      openAction,
      submit,
      toggleSecretVisibility,
    ],
  );

  return [viewState, actions];
}
