import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryRecoveryDataSource } from "@/features/shell/infra/MemoryRecoveryDataSource";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";
import { ShellUseCases } from "@/features/shell/usecase/ShellUseCases";
import { useBackupViewModel } from "@/features/shell/viewmodel/useBackupViewModel";
import { useCreateSpaceViewModel } from "@/features/shell/viewmodel/useCreateSpaceViewModel";
import {
  resetCapturedInstallOfferForTests,
  useInstallPromptListener,
  useInstallViewModel,
} from "@/features/shell/viewmodel/useInstallViewModel";
import { usePreferencesViewModel } from "@/features/shell/viewmodel/usePreferencesViewModel";
import { useQuickSearchViewModel } from "@/features/shell/viewmodel/useQuickSearchViewModel";
import { useRecoveryViewModel } from "@/features/shell/viewmodel/useRecoveryViewModel";
import { useShellViewModel } from "@/features/shell/viewmodel/useShellViewModel";

function createWrapper(initialState = INITIAL_CADERNO_STATE) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <CadernoProvider initialState={initialState}>{children}</CadernoProvider>
    );
  };
}

describe("Shell ViewModels", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    resetCapturedInstallOfferForTests();
  });

  describe("useRecoveryViewModel", () => {
    it("gera código de recuperação com MemoryRecoveryDataSource", async () => {
      const useCases = new ShellUseCases(
        new MemoryRecoveryDataSource({
          validPassword: "password123",
          fixedCode: "b".repeat(40),
        }),
      );

      const { result } = renderHook(() => useRecoveryViewModel(useCases));

      let ok = false;
      await act(async () => {
        ok = await result.current[1].issueCode("password123");
      });

      expect(ok).toBe(true);
      expect(result.current[0].code).toBe("b".repeat(40));
      expect(result.current[0].error).toBe("");
      expect(result.current[0].busy).toBe(false);
    });

    it("captura DomainError e fallback de erro inesperado", async () => {
      const base = new ShellUseCases(
        new MemoryRecoveryDataSource({ validPassword: "password123" }),
      );
      const { result } = renderHook(() => useRecoveryViewModel(base));

      let ok = true;
      await act(async () => {
        ok = await result.current[1].issueCode("errada123");
      });

      expect(ok).toBe(false);
      expect(result.current[0].error).toBe(
        "Confira sua senha e a conexão e tente novamente.",
      );

      act(() => {
        result.current[1].clearError();
      });
      expect(result.current[0].error).toBe("");

      const fakeUseCases: IShellUseCases = {
        ...base,
        buildBackupExportJson: base.buildBackupExportJson.bind(base),
        buildMarkdownSummary: base.buildMarkdownSummary.bind(base),
        parseAndValidateBackup: base.parseAndValidateBackup.bind(base),
        buildSearchItems: base.buildSearchItems.bind(base),
        filterSearchResults: base.filterSearchResults.bind(base),
        resolveSearchSelection: base.resolveSearchSelection.bind(base),
        validateCreateSpace: base.validateCreateSpace.bind(base),
        validateRecoveryPassword: base.validateRecoveryPassword.bind(base),
        sortNavItemsByFirst: base.sortNavItemsByFirst.bind(base),
        formatShortcutLabel: base.formatShortcutLabel.bind(base),
        findDueTaskNotifications: base.findDueTaskNotifications.bind(base),
        shouldRecordCompletedFocusSession:
          base.shouldRecordCompletedFocusSession.bind(base),
        normalizePreferences: base.normalizePreferences.bind(base),
        getPreferencesStorageKey: base.getPreferencesStorageKey.bind(base),
        issueRecoveryCode: jest
          .fn()
          .mockRejectedValue(new ValidationError("Senha inválida simulada.")),
      };

      const { result: fakeResult } = renderHook(() =>
        useRecoveryViewModel(fakeUseCases),
      );
      await act(async () => {
        await fakeResult.current[1].issueCode("qualquer-8");
      });
      expect(fakeResult.current[0].error).toBe("Senha inválida simulada.");
    });
  });

  describe("useBackupViewModel", () => {
    it("exporta JSON/Markdown, valida arquivo e confirma restauração", async () => {
      const useCases = new ShellUseCases(new MemoryRecoveryDataSource());
      const { result } = renderHook(() => useBackupViewModel(useCases), {
        wrapper: createWrapper(),
      });

      let jsonExport: ReturnType<
        ReturnType<typeof useBackupViewModel>[1]["createJsonExport"]
      >;
      act(() => {
        jsonExport = result.current[1].createJsonExport();
      });
      expect(jsonExport!.filename).toMatch(/^caderno-backup-.*\.json$/);
      expect(result.current[0].status).toBe("Backup exportado com sucesso.");

      let mdExport: ReturnType<
        ReturnType<typeof useBackupViewModel>[1]["createMarkdownExport"]
      >;
      act(() => {
        mdExport = result.current[1].createMarkdownExport();
      });
      expect(mdExport!.filename).toMatch(/^caderno-resumo-.*\.md$/);
      expect(result.current[0].status).toBe(
        "Resumo em Markdown exportado com sucesso.",
      );

      const validFile = {
        size: jsonExport!.content.length,
        text: async () => jsonExport!.content,
      } as unknown as File;

      let valid = false;
      await act(async () => {
        valid = await result.current[1].inspectBackupFile(validFile);
      });
      expect(valid).toBe(true);
      expect(result.current[0].pending).not.toBeNull();
      expect(result.current[0].pendingSummary?.tasksCount).toBe(
        INITIAL_CADERNO_STATE.tasks.length,
      );

      act(() => {
        expect(result.current[1].confirmRestore()).toBe(true);
      });
      expect(result.current[0].pending).toBeNull();
      expect(result.current[0].status).toBe(
        "Dados importados. Confira a sincronização da conta.",
      );

      const invalidFile = {
        size: 10,
        text: async () => JSON.stringify({ version: 2 }),
      } as unknown as File;
      await act(async () => {
        await result.current[1].inspectBackupFile(invalidFile);
      });
      expect(result.current[0].error).toBe(
        "Arquivo inválido. Selecione um backup JSON gerado pelo Caderno.",
      );
    });
  });

  describe("useQuickSearchViewModel", () => {
    it("filtra resultados, navega por índice e grava destaque em sessionStorage", () => {
      const useCases = new ShellUseCases(new MemoryRecoveryDataSource());
      const { result } = renderHook(
        ({ open }) => useQuickSearchViewModel(open, useCases),
        {
          initialProps: { open: true },
          wrapper: createWrapper(),
        },
      );

      expect(result.current[0].results).toHaveLength(10);

      act(() => {
        result.current[1].setQuery("Reunião de produto");
      });
      expect(result.current[0].results.length).toBeGreaterThan(0);
      expect(result.current[0].results[0].href).toBe("/agenda");

      act(() => {
        result.current[1].moveNext();
        result.current[1].movePrevious();
      });

      let targetHref: string | null = null;
      act(() => {
        targetHref = result.current[1].selectActiveItem();
      });
      expect(targetHref).toBe("/agenda");
      expect(window.sessionStorage.getItem("caderno-find-task")).toBeTruthy();
    });
  });

  describe("useCreateSpaceViewModel", () => {
    it("valida erro de nome vazio e cria novo espaço retornando rota", () => {
      const useCases = new ShellUseCases(new MemoryRecoveryDataSource());
      const { result } = renderHook(() => useCreateSpaceViewModel(useCases), {
        wrapper: createWrapper(),
      });

      let route: string | null = null;
      act(() => {
        route = result.current[1].submit();
      });
      expect(route).toBeNull();
      expect(result.current[0].error).toBe("Informe um nome para o espaço.");

      act(() => {
        result.current[1].setName("Leitura Técnica");
        result.current[1].setIcon("leitura");
      });

      act(() => {
        route = result.current[1].submit();
      });
      expect(route).toMatch(/^\/espacos\/leitura-tecnica/);
      expect(result.current[0].name).toBe("");
      expect(result.current[0].error).toBeNull();
    });
  });

  describe("usePreferencesViewModel e useShellViewModel", () => {
    it("salva preferências no localStorage e reflete no useShellViewModel", () => {
      const useCases = new ShellUseCases(new MemoryRecoveryDataSource());
      const wrapper = createWrapper();

      const { result: prefsResult } = renderHook(
        () => usePreferencesViewModel(useCases),
        { wrapper },
      );
      const { result: shellResult } = renderHook(
        () => useShellViewModel(useCases),
        { wrapper },
      );

      act(() => {
        prefsResult.current[1].savePreferences({
          theme: "claro",
          shortcut: "j",
          first: "/metas",
        });
      });

      expect(shellResult.current[0].theme).toBe("claro");
      expect(shellResult.current[0].shortcutLabel).toBe("Ctrl+J");
      expect(shellResult.current[0].firstModule).toBe("/metas");

      act(() => {
        shellResult.current[1].toggleCollapsed();
      });
      expect(shellResult.current[0].collapsed).toBe(true);
      expect(window.sessionStorage.getItem("compact-menu")).toBe("true");
    });
  });

  describe("useInstallViewModel", () => {
    it("captura beforeinstallprompt e executa prompt de instalação", async () => {
      renderHook(() => useInstallPromptListener());
      const { result } = renderHook(() => useInstallViewModel());

      expect(result.current[0].ready).toBe(false);

      const promptMock = jest.fn().mockResolvedValue(undefined);
      const installEvent = new Event("beforeinstallprompt") as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: string }>;
      };
      installEvent.prompt = promptMock;
      installEvent.userChoice = Promise.resolve({ outcome: "accepted" });

      act(() => {
        window.dispatchEvent(installEvent);
      });
      expect(result.current[0].ready).toBe(true);

      await act(async () => {
        await result.current[1].promptInstall();
      });
      expect(promptMock).toHaveBeenCalledTimes(1);
      expect(result.current[0].ready).toBe(false);
      expect(result.current[0].status).toBe("Instalação solicitada.");
    });
  });
});
