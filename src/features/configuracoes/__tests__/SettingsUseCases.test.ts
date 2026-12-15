import {
  AuthError,
  ConflictError,
  DataSourceError,
  QuotaExceededError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type { IHttpClient } from "@/shared/infra/http/httpClient";
import { HttpSettingsDataSource } from "@/features/configuracoes/infra/HttpSettingsDataSource";
import { MemorySettingsDataSource } from "@/features/configuracoes/infra/MemorySettingsDataSource";
import { SettingsUseCases } from "@/features/configuracoes/usecase/SettingsUseCases";
import type { CustomAiModel } from "@/features/configuracoes/model/SettingsTypes";

describe("SettingsUseCases", () => {
  it("valida adição, duplicidade, limite de 12 modelos, seleção e remoção de modelos", async () => {
    const dataSource = new MemorySettingsDataSource({
      initialAiConfig: {
        apiBaseUrl: "http://localhost:11434/v1/chat/completions",
        hasApiKey: true,
        apiKeyPreview: "••••9999",
        models: [{ id: "m-1", label: "Llama 3.1", modelId: "llama3.1" }],
      },
    });
    const useCases = new SettingsUseCases(dataSource);

    await expect(
      useCases.addAiModel([], "  ", "llama3.1"),
    ).rejects.toThrow(ValidationError);

    await expect(
      useCases.addAiModel(
        [{ id: "m-1", label: "Llama 3.1", modelId: "llama3.1" }],
        "Outro",
        "llama3.1",
      ),
    ).rejects.toThrow(ConflictError);

    const added = await useCases.addAiModel(
      [{ id: "m-1", label: "Llama 3.1", modelId: "llama3.1" }],
      "Qwen 2.5",
      "qwen2.5",
    );
    expect(added.kind).toBe("saved");
    if (added.kind === "saved") {
      expect(added.config.models).toHaveLength(2);
    }

    const fullList: CustomAiModel[] = Array.from({ length: 12 }, (_, i) => ({
      id: `id-${i}`,
      label: `Modelo ${i}`,
      modelId: `provider/model-${i}`,
    }));
    const fullOutcome = await useCases.addAiModel(
      fullList,
      "Novo",
      "provider/new-model",
    );
    expect(fullOutcome.kind).toBe("list_full");
    if (fullOutcome.kind === "list_full") {
      expect(fullOutcome.candidate.modelId).toBe("provider/new-model");
    }

    await expect(useCases.saveSelectedModels([])).rejects.toThrow(
      ValidationError,
    );

    const removed = await useCases.removeAiModel(
      [{ id: "m-1", label: "Llama 3.1", modelId: "llama3.1" }],
      "m-1",
    );
    expect(removed.models).toHaveLength(0);
  });

  it("valida endpoint, extrai token vscode do OmniRoute e monta patches de conexão", async () => {
    const dataSource = new MemorySettingsDataSource();
    const useCases = new SettingsUseCases(dataSource);

    await expect(
      useCases.saveAiConfig({ apiBaseUrl: "endereco-invalido" }),
    ).rejects.toThrow(ValidationError);

    await expect(
      useCases.saveAiConfig({ apiBaseUrl: "ftp://exemplo.com/v1" }),
    ).rejects.toThrow(ValidationError);

    const parsedVscode = useCases.parseEndpointInput(
      "",
      "http://127.0.0.1:20128/api/v1/vscode/sk-omni-123/chat/completions",
    );
    expect(parsedVscode).toEqual({
      url: "http://127.0.0.1:20128/api/v1/chat/completions",
      extractedToken: "sk-omni-123",
      originChanged: false,
    });

    const parsedOriginChange = useCases.parseEndpointInput(
      "http://localhost:11434/v1",
      "http://127.0.0.1:20128/v1",
    );
    expect(parsedOriginChange.originChanged).toBe(true);

    expect(
      useCases.buildAiConnectionPatch("remove", {
        apiBaseUrl: "http://localhost:11434/v1",
        apiKey: "segredo",
        imageModel: "flux",
      }),
    ).toEqual({
      patch: { apiKey: "" },
      successMessage: "Chave da API removida do Caderno.",
    });

    expect(
      useCases.buildAiConnectionPatch("reset", {
        apiBaseUrl: "http://localhost:11434/v1",
        apiKey: "segredo",
        imageModel: "flux",
      }),
    ).toEqual({
      patch: { apiKey: "", apiBaseUrl: "", imageModel: "" },
      successMessage: "API de IA restaurada para o padrão.",
    });
  });

  it("gerencia emissão, revogação e descarte de propostas MCP", async () => {
    const dataSource = new MemorySettingsDataSource({
      validMcpPassword: "senha-correta",
      initialMcpStatus: {
        access: null,
        drafts: [
          {
            id: "draft-1",
            plan: [
              {
                type: "task",
                title: "Revisar PR",
                date: "2026-12-15",
                time: "10:00",
              },
            ],
          },
        ],
      },
    });
    const useCases = new SettingsUseCases(dataSource);

    await expect(
      useCases.issueMcpToken({ password: "", level: "full" }),
    ).rejects.toThrow(ValidationError);

    await expect(
      useCases.issueMcpToken({ password: "errada", level: "full" }),
    ).rejects.toThrow(AuthError);

    const issued = await useCases.issueMcpToken({
      password: "senha-correta",
      level: "read",
    });
    expect(issued.token).toMatch(/^cad_memory_/);
    expect(issued.status.access?.can_read).toBe(1);

    const afterDiscard = await useCases.discardMcpDraft("draft-1");
    expect(afterDiscard.drafts).toHaveLength(0);

    const afterRevoke = await useCases.revokeMcpAccess();
    expect(afterRevoke.access).toBeNull();
  });

  it("valida sessão no histórico, restaura revisões/lixeira e gera rascunho offline", async () => {
    const dataSource = new MemorySettingsDataSource({
      initialHistory: {
        email: "micael@caderno.app",
        trash: [
          { kind: "tasks", item: "t-1", saved: 1700000000000, title: "Tarefa antiga" },
        ],
        versions: [{ revision: 3, saved: 1700000001000 }],
      },
      revisionsData: {
        3: { tasks: [], habits: [], goals: [], ideas: [], library: [], focus: {}, journal: [], conversations: [], spaces: [] },
      },
      trashData: {
        "tasks:t-1": { id: "t-1", title: "Tarefa antiga" },
      },
    });
    const useCases = new SettingsUseCases(dataSource);

    await expect(
      useCases.loadHistoryOverview("outro@caderno.app"),
    ).rejects.toThrow(AuthError);

    const overview = await useCases.loadHistoryOverview("micael@caderno.app");
    expect(overview.versions).toHaveLength(1);

    await expect(
      useCases.restoreRevision(-1, "micael@caderno.app"),
    ).rejects.toThrow(ValidationError);

    const restored = await useCases.restoreTrashItem(
      "tasks",
      "t-1",
      "micael@caderno.app",
    );
    expect(restored.data.id).toBe("t-1");

    const afterDelete = await useCases.deleteTrashItem(
      overview.trash[0],
      "micael@caderno.app",
    );
    expect(afterDelete.trash).toHaveLength(0);

    expect(() => useCases.buildIdeaFromOfflineNote("   ")).toThrow(
      ValidationError,
    );
    expect(
      useCases.buildIdeaFromOfflineNote("Primeira linha da ideia\nMais detalhes"),
    ).toEqual({
      title: "Primeira linha da ideia",
      content: "Primeira linha da ideia\nMais detalhes",
      pinned: false,
      draft: false,
      category: "personal",
    });
  });

  it("traduz erros técnicos no HttpSettingsDataSource para DomainError", async () => {
    const mockHttp: IHttpClient = {
      request: jest.fn().mockRejectedValue(new Error("boom")),
      get: jest.fn().mockRejectedValue(
        new DataSourceError("Sem conexão com o servidor.", "NETWORK_ERROR"),
      ),
      post: jest.fn().mockRejectedValue(
        new QuotaExceededError("Limite atingido", "HTTP_QUOTA_EXCEEDED", 429),
      ),
      put: jest.fn().mockRejectedValue(
        new DataSourceError("Sem conexão com o servidor.", "NETWORK_ERROR"),
      ),
      patch: jest.fn(),
      delete: jest.fn(),
    };

    const httpDs = new HttpSettingsDataSource(mockHttp);

    await expect(
      httpDs.saveAiConfig({ apiBaseUrl: "" }),
    ).rejects.toThrow("Erro de conexão ao salvar configuração de IA.");

    await expect(
      httpDs.issueMcpToken({ password: "123", level: "full" }),
    ).rejects.toThrow("Aguarde antes de tentar novamente.");

    await expect(httpDs.getPushStatus()).rejects.toThrow("Conexão indisponível.");

    await expect(
      httpDs.deleteHistoryTrashItem({
        kind: "tasks",
        item: "1",
        saved: 1,
        title: "X",
        email: "a@b.com",
      }),
    ).rejects.toThrow(
      "Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.",
    );
  });
});
