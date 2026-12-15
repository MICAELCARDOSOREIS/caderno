import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryChatDataSource } from "../infra/MemoryChatDataSource";
import { ChatUseCases } from "../usecase/ChatUseCases";

describe("ChatUseCases", () => {
  it("carrega configuração de modelos e resolve o modelo efetivo apenas para contas autenticadas", async () => {
    const dataSource = new MemoryChatDataSource({
      models: [
        { id: "m1", label: "Modelo 1", modelId: "vendor/m1" },
        { id: "m2", label: "Modelo 2", modelId: "vendor/m2" },
      ],
    });
    const useCases = new ChatUseCases(dataSource);

    expect(await useCases.loadAiConfig(false, "custom:m2")).toBeNull();

    const loaded = await useCases.loadAiConfig(true, "custom:m2");
    expect(loaded).toEqual({
      models: [
        { id: "m1", label: "Modelo 1", modelId: "vendor/m1" },
        { id: "m2", label: "Modelo 2", modelId: "vendor/m2" },
      ],
      effectiveModel: "custom:m2",
    });

    const fallback = await useCases.loadAiConfig(true, "custom:inexistente");
    expect(fallback?.effectiveModel).toBe("custom:m1");
  });

  it("identifica intenção de figura, monta comandos de variação e prepara conteúdo com anexos", () => {
    const useCases = new ChatUseCases(new MemoryChatDataSource());

    expect(useCases.isFigureMessage("/figura gato", null)).toBe(true);
    expect(useCases.isFigureMessage("/figura gato", "artigo")).toBe(false);
    expect(useCases.isFigureMessage("olá", null, "selo")).toBe(true);
    expect(useCases.buildVariationCommand("Sol retrô", "poster")).toBe(
      "/poster Sol retrô",
    );

    const content = useCases.prepareOutgoingContent("  Resumo  ", [
      {
        id: "1",
        kind: "link",
        label: "https://exemplo.com",
        content: "[Link: https://exemplo.com]",
      },
    ]);
    expect(content).toBe("Resumo\n\n[Link: https://exemplo.com]");
  });

  it("valida envio de mensagem, pesquisa Crossref e resolve fallback local", async () => {
    const useCases = new ChatUseCases(new MemoryChatDataSource());

    await expect(
      useCases.sendMessage({
        model: "",
        content: "Oi",
        history: [],
        figure: false,
        includeDay: false,
        future: false,
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      useCases.sendMessage({
        model: "custom:m1",
        content: "   ",
        history: [],
        figure: false,
        includeDay: false,
        future: false,
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      useCases.sendMessage({
        model: "custom:m1",
        content: "Pesquise",
        history: [],
        figure: false,
        includeDay: false,
        future: false,
        research: "ia",
      }),
    ).rejects.toThrow(ValidationError);

    const res = await useCases.sendMessage({
      model: "custom:m1",
      content: "Olá",
      history: [],
      figure: false,
      includeDay: false,
      future: false,
    });
    expect(res.content).toContain("Olá");

    expect(useCases.resolveFallbackMessage(true, "gato de café").art).toBe(2);
    expect(useCases.resolveFallbackMessage(false, "oi").content).toContain(
      "IA indisponível",
    );
  });

  it("filtra conversas, gera transcrição Markdown e slides", () => {
    const useCases = new ChatUseCases(new MemoryChatDataSource());
    const conversations = [
      {
        id: "c1",
        title: "Estudos de Física",
        dateLabel: "Hoje",
        messages: [
          { id: "m1", sender: "user" as const, content: "Explicar ótica", timestamp: "10:00" },
        ],
      },
      {
        id: "c2",
        title: "Lista de mercado",
        dateLabel: "Ontem",
        messages: [
          { id: "m2", sender: "user" as const, content: "Comprar café", timestamp: "09:00" },
        ],
      },
    ];

    expect(useCases.filterConversations(conversations, "café")).toHaveLength(1);
    expect(useCases.buildMarkdownTranscript(conversations[0])).toContain(
      "# Estudos de Física",
    );

    const deck = useCases.buildSlidesDeck(
      "Nova conversa",
      "## Slide 1: Início\n- Item A",
    );
    expect(deck.title).toBe("Apresentação");
    expect(useCases.buildSlidesMarkdown(deck)).toContain("## Slide 1: Início");
  });

  it("valida e persiste memória da conta e ferramentas MCP do OmniRoute", async () => {
    const dataSource = new MemoryChatDataSource({
      initialMemory: "Prefiro respostas diretas.",
      omniTools: [
        { name: "status", description: "Estado", inputSchema: { type: "object" } },
      ],
    });
    const useCases = new ChatUseCases(dataSource);

    expect(await useCases.loadMemory()).toBe("Prefiro respostas diretas.");
    await expect(
      useCases.saveMemory("a@example.org", "a".repeat(1501)),
    ).rejects.toThrow(ValidationError);
    expect(await useCases.saveMemory("a@example.org", "  Foco em leitura  ")).toBe(
      "Foco em leitura",
    );

    await expect(useCases.listOmniTools("   ")).rejects.toThrow(ValidationError);
    const tools = await useCases.listOmniTools("sk-token");
    expect(tools).toHaveLength(1);

    await expect(
      useCases.executeOmniTool("sk-token", "status", "{invalido"),
    ).rejects.toThrow("Revise o JSON dos argumentos.");

    const exec = await useCases.executeOmniTool("sk-token", "status", '{"ok":true}');
    expect(exec.failed).toBe(false);
    expect(exec.output).toContain("status");
  });
});
