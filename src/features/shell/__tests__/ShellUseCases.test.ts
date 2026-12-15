import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  AuthError,
  DataSourceError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import { HttpRecoveryDataSource } from "@/features/shell/infra/HttpRecoveryDataSource";
import { MemoryRecoveryDataSource } from "@/features/shell/infra/MemoryRecoveryDataSource";
import {
  MAX_BACKUP_FILE_BYTES,
  backupSchema,
} from "@/features/shell/model/backupSchema";
import { ShellUseCases } from "@/features/shell/usecase/ShellUseCases";

describe("ShellUseCases", () => {
  const makeUseCases = (options?: {
    validPassword?: string;
    fixedCode?: string;
  }) => new ShellUseCases(new MemoryRecoveryDataSource(options));

  describe("Backup e Exportação", () => {
    it("gera JSON de backup válido conforme backupSchema", () => {
      const useCases = makeUseCases();
      const exported = useCases.buildBackupExportJson(INITIAL_CADERNO_STATE, {
        todayISO: "2026-12-15",
        exportedAt: "2026-12-15T12:00:00.000Z",
      });

      expect(exported.filename).toBe("caderno-backup-2026-12-15.json");
      expect(exported.mimeType).toBe("application/json");
      const parsed = JSON.parse(exported.content);
      expect(parsed.exportedAt).toBe("2026-12-15T12:00:00.000Z");
      expect(backupSchema.safeParse(parsed).success).toBe(true);
    });

    it("gera resumo Markdown filtrando tarefas da data informada", () => {
      const useCases = makeUseCases();
      const state = structuredClone(INITIAL_CADERNO_STATE);
      state.tasks = [
        {
          id: "t-hoje",
          title: "Revisar arquitetura",
          subtitle: "MVVM",
          category: "work",
          date: "2026-12-15",
          time: "09:30",
          completed: true,
        },
        {
          id: "t-outro",
          title: "Não deve aparecer",
          subtitle: "",
          category: "personal",
          date: "2026-12-16",
          time: "10:00",
          completed: false,
        },
      ];

      const summary = useCases.buildMarkdownSummary(state, "2026-12-15");

      expect(summary.filename).toBe("caderno-resumo-2026-12-15.md");
      expect(summary.mimeType).toBe("text/markdown;charset=utf-8");
      expect(summary.content).toContain("# Caderno — Resumo de 2026-12-15");
      expect(summary.content).toContain("- [x] **09:30** Revisar arquitetura — MVVM");
      expect(summary.content).not.toContain("Não deve aparecer");
    });

    it("valida e resume backup JSON válido e rejeita arquivos inválidos ou grandes", () => {
      const useCases = makeUseCases();
      const exported = useCases.buildBackupExportJson(INITIAL_CADERNO_STATE, {
        todayISO: "2026-12-15",
      });

      const result = useCases.parseAndValidateBackup(
        exported.content,
        INITIAL_CADERNO_STATE,
        1024,
      );

      expect(result.summary.tasksCount).toBe(INITIAL_CADERNO_STATE.tasks.length);
      expect(result.summary.libraryCount).toBe(
        INITIAL_CADERNO_STATE.library.length,
      );

      expect(() =>
        useCases.parseAndValidateBackup(
          exported.content,
          INITIAL_CADERNO_STATE,
          MAX_BACKUP_FILE_BYTES + 1,
        ),
      ).toThrow(ValidationError);

      expect(() =>
        useCases.parseAndValidateBackup("{json-quebrado", INITIAL_CADERNO_STATE),
      ).toThrow("Não foi possível ler o arquivo selecionado.");

      expect(() =>
        useCases.parseAndValidateBackup(
          JSON.stringify({ version: 2 }),
          INITIAL_CADERNO_STATE,
        ),
      ).toThrow("Arquivo inválido. Selecione um backup JSON gerado pelo Caderno.");

      const hugeState = structuredClone(INITIAL_CADERNO_STATE);
      hugeState.ideas = [
        {
          id: "big-idea",
          title: "Gigante",
          content: "x".repeat(5_100_000),
          category: "work",
          pinned: false,
          draft: false,
          dateLabel: "Hoje",
        },
      ];
      const hugeBackup = useCases.buildBackupExportJson(hugeState);
      expect(() =>
        useCases.parseAndValidateBackup(hugeBackup.content, INITIAL_CADERNO_STATE),
      ).toThrow("Os dados excedem o limite de 5 MB da conta.");
    });
  });

  describe("Busca rápida (Ctrl+K)", () => {
    it("constrói itens ignorando arquivados/lixeira, ranqueia por título/corpo e resolve destaque", () => {
      const useCases = makeUseCases();
      const state = structuredClone(INITIAL_CADERNO_STATE);
      state.library.push(
        {
          id: "lib-trash",
          title: "Item na lixeira",
          subtitle: "",
          type: "Documento",
          addedLabel: "Hoje",
          trashed: true,
        },
        {
          id: "lib-arch",
          title: "Item arquivado",
          subtitle: "",
          type: "Documento",
          addedLabel: "Hoje",
          archived: true,
        },
      );

      const items = useCases.buildSearchItems(state);
      expect(items.some((item) => item.id === "l-lib-trash")).toBe(false);
      expect(items.some((item) => item.id === "l-lib-arch")).toBe(false);
      expect(items.some((item) => item.id === "settings")).toBe(true);

      const defaultResults = useCases.filterSearchResults(items, "");
      expect(defaultResults).toHaveLength(10);

      const filtered = useCases.filterSearchResults(items, "reuniao");
      expect(filtered[0]?.title).toContain("Reunião");

      const taskSelection = useCases.resolveSearchSelection({
        id: "t-abc",
        title: "Tarefa",
        subtitle: "",
        section: "Tarefas",
        href: "/agenda",
      });
      expect(taskSelection).toEqual({
        href: "/agenda",
        highlight: { key: "task", id: "abc" },
      });

      const navSelection = useCases.resolveSearchSelection({
        id: "nav-hoje",
        title: "Hoje",
        subtitle: "",
        section: "Telas",
        href: "/hoje",
      });
      expect(navSelection).toEqual({ href: "/hoje" });
    });
  });

  describe("Criação de espaço e Recuperação de conta", () => {
    it("valida nome e ícone na criação de espaço", () => {
      const useCases = makeUseCases();

      expect(
        useCases.validateCreateSpace({ name: "  Estudos  ", icon: "leitura" }),
      ).toEqual({ name: "Estudos", icon: "leitura" });

      expect(() =>
        useCases.validateCreateSpace({ name: "   ", icon: "projetos" }),
      ).toThrow("Informe um nome para o espaço.");

      expect(() =>
        useCases.validateCreateSpace({
          name: "Projeto",
          icon: "invalido" as never,
        }),
      ).toThrow("Ícone de espaço inválido.");
    });

    it("valida senha e emite código via MemoryRecoveryDataSource", async () => {
      const useCases = makeUseCases({
        validPassword: "segredo-valido",
        fixedCode: "a".repeat(40),
      });

      await expect(
        useCases.issueRecoveryCode({ password: "curta" }),
      ).rejects.toThrow(ValidationError);

      await expect(
        useCases.issueRecoveryCode({ password: "senha-incorreta" }),
      ).rejects.toThrow(AuthError);

      await expect(
        useCases.issueRecoveryCode({ password: "segredo-valido" }),
      ).resolves.toEqual({ code: "a".repeat(40) });
    });

    it("HttpRecoveryDataSource usa IHttpClient e traduz payload inválido para DataSourceError", async () => {
      const fakeHttp: IHttpClient = {
        request: jest.fn(),
        get: jest.fn(),
        post: jest.fn().mockResolvedValue({ code: "codigo-gerado-40" }),
        put: jest.fn(),
        patch: jest.fn(),
        delete: jest.fn(),
      };

      const dataSource = new HttpRecoveryDataSource(fakeHttp);
      await expect(
        dataSource.issueRecoveryCode({ password: "minha-senha-8" }),
      ).resolves.toEqual({ code: "codigo-gerado-40" });
      expect(fakeHttp.post).toHaveBeenCalledWith(
        "/api/recovery",
        { action: "issue", password: "minha-senha-8" },
        { defaultErrorMessage: "Confira sua senha e a conexão e tente novamente." },
      );

      (fakeHttp.post as jest.Mock).mockResolvedValueOnce({});
      await expect(
        dataSource.issueRecoveryCode({ password: "minha-senha-8" }),
      ).rejects.toThrow(DataSourceError);
    });
  });

  describe("Navegação, lembretes, foco e preferências", () => {
    it("ordena módulos, formata atalho, detecta tarefas vencidas e normaliza preferências", () => {
      const useCases = makeUseCases();

      const sorted = useCases.sortNavItemsByFirst(
        [{ href: "/hoje" }, { href: "/agenda" }, { href: "/metas" }],
        "/metas",
      );
      expect(sorted.map((item) => item.href)).toEqual([
        "/metas",
        "/hoje",
        "/agenda",
      ]);

      expect(useCases.formatShortcutLabel("k")).toBe("Ctrl+K");
      expect(useCases.formatShortcutLabel("off")).toBe("");

      expect(useCases.shouldRecordCompletedFocusSession(15)).toBe(false);
      expect(useCases.shouldRecordCompletedFocusSession(25)).toBe(true);

      const notified = new Set(["t2-2026-12-15-14:00"]);
      const due = useCases.findDueTaskNotifications(
        [
          {
            id: "t1",
            title: "Daily",
            subtitle: "",
            category: "work",
            date: "2026-12-15",
            time: "14:00",
            completed: false,
          },
          {
            id: "t2",
            title: "Já notificada",
            subtitle: "",
            category: "personal",
            date: "2026-12-15",
            time: "14:00",
            completed: false,
          },
          {
            id: "t3",
            title: "Concluída",
            subtitle: "",
            category: "personal",
            date: "2026-12-15",
            time: "14:00",
            completed: true,
          },
        ],
        "2026-12-15",
        "14:00",
        notified,
      );
      expect(due).toHaveLength(1);
      expect(due[0]).toMatchObject({
        key: "t1-2026-12-15-14:00",
        title: "Lembrete · 14:00",
        detail: "Daily",
        role: "work",
      });

      expect(
        useCases.normalizePreferences({
          theme: "inexistente",
          shortcut: "x",
          first: "/desconhecida",
        }),
      ).toEqual({ theme: "grafite", shortcut: "k", first: "/hoje" });

      expect(
        useCases.normalizePreferences({
          theme: "claro",
          shortcut: "j",
          first: "/metas",
        }),
      ).toEqual({ theme: "claro", shortcut: "j", first: "/metas" });

      expect(useCases.getPreferencesStorageKey("user@example.com")).toBe(
        "caderno-prefs:user@example.com",
      );
    });

    it("indexa entradas do Diário e Flashcards individuais na busca global", () => {
      const useCases = makeUseCases();
      const state = {
        ...INITIAL_CADERNO_STATE,
        diary: {
          "2026-12-15": { title: "Reflexão MVVM", text: "Resumo da arquitetura" },
        },
        library: [
          {
            ...INITIAL_CADERNO_STATE.library[0],
            reviews: [
              {
                id: "card-1",
                question: "O que faz o ViewModel?",
                answer: "Orquestra estado e ações",
                due: "2026-12-15",
                step: 0,
              },
            ],
          },
        ],
      };

      const items = useCases.buildSearchItems(state);
      expect(items.some((i) => i.section === "Diário" && i.title === "Reflexão MVVM")).toBe(true);
      expect(
        items.some((i) => i.section === "Flashcards" && i.title === "O que faz o ViewModel?"),
      ).toBe(true);
    });
  });
});
