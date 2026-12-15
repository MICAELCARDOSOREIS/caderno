"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import {
  effectiveModel,
  getSavedChatModel,
  saveChatModel,
} from "@/shared/lib/chat-models";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { settingsUseCases as defaultSettingsUseCases } from "@/features/configuracoes/di/container";
import {
  CONFIG_SECTION_IDS,
  MAX_AI_MODELS,
  REMINDERS_STORAGE_KEY,
  type ConfigSectionId,
  type CustomAiModel,
  type PrivateAiConfigPatch,
  type PublicAiConfig,
} from "@/features/configuracoes/model/SettingsTypes";
import type { ISettingsUseCases } from "@/features/configuracoes/usecase/ISettingsUseCases";

export interface AccountStat {
  label: string;
  value: number;
}

export interface ConfiguracoesViewModelState {
  activeSection: ConfigSectionId;
  remindersOn: boolean;
  backupOpen: boolean;
  recoveryOpen: boolean;
  config: PublicAiConfig | undefined;
  models: CustomAiModel[];
  available: CustomAiModel[];
  chosen: CustomAiModel[];
  filter: string;
  preferred: string;
  newLabel: string;
  newModelId: string;
  failed: boolean;
  savedEndpoint: string;
  hasProvider: boolean;
  aiStatus: string;
  aiError: string;
  aiBusy: boolean;
  userName: string;
  userEmail: string;
  userInitial: string;
  accountStats: AccountStat[];
  syncStatus: "idle" | "saving" | "saved" | "error";
  syncLabel: string;
}

export interface ConfiguracoesViewModelActions {
  clearFeedback: () => void;
  retryLoad: () => void;
  persistAiConfig: (
    patch: PrivateAiConfigPatch,
    successText: string,
  ) => Promise<boolean>;
  handleAddModel: () => Promise<boolean>;
  handleDeleteModel: (id: string) => Promise<boolean>;
  handleDiscoverModels: () => Promise<boolean>;
  handleTestModel: (id: string) => Promise<boolean>;
  toggleModelChoice: (model: CustomAiModel) => void;
  clearChosenModels: () => void;
  saveChosenModels: () => Promise<boolean>;
  cancelDiscovery: () => void;
  selectPreferredModel: (key: string) => void;
  setFilter: (value: string) => void;
  setNewLabel: (value: string) => void;
  setNewModelId: (value: string) => void;
  toggleReminders: () => Promise<void>;
  setBackupOpen: (open: boolean) => void;
  setRecoveryOpen: (open: boolean) => void;
  logout: () => void;
}

function resolveSectionFromHash(hash: string): ConfigSectionId {
  const matched = CONFIG_SECTION_IDS.find(
    (id) => hash === `#config-${id}-heading`,
  );
  return matched ?? "conta";
}

/**
 * ViewModel principal da tela de Configurações.
 */
export function useConfiguracoesViewModel(
  useCases: ISettingsUseCases = defaultSettingsUseCases,
): [ConfiguracoesViewModelState, ConfiguracoesViewModelActions] {
  const { state, syncStatus, logout } = useCaderno();

  const [activeSection, setActiveSection] = useState<ConfigSectionId>("conta");
  const [remindersOn, setRemindersOn] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const [models, setModels] = useState<CustomAiModel[]>([]);
  const [available, setAvailable] = useState<CustomAiModel[]>([]);
  const [chosen, setChosen] = useState<CustomAiModel[]>([]);
  const [filter, setFilter] = useState("");
  const [preferred, setPreferred] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newModelId, setNewModelId] = useState("");
  const [config, setConfig] = useState<PublicAiConfig | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const clearFeedback = useCallback(() => {
    setAiError("");
    setAiStatus("");
  }, []);

  useEffect(() => {
    const sync = () => {
      setActiveSection(resolveSectionFromHash(window.location.hash));
      clearFeedback();
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [clearFeedback]);

  useEffect(() => {
    const controller = new AbortController();
    useCases
      .loadAiConfig(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setModels(data.models);
        setPreferred(effectiveModel(getSavedChatModel(state.user.email), data));
        setConfig(data);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      });

    return () => controller.abort();
  }, [attempt, state.user.email, useCases]);

  useEffect(() => {
    try {
      setRemindersOn(window.localStorage.getItem(REMINDERS_STORAGE_KEY) === "on");
    } catch {
      /* Preferência opcional */
    }
  }, []);

  const syncPreferredWithConfig = useCallback(
    (data: PublicAiConfig) => {
      const saved = getSavedChatModel(state.user.email);
      const key = effectiveModel(saved, data);
      if (saved.startsWith("custom:") && key !== saved) {
        saveChatModel(state.user.email, key);
      }
      setPreferred(key);
    },
    [state.user.email],
  );

  const applySavedConfig = useCallback(
    (data: PublicAiConfig, successText: string) => {
      const nextModels = Array.isArray(data.models) ? data.models : [];
      setModels(nextModels);
      setConfig(data);
      setAvailable([]);
      if (Array.isArray(data.models)) {
        syncPreferredWithConfig(data);
      }
      setAiStatus(successText);
    },
    [syncPreferredWithConfig],
  );

  const retryLoad = useCallback(() => {
    setFailed(false);
    setAttempt((prev) => prev + 1);
  }, []);

  const persistAiConfig = useCallback(
    async (
      patch: PrivateAiConfigPatch,
      successText: string,
    ): Promise<boolean> => {
      setAiBusy(true);
      setAiError("");
      setAiStatus("");
      try {
        const data = await useCases.saveAiConfig(patch);
        applySavedConfig(data, successText);
        return true;
      } catch (err) {
        setAiError(
          err instanceof DomainError
            ? err.message
            : "Erro de conexão ao salvar configuração de IA.",
        );
        return false;
      } finally {
        setAiBusy(false);
      }
    },
    [applySavedConfig, useCases],
  );

  const handleAddModel = useCallback(async (): Promise<boolean> => {
    let prepared: ReturnType<ISettingsUseCases["prepareAddAiModel"]>;
    try {
      prepared = useCases.prepareAddAiModel(models, newLabel, newModelId);
    } catch (err) {
      setAiStatus("");
      setAiError(
        err instanceof DomainError
          ? err.message
          : "Erro de conexão ao salvar configuração de IA.",
      );
      return false;
    }

    if (prepared.kind === "list_full") {
      setAvailable([prepared.candidate]);
      setChosen(models);
      setFilter("");
      setAiError("");
      setAiStatus(
        "A lista está cheia. Desmarque um modelo e marque o novo ID para substituir.",
      );
      return false;
    }

    setAiBusy(true);
    setAiError("");
    setAiStatus("");
    try {
      const data = await useCases.saveAiConfig({ models: prepared.nextModels });
      applySavedConfig(data, "Modelo adicionado.");
      setNewLabel("");
      setNewModelId("");
      return true;
    } catch (err) {
      setAiError(
        err instanceof DomainError
          ? err.message
          : "Erro de conexão ao salvar configuração de IA.",
      );
      return false;
    } finally {
      setAiBusy(false);
    }
  }, [applySavedConfig, models, newLabel, newModelId, useCases]);

  const handleDeleteModel = useCallback(
    async (id: string): Promise<boolean> => {
      setAiBusy(true);
      setAiError("");
      setAiStatus("");
      try {
        const data = await useCases.removeAiModel(models, id);
        applySavedConfig(data, "Modelo removido.");
        return true;
      } catch (err) {
        setAiError(
          err instanceof DomainError
            ? err.message
            : "Erro de conexão ao salvar configuração de IA.",
        );
        return false;
      } finally {
        setAiBusy(false);
      }
    },
    [applySavedConfig, models, useCases],
  );

  const handleDiscoverModels = useCallback(async (): Promise<boolean> => {
    setAiBusy(true);
    setAiError("");
    setAiStatus("");
    try {
      const discovered = await useCases.discoverAiModels();
      setAvailable(discovered);
      setChosen(models);
      setFilter("");
      setAiStatus(
        `${discovered.length} modelos encontrados. Escolha até ${MAX_AI_MODELS} e salve a seleção.`,
      );
      return true;
    } catch (err) {
      setAiError(
        err instanceof DomainError
          ? err.message
          : "Erro de conexão ao buscar modelos da API.",
      );
      return false;
    } finally {
      setAiBusy(false);
    }
  }, [models, useCases]);

  const handleTestModel = useCallback(
    async (id: string): Promise<boolean> => {
      setAiBusy(true);
      setAiError("");
      setAiStatus("Testando com a mensagem “Responda apenas OK.”");
      try {
        await useCases.testAiModel(id);
        setAiStatus("O modelo respondeu com texto.");
        return true;
      } catch (err) {
        setAiStatus("");
        setAiError(
          err instanceof DomainError
            ? err.message
            : "Não foi possível testar a conexão.",
        );
        return false;
      } finally {
        setAiBusy(false);
      }
    },
    [useCases],
  );

  const toggleModelChoice = useCallback((model: CustomAiModel) => {
    setChosen((prev) => {
      const checked = prev.some((entry) => entry.modelId === model.modelId);
      if (checked) {
        return prev.filter((entry) => entry.modelId !== model.modelId);
      }
      if (prev.length >= MAX_AI_MODELS) {
        return prev;
      }
      return [...prev, model];
    });
  }, []);

  const clearChosenModels = useCallback(() => {
    setChosen([]);
  }, []);

  const saveChosenModels = useCallback(async (): Promise<boolean> => {
    setAiBusy(true);
    setAiError("");
    setAiStatus("");
    try {
      const data = await useCases.saveSelectedModels(chosen);
      applySavedConfig(data, "Seleção salva.");
      setNewLabel("");
      setNewModelId("");
      const key = chosen.some((m) => "custom:" + m.id === preferred)
        ? preferred
        : "custom:" + chosen[0].id;
      setPreferred(key);
      saveChatModel(state.user.email, key);
      return true;
    } catch (err) {
      setAiError(
        err instanceof DomainError
          ? err.message
          : "Erro de conexão ao salvar configuração de IA.",
      );
      return false;
    } finally {
      setAiBusy(false);
    }
  }, [applySavedConfig, chosen, preferred, state.user.email, useCases]);

  const cancelDiscovery = useCallback(() => {
    setAvailable([]);
    setAiStatus("");
  }, []);

  const selectPreferredModel = useCallback(
    (key: string) => {
      setPreferred(key);
      saveChatModel(state.user.email, key);
    },
    [state.user.email],
  );

  const toggleReminders = useCallback(async () => {
    const next = !remindersOn;
    if (
      next &&
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      await Notification.requestPermission().catch(() => {});
    }
    setRemindersOn(next);
    try {
      window.localStorage.setItem(REMINDERS_STORAGE_KEY, next ? "on" : "off");
      window.dispatchEvent(new Event("caderno-reminders-changed"));
    } catch {
      /* Preferência opcional */
    }
  }, [remindersOn]);

  const savedEndpoint = config?.apiBaseUrl || "";
  const hasProvider = Boolean(savedEndpoint.trim() || config?.hasApiKey);
  const userName = state.user.name || "Usuário";
  const userEmail = state.user.email;
  const userInitial = (state.user.name || state.user.email || "U")
    .trim()
    .charAt(0)
    .toUpperCase();

  const accountStats = useMemo<AccountStat[]>(() => {
    const activeLibraryCount = state.library.filter(
      (item) => !item.trashed && !item.archived,
    ).length;
    return [
      { label: "Tarefas", value: state.tasks.length },
      { label: "Hábitos", value: state.habits.length },
      { label: "Metas", value: state.goals.length },
      { label: "Biblioteca", value: activeLibraryCount },
    ];
  }, [state.goals.length, state.habits.length, state.library, state.tasks.length]);

  const syncLabel =
    syncStatus === "saving"
      ? "Salvando alterações…"
      : syncStatus === "error"
        ? "Falha na sincronização"
        : "Conta sincronizada";

  const viewState = useMemo<ConfiguracoesViewModelState>(
    () => ({
      activeSection,
      remindersOn,
      backupOpen,
      recoveryOpen,
      config,
      models,
      available,
      chosen,
      filter,
      preferred,
      newLabel,
      newModelId,
      failed,
      savedEndpoint,
      hasProvider,
      aiStatus,
      aiError,
      aiBusy,
      userName,
      userEmail,
      userInitial,
      accountStats,
      syncStatus,
      syncLabel,
    }),
    [
      accountStats,
      activeSection,
      aiBusy,
      aiError,
      aiStatus,
      available,
      backupOpen,
      chosen,
      config,
      failed,
      filter,
      hasProvider,
      models,
      newLabel,
      newModelId,
      preferred,
      recoveryOpen,
      remindersOn,
      savedEndpoint,
      syncLabel,
      syncStatus,
      userEmail,
      userInitial,
      userName,
    ],
  );

  const actions = useMemo<ConfiguracoesViewModelActions>(
    () => ({
      clearFeedback,
      retryLoad,
      persistAiConfig,
      handleAddModel,
      handleDeleteModel,
      handleDiscoverModels,
      handleTestModel,
      toggleModelChoice,
      clearChosenModels,
      saveChosenModels,
      cancelDiscovery,
      selectPreferredModel,
      setFilter,
      setNewLabel,
      setNewModelId,
      toggleReminders,
      setBackupOpen,
      setRecoveryOpen,
      logout,
    }),
    [
      cancelDiscovery,
      clearChosenModels,
      clearFeedback,
      handleAddModel,
      handleDeleteModel,
      handleDiscoverModels,
      handleTestModel,
      logout,
      persistAiConfig,
      retryLoad,
      saveChosenModels,
      selectPreferredModel,
      toggleModelChoice,
      toggleReminders,
    ],
  );

  return [viewState, actions];
}
