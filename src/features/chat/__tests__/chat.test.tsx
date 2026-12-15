import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { stubGlobal, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { FormattedMessageContent } from "../view/FormattedMessageContent";
import { ChatView } from "../view/ChatView";

jest.mock("next/navigation", () => ({
  usePathname: () => "/chat",
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
  }),
}));

function TaskCounterProbe() {
  const { state } = useCaderno();
  return (
    <div data-testid="tasks-probe">
      {state.tasks.map((t) => `${t.title}@${t.time}`).join("|")}
    </div>
  );
}

async function renderChatWithProvider(configured = true) {
  const provider = globalThis.fetch;
  stubGlobal("fetch", (url: string, options?: RequestInit) => url === "/api/ai-config"
    ? Promise.resolve(Response.json({ models: configured ? [
      { id: "proprio", label: "Meu modelo", modelId: "vendor/proprio" },
      { id: "bolt", label: "Meu Bolt", modelId: "vendor/bolt" },
    ] : [] }))
    : provider(url, options));
  render(
    <CadernoProvider initialState={{ ...INITIAL_CADERNO_STATE,
      user: { name: "Teste", email: "teste@example.org", authenticated: true } }}>
      <ChatView />
      <TaskCounterProbe />
    </CadernoProvider>
  );
  if (configured) await screen.findByText("Meu modelo");
}

describe("F11 — Chat IA (/chat)", () => {
  afterEach(() => { unstubAllGlobals(); });
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("abre a Ajuda local e oferece configuração para uma conta sem modelos", async () => {
    await renderChatWithProvider(false);
    const picker = screen.getByRole("button", { name: "Modelo do Chat" });
    expect(picker).toHaveTextContent("Ajuda local");
    fireEvent.click(picker);
    expect(screen.getByRole("link", { name: "Configurar meus modelos" })).toHaveAttribute("href", "/configuracoes#config-api-heading");
    expect(screen.queryByText(/Nemotron|NVIDIA/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Enviar mensagem" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(screen.getByText("Organizar minha tarde"));
    expect(screen.getByText("Revisar indicadores Q4")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar mensagem" })).toBeNull();
  });

  it("transcreve o ditado em português sem enviar a mensagem", async () => {
    class Speech {
      lang = "";
      onresult?: (event: object) => void;
      onend?: () => void;
      start() {
        this.onresult?.({ results: [[{ transcript: "Vamos estudar" }]] });
      }
      abort() {}
    }
    stubGlobal("SpeechRecognition", Speech);
    await renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Entrada por voz" }));
    expect(screen.getByLabelText("Mensagem")).toHaveValue("Vamos estudar");
    expect(within(screen.getByRole("log")).queryByText("Vamos estudar")).not.toBeInTheDocument();
  });

  it("explica quando o navegador não oferece ditado", async () => {
    await renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Entrada por voz" }));
    expect(screen.getByText(/não oferece ditado/)).toBeInTheDocument();
  });

  it("exibe conversas recentes, aviso discreto e histórico da conversa ativa", async () => {
    await renderChatWithProvider();

    expect(screen.getByText("Conversas")).toBeInTheDocument();
    expect(screen.getByText("Organizar minha tarde")).toBeInTheDocument();
    expect(screen.getByText("Roteiro da proposta")).toBeInTheDocument();
    expect(screen.getByText("Lista de leituras")).toBeInTheDocument();

    expect(
      screen.getByText(/Confira antes de aplicar/i)
    ).toBeInTheDocument();

    expect(screen.getByText("Revisar indicadores Q4")).toBeInTheDocument();
  });

  it("filtra conversas pelo campo Pesquisar", async () => {
    await renderChatWithProvider();

    const searchInput = screen.getByLabelText("Pesquisar conversas");
    fireEvent.change(searchInput, { target: { value: "Roteiro" } });

    expect(screen.getByText("Roteiro da proposta")).toBeInTheDocument();
    expect(screen.queryByText("Lista de leituras")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "inexistente" } });
    expect(
      screen.getByText("Nenhuma conversa encontrada.")
    ).toBeInTheDocument();
  });

  it("prepara uma sugestão sem enviar e permite sair dos atalhos", async () => {
    await renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.click(screen.getByLabelText("Mostrar comandos rápidos"));
    expect(screen.getByLabelText("Comandos rápidos")).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByLabelText("Comandos rápidos")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Reservar 20 min para leitura às 19:00"));
    expect(input).toHaveFocus();
    expect(input).toHaveValue("Reservar 20 min para leitura às 19:00");
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
  });

  it("orienta sobre a configuração sem simular uma resposta remota", async () => {
    stubGlobal("fetch", jest.fn().mockResolvedValue(Response.json({ local: true })));
    await renderChatWithProvider();

    fireEvent.click(
      screen.getByRole("button", { name: "Nova conversa" })
    );

    const messageInput = screen.getByLabelText("Mensagem");
    fireEvent.change(messageInput, {
      target: { value: "Agendar revisão da proposta às 16:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(
      within(screen.getByRole("log")).getByText("Agendar revisão da proposta às 16:00")
    ).toBeInTheDocument();
    expect(await screen.findByText(/IA indisponível/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aplicar à Agenda" })).toBeNull();
  });

  it("permite usar o modo local durante a espera e mantém o texto", async () => {
    const provider = jest.fn().mockResolvedValueOnce(new Response(null, {
      status: 429, headers: { "Retry-After": "45" },
    })).mockResolvedValueOnce(Response.json({ local: true }));
    stubGlobal("fetch", provider);
    await renderChatWithProvider();
    const select = screen.getByLabelText("Modelo do Chat");
    fireEvent.click(select);
    expect(screen.queryByText("Padrão do servidor")).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar modelo"), { target: { value: "bolt" } });
    expect(screen.queryByText("Nemotron 3.5 Lightning")).toBeNull();
    fireEvent.click(screen.getByText("Meu Bolt"));
    fireEvent.click(screen.getByLabelText("Usar meu dia"));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "Agendar reunião às 14h30" } });
    const send = screen.getByRole("button", { name: "Enviar mensagem" });
    fireEvent.click(send);
    expect(await screen.findByText(/Tente novamente em/)).toBeInTheDocument();
    expect(input).toHaveValue("Agendar reunião às 14h30");
    expect(provider.mock.calls[0][1].headers).toMatchObject({
      "X-Caderno-Model": "custom:bolt", "X-Caderno-Context": "today",
    });
    expect(send).toBeDisabled();
    fireEvent.click(select);
    fireEvent.click(screen.getByRole("button", {name: /Ajuda local/}));
    fireEvent.click(screen.getByText("Como criar uma tarefa?"));
    expect(screen.getByText(/Abra Agenda → Nova tarefa/)).toBeInTheDocument();
    expect(screen.queryByText("Aplicar à Agenda")).toBeNull();
    expect(screen.queryByLabelText("Usar meu dia")).toBeNull();
    expect(provider).toHaveBeenCalledTimes(1);
    fireEvent.click(select);
    fireEvent.click(screen.getByText("Meu modelo"));
    expect(screen.getByLabelText("Mensagem")).toHaveValue("Agendar reunião às 14h30");
  });

  it("exibe os ramos do mapa em diagrama visual com nós e cartões", () => {
    render(<CadernoProvider initialState={INITIAL_CADERNO_STATE}><FormattedMessageContent content={"## Mapa mental: Energia\n\n### Solar\n- Painéis\n\n### Eólica\n- Vento"} /></CadernoProvider>);
    const map = screen.getByRole("region", { name: "Mapa mental" });
    expect(within(map).getByText("Mapa mental: Energia")).toBeVisible();
    expect(within(map).getByText("Solar")).toBeVisible();
    expect(within(map).getByText("Painéis")).toBeVisible();
    expect(within(map).getByText("Eólica")).toBeVisible();
    expect(within(map).getByText("Vento")).toBeVisible();
  });

  it("interpreta mapa mental em lista numerada no estilo visual", () => {
    render(
      <CadernoProvider initialState={INITIAL_CADERNO_STATE}>
      <FormattedMessageContent
        content={
          "Aqui está um mapa mental sobre IA:\n\n1. Fundamentos\nAprendizado de Máquina\nRedes Neurais\n\n2. Aplicações\nAssistentes virtuais\nVisão computacional"
        }
      />
      </CadernoProvider>
    );
    const map = screen.getByRole("region", { name: "Mapa mental" });
    expect(within(map).getByText("Fundamentos")).toBeVisible();
    expect(within(map).getByText("Aprendizado de Máquina")).toBeVisible();
    expect(within(map).getByText("Aplicações")).toBeVisible();
    expect(within(map).getByText("Visão computacional")).toBeVisible();
  });

  it("exibe prévia HTML isolada em sandbox e alterna para código", () => {
    render(
      <FormattedMessageContent
        content={
          "Aqui está o layout:\n\n```html\n<!DOCTYPE html><html><body><h1>Portfólio</h1></body></html>\n```"
        }
      />
    );
    expect(screen.getByText("Aqui está o layout:")).toBeInTheDocument();
    const iframe = screen.getByTitle("Prévia HTML gerada pela IA");
    expect(iframe).toHaveAttribute("sandbox", "");
    expect(iframe).toHaveAttribute(
      "srcdoc",
      "<!DOCTYPE html><html><body><h1>Portfólio</h1></body></html>"
    );

    fireEvent.click(screen.getByRole("button", { name: "Código" }));
    expect(screen.getByText("<!DOCTYPE html><html><body><h1>Portfólio</h1></body></html>")).toBeInTheDocument();
  });

  it("preserva o pedido quando o formato da resposta falha", async () => {
    stubGlobal("fetch", jest.fn().mockResolvedValue(new Response(null, {
      status: 502, headers: { "X-Caderno-Error": "format" },
    })));
    await renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "cria um mapa mental" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText(/Não consegui ler a resposta/)).toBeInTheDocument();
    expect(input).toHaveValue("cria um mapa mental");
  });

  it("aplica a resposta remota apenas após confirmação", async () => {
    const provider = jest.fn().mockResolvedValue(Response.json({
      content: "Quer agendar a reunião?",
      suggestedTask: {
        title: "Reunião de alinhamento", subtitle: "Para hoje",
        category: "work", time: "14:30", applied: false,
      },
    }));
    stubGlobal("fetch", provider);
    await renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.change(screen.getByLabelText("Mensagem"), {
      target: { value: "Agendar reunião às 14h30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText("Quer agendar a reunião?")).toBeInTheDocument();
    expect(JSON.parse(provider.mock.calls[0][1].body)).toEqual([
      { role: "user", content: "Agendar reunião às 14h30" },
    ]);
    const tasks = screen.getByTestId("tasks-probe");
    expect(tasks).not.toHaveTextContent("Reunião de alinhamento");
    fireEvent.click(screen.getByRole("button", { name: "Aplicar à Agenda" }));
    expect(tasks).toHaveTextContent("Reunião de alinhamento@14:30");
  });

  it("aplica sugestão do assistente diretamente à Agenda", async () => {
    await renderChatWithProvider();

    const applyButton = screen.getByRole("button", {
      name: "Aplicar à Agenda",
    });
    fireEvent.click(applyButton);

    expect(
      screen.getByRole("button", { name: "Aplicado à Agenda" })
    ).toBeDisabled();

    expect(screen.getByTestId("tasks-probe").textContent).toContain(
      "Revisar indicadores Q4@15:00"
    );
  });

  it("exibe bolha otimista pensando e mantém controles desbloqueados durante o envio", async () => {
    let resolveFetch!: (value: Response) => void;
    const provider = jest.fn().mockImplementation(
      () => new Promise<Response>((resolve) => { resolveFetch = resolve; })
    );
    stubGlobal("fetch", provider);
    await renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "Organizar blocos da tarde" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(within(screen.getByRole("log")).getByText("Organizar blocos da tarde")).toBeInTheDocument();
    expect(screen.getByText("Pensando…")).toBeInTheDocument();
    expect(screen.getByLabelText("Modelo do Chat")).toBeEnabled();
    expect(screen.getByLabelText("Usar meu dia")).toBeEnabled();

    fireEvent.change(input, { target: { value: "Segunda mensagem" } });
    expect(screen.getByRole("button", { name: "Parar resposta" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Enviar mensagem" })).toBeNull();

    resolveFetch(Response.json({ content: "Blocos prontos!", local: false }));
    expect(await screen.findByText("Blocos prontos!")).toBeInTheDocument();
    expect(screen.queryByText("Pensando…")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Regenerar resposta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuar resposta" })).toBeInTheDocument();
  });

  it("exibe novos comandos rápidos e permite cancelar ou regenerar/continuar respostas", async () => {
    const provider = jest.fn()
      .mockImplementationOnce((_url, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
          });
        }),
      )
      .mockResolvedValueOnce(Response.json({ content: "Parte 1 da resposta.", actions: [] }))
      .mockResolvedValueOnce(Response.json({ content: "Parte 2 da resposta.", actions: [] }))
      .mockResolvedValueOnce(Response.json({ content: "Nova versão da resposta.", actions: [] }));

    stubGlobal("fetch", provider);
    await renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.click(screen.getByLabelText("Mostrar comandos rápidos"));
    const commands = screen.getByLabelText("Comandos rápidos");
    expect(within(commands).getByText("/estudo")).toBeInTheDocument();
    expect(within(commands).getByText("/flashcards")).toBeInTheDocument();
    expect(within(commands).getByText("/codigo")).toBeInTheDocument();
    expect(within(commands).getByText("/html")).toBeInTheDocument();
    expect(within(commands).getByText("/tabela")).toBeInTheDocument();

    fireEvent.click(within(commands).getByText("/estudo"));
    expect(screen.getByPlaceholderText("Ex.: generative AI productivity")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar busca" }));

    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "Explique redes neurais" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    fireEvent.click(screen.getByRole("button", { name: "Parar resposta" }));
    await screen.findByRole("button", { name: "Enviar mensagem" });
    expect(input).toHaveValue("Explique redes neurais");

    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText("Parte 1 da resposta.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continuar resposta" }));
    expect(await screen.findByText("Parte 2 da resposta.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Regenerar resposta" }));
    expect(await screen.findByText("Nova versão da resposta.")).toBeInTheDocument();
  });

  it("permite renomear conversa, editar mensagem, colar texto longo, salvar como ideia e receber SSE", async () => {
    const encoder = new TextEncoder();
    const sseStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('event: delta\ndata: {"text":"Resposta em stream..."}\n\n'));
        controller.enqueue(
          encoder.encode('event: done\ndata: {"content":"Resposta em stream completa.","remaining":58}\n\n'),
        );
        controller.close();
      },
    });
    const provider = jest.fn()
      .mockResolvedValueOnce(
        new Response(sseStream, { status: 200, headers: { "Content-Type": "text/event-stream" } }),
      )
      .mockResolvedValueOnce(Response.json({ content: "Resposta após edição.", actions: [] }));

    stubGlobal("fetch", provider);
    await renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Renomear conversa Organizar minha tarde" }));
    const titleInput = screen.getByLabelText("Novo título da conversa");
    fireEvent.change(titleInput, { target: { value: "Planejamento Q4" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar título" }));
    expect(screen.getByText("Planejamento Q4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.paste(input, {
      clipboardData: {
        files: [],
        getData: () => "B".repeat(1600),
      },
    });
    expect(screen.getByText("Texto colado (1600 caracteres)")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "Analisar anexo" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText("Resposta em stream completa.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Salvar como ideia" }));
    expect(screen.getByText("Salvo em Ideias")).toBeInTheDocument();

    const editButtons = screen.getAllByRole("button", { name: "Editar mensagem" });
    fireEvent.click(editButtons[0]);
    const editArea = screen.getByLabelText("Editar texto da mensagem");
    fireEvent.change(editArea, { target: { value: "Pedido editado" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar e reenviar" }));
    expect(await screen.findByText("Resposta após edição.")).toBeInTheDocument();
  });

  it("copia blocos de código, fixa conversas, muda o modo da conversa e salva conversa na Biblioteca", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <FormattedMessageContent
        content={"Exemplo:\n```ts\nconst x = 42;\n```"}
      />,
    );
    expect(screen.getByText("ts")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copiar código" }));
    expect(writeText).toHaveBeenCalledWith("const x = 42;");

    const provider = jest.fn().mockResolvedValue(
      Response.json({ content: "Explicação didática.", actions: [] }),
    );
    stubGlobal("fetch", provider);
    await renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Fixar conversa Lista de leituras" }));
    const listItems = within(screen.getByRole("list", { name: "Conversas recentes" })).getAllByRole("listitem");
    expect(listItems[0]).toHaveTextContent("Lista de leituras");

    fireEvent.change(screen.getByLabelText("Modo da conversa"), { target: { value: "professor" } });
    fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "Ensine recursão" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText("Explicação didática.")).toBeInTheDocument();
    expect(provider.mock.calls[0][1].headers["X-Caderno-Mode"]).toBe("professor");

    fireEvent.click(screen.getByRole("button", { name: "Salvar conversa na Biblioteca" }));
    expect(screen.getByText("Salvo na Biblioteca")).toBeInTheDocument();
  });

  it("busca mensagens dentro da conversa, gera título automático e resume conversa", async () => {
    const provider = jest.fn()
      .mockResolvedValueOnce(Response.json({ content: "Detalhe sobre arquitetura limpa.", actions: [] }))
      .mockResolvedValueOnce(Response.json({ content: "- Ponto 1: arquitetura", actions: [] }));
    stubGlobal("fetch", provider);
    await renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.change(screen.getByLabelText("Mensagem"), {
      target: { value: "Explique arquitetura limpa em camadas" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText("Detalhe sobre arquitetura limpa.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Gerar título automático" }));
    expect(
      within(screen.getByRole("list", { name: "Conversas recentes" })).getByText(
        "Explique arquitetura limpa em camadas",
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Buscar na conversa" }));
    fireEvent.change(screen.getByLabelText("Buscar mensagens na conversa"), {
      target: { value: "limpa" },
    });
    expect(screen.getByText("1/2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Próxima mensagem" }));
    expect(screen.getByText("2/2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar busca na conversa" }));

    fireEvent.click(screen.getByRole("button", { name: "Resumir conversa" }));
    expect(await screen.findByText("Ponto 1: arquitetura")).toBeInTheDocument();
  });

  it("exibe e aplica propostas de ações do assistente de forma otimista", async () => {
    const provider = jest.fn().mockResolvedValue(
      Response.json({
        content: "Confira as duas sugestões.",
        proposals: [
          {
            action: {
              type: "task",
              title: "Bloco de estudo",
              date: "2026-12-12",
              time: "15:00",
              category: "personal",
            },
          },
          {
            action: {
              type: "habit",
              title: "Beber água",
            },
          },
        ],
      })
    );
    stubGlobal("fetch", provider);
    await renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.change(screen.getByLabelText("Mensagem"), {
      target: { value: "Organizar estudo e hábito" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(await screen.findByText("Confira as duas sugestões.")).toBeInTheDocument();
    const applyButtons = screen.getAllByRole("button", { name: "Aplicar" });
    expect(applyButtons).toHaveLength(2);

    fireEvent.click(applyButtons[0]);
    expect(screen.getByTestId("tasks-probe")).toHaveTextContent("Bloco de estudo@15:00");
    expect(screen.getByRole("button", { name: "Aplicado" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(screen.getByText("Descartado")).toBeInTheDocument();
  });

  it("permite fechar o painel de conversas, limpar busca, apagar conversa e anexar link", async () => {
    stubGlobal("fetch", jest.fn().mockResolvedValue(Response.json({ content: "Link recebido!", actions: [] })));
    await renderChatWithProvider();

    const searchInput = screen.getByLabelText("Pesquisar conversas");
    fireEvent.change(searchInput, { target: { value: "Roteiro" } });
    fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
    expect(searchInput).toHaveValue("");

    fireEvent.click(screen.getByRole("button", { name: "Apagar conversa Lista de leituras" }));
    expect(screen.queryByText("Lista de leituras")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fechar conversas" }));
    expect(screen.getByRole("button", { name: "Abrir conversas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Abrir conversas" }));
    expect(screen.getByLabelText("Pesquisar conversas")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Anexar link" }));
    fireEvent.change(screen.getByLabelText("URL do link"), { target: { value: "https://exemplo.com/artigo" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(screen.getByText("https://exemplo.com/artigo")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText("[Link: https://exemplo.com/artigo]")).toBeInTheDocument();
  });
});
