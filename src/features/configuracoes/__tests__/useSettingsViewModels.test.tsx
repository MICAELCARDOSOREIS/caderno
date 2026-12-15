import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { MemorySettingsDataSource } from "@/features/configuracoes/infra/MemorySettingsDataSource";
import { SettingsUseCases } from "@/features/configuracoes/usecase/SettingsUseCases";
import { useConfiguracoesViewModel } from "@/features/configuracoes/viewmodel/useConfiguracoesViewModel";
import { useApiConnectionsViewModel } from "@/features/configuracoes/viewmodel/useApiConnectionsViewModel";
import { useHistoryViewModel } from "@/features/configuracoes/viewmodel/useHistoryViewModel";
import { useMcpAccessViewModel } from "@/features/configuracoes/viewmodel/useMcpAccessViewModel";
import { usePushViewModel } from "@/features/configuracoes/viewmodel/usePushViewModel";
import { useOfflineViewModel } from "@/features/configuracoes/viewmodel/useOfflineViewModel";
import {
  OFFLINE_NOTE_STORAGE_KEY,
  REMINDERS_STORAGE_KEY,
} from "@/features/configuracoes/model/SettingsTypes";

function createWrapper(initialState = INITIAL_CADERNO_STATE) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <CadernoProvider initialState={initialState}>{children}</CadernoProvider>
    );
  };
}

describe("Configurações ViewModels", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/configuracoes");
  });

  describe("useConfiguracoesViewModel", () => {
    it("carrega config de IA, adiciona/descobre/testa modelos e alterna lembretes", async () => {
      const ds = new MemorySettingsDataSource({
        initialAiConfig: {
          apiBaseUrl: "http://localhost:11434/v1/chat/completions",
          hasApiKey: true,
          apiKeyPreview: "••••9999",
          models: [{ id: "m-1", label: "Llama local", modelId: "llama3.1" }],
        },
        discoveredModels: [
          { id: "auto-1", label: "gemma3", modelId: "google/gemma-3-27b" },
        ],
      });
      const useCases = new SettingsUseCases(ds);

      const { result } = renderHook(() => useConfiguracoesViewModel(useCases), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current[0].config).toBeDefined();
      });

      expect(result.current[0].models).toHaveLength(1);
      expect(result.current[0].preferred).toBe("custom:m-1");

      act(() => {
        result.current[1].setNewLabel("Qwen");
        result.current[1].setNewModelId("qwen2.5");
      });

      await act(async () => {
        const added = await result.current[1].handleAddModel();
        expect(added).toBe(true);
      });
      expect(result.current[0].models).toHaveLength(2);
      expect(result.current[0].aiStatus).toBe("Modelo adicionado.");

      await act(async () => {
        await result.current[1].handleTestModel("m-1");
      });
      expect(result.current[0].aiStatus).toBe("O modelo respondeu com texto.");

      await act(async () => {
        await result.current[1].handleDiscoverModels();
      });
      expect(result.current[0].available).toHaveLength(1);

      act(() => {
        result.current[1].toggleModelChoice(result.current[0].available[0]);
      });
      expect(result.current[0].chosen).toHaveLength(3);

      await act(async () => {
        await result.current[1].saveChosenModels();
      });
      expect(result.current[0].models).toHaveLength(3);
      expect(result.current[0].available).toHaveLength(0);

      await act(async () => {
        await result.current[1].toggleReminders();
      });
      expect(result.current[0].remindersOn).toBe(true);
      expect(window.localStorage.getItem(REMINDERS_STORAGE_KEY)).toBe("on");
    });
  });

  describe("useApiConnectionsViewModel", () => {
    it("abre modal de edição, extrai token vscode e envia patch salvo", async () => {
      const useCases = new SettingsUseCases(new MemorySettingsDataSource());
      const clear = jest.fn();
      const save = jest.fn().mockResolvedValue(true);

      const { result } = renderHook(() =>
        useApiConnectionsViewModel(
          {
            apiBaseUrl: "http://localhost:11434/v1",
            encryptedStorage: true,
            hasApiKey: true,
            apiKeyPreview: "••••1234",
            models: [],
            imageModel: "",
          },
          false,
          clear,
          save,
          useCases,
        ),
      );

      act(() => {
        result.current[1].openAction("edit");
      });
      expect(clear).toHaveBeenCalledTimes(1);
      expect(result.current[0].action).toBe("edit");

      act(() => {
        result.current[1].changeUrl(
          "http://127.0.0.1:20128/api/v1/vscode/tok-999/chat/completions",
        );
      });
      expect(result.current[0].url).toBe(
        "http://127.0.0.1:20128/api/v1/chat/completions",
      );
      expect(result.current[0].secret).toBe("tok-999");

      await act(async () => {
        const ok = await result.current[1].submit();
        expect(ok).toBe(true);
      });
      expect(save).toHaveBeenCalledWith(
        {
          apiBaseUrl: "http://127.0.0.1:20128/api/v1/chat/completions",
          apiKey: "tok-999",
          imageModel: "",
        },
        "API de IA salva.",
      );
      expect(result.current[0].action).toBeUndefined();
    });
  });

  describe("useMcpAccessViewModel", () => {
    it("carrega status, emite token, envia proposta para chat e revoga acesso", async () => {
      const ds = new MemorySettingsDataSource({
        validMcpPassword: "123456",
        initialMcpStatus: {
          access: null,
          drafts: [
            {
              id: "d-1",
              plan: [
                {
                  type: "task",
                  title: "Revisar docs",
                  date: "2026-12-15",
                  time: "14:00",
                },
              ],
            },
          ],
        },
      });
      const useCases = new SettingsUseCases(ds);

      const { result } = renderHook(() => useMcpAccessViewModel(useCases), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        expect(await result.current[1].loadStatus()).toBe(true);
      });
      expect(result.current[0].status?.drafts).toHaveLength(1);

      await act(async () => {
        expect(await result.current[1].issueToken("123456")).toBe(true);
      });
      expect(result.current[0].token).toMatch(/^cad_memory_/);
      expect(result.current[0].status?.access).not.toBeNull();

      await act(async () => {
        await result.current[1].sendDraftToChat(
          result.current[0].status!.drafts[0],
        );
      });
      expect(result.current[0].status?.drafts).toHaveLength(0);

      await act(async () => {
        await result.current[1].revokeAccess();
      });
      expect(result.current[0].token).toBe("");
      expect(result.current[0].status?.access).toBeNull();
    });
  });

  describe("useHistoryViewModel", () => {
    it("carrega histórico, restaura item da lixeira e exclui item", async () => {
      const initial = structuredClone(INITIAL_CADERNO_STATE);
      const ds = new MemorySettingsDataSource({
        initialHistory: {
          email: initial.user.email,
          trash: [
            {
              kind: "tasks",
              item: "old-task",
              saved: 1700000000000,
              title: "Tarefa excluída",
            },
          ],
          versions: [{ revision: 2, saved: 1700000005000 }],
        },
        trashData: {
          "tasks:old-task": {
            id: "old-task",
            title: "Tarefa excluída",
            time: "09:00",
            date: "2026-12-15",
            category: "work",
            done: false,
            pinned: false,
          },
        },
      });
      const useCases = new SettingsUseCases(ds);

      const { result } = renderHook(() => useHistoryViewModel(useCases), {
        wrapper: createWrapper(initial),
      });

      await act(async () => {
        expect(await result.current[1].loadHistory()).toBe(true);
      });
      expect(result.current[0].history?.trash).toHaveLength(1);

      await act(async () => {
        expect(
          await result.current[1].deleteTrashEntry(
            result.current[0].history!.trash[0],
          ),
        ).toBe(true);
      });
      expect(result.current[0].history?.trash).toHaveLength(0);
    });
  });

  describe("usePushViewModel", () => {
    it("informa quando navegador não suporta notificações em segundo plano", async () => {
      const useCases = new SettingsUseCases(new MemorySettingsDataSource());
      const { result } = renderHook(() => usePushViewModel(useCases));

      await act(async () => {
        await result.current[1].toggle();
      });
      expect(result.current[0].status).toBe(
        "Este navegador não oferece notificações em segundo plano.",
      );
    });
  });

  describe("useOfflineViewModel", () => {
    it("lê rascunho offline, importa como ideia e apaga cópia local", () => {
      window.localStorage.setItem(
        OFFLINE_NOTE_STORAGE_KEY,
        "Ideia anotada offline\nDetalhes",
      );
      const useCases = new SettingsUseCases(new MemorySettingsDataSource());

      const { result } = renderHook(() => useOfflineViewModel(useCases), {
        wrapper: createWrapper(),
      });

      expect(result.current[0].note).toBe("Ideia anotada offline\nDetalhes");
      expect(result.current[0].imported).toBe(false);

      act(() => {
        expect(result.current[1].importNoteAsIdea()).toBe(true);
      });
      expect(result.current[0].imported).toBe(true);

      act(() => {
        result.current[1].clearLocalNote();
      });
      expect(result.current[0].note).toBe("");
      expect(window.localStorage.getItem(OFFLINE_NOTE_STORAGE_KEY)).toBeNull();
    });
  });
});
