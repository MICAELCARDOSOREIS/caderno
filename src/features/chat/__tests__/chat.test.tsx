import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider, useCaderno } from "@/shared/lib/caderno-store";
import { FormattedMessageContent } from "../FormattedMessageContent";
import { ChatView } from "../ChatView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/chat",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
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

function renderChatWithProvider() {
  return render(
    <CadernoProvider>
      <ChatView />
      <TaskCounterProbe />
    </CadernoProvider>
  );
}

describe("F11 — Chat IA (/chat)", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("transcreve o ditado em português sem enviar a mensagem", () => {
    class Speech {
      lang = "";
      onresult?: (event: object) => void;
      onend?: () => void;
      start() {
        this.onresult?.({ results: [[{ transcript: "Vamos estudar" }]] });
      }
      abort() {}
    }
    vi.stubGlobal("SpeechRecognition", Speech);
    renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Entrada por voz" }));
    expect(screen.getByLabelText("Mensagem")).toHaveValue("Vamos estudar");
    expect(within(screen.getByRole("log")).queryByText("Vamos estudar")).not.toBeInTheDocument();
  });

  it("explica quando o navegador não oferece ditado", () => {
    renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Entrada por voz" }));
    expect(screen.getByText(/não oferece ditado/)).toBeInTheDocument();
  });

  it("exibe conversas recentes, aviso discreto e histórico da conversa ativa", () => {
    renderChatWithProvider();

    expect(screen.getByText("Conversas")).toBeInTheDocument();
    expect(screen.getByText("Organizar minha tarde")).toBeInTheDocument();
    expect(screen.getByText("Roteiro da proposta")).toBeInTheDocument();
    expect(screen.getByText("Lista de leituras")).toBeInTheDocument();

    expect(
      screen.getByText(/Confira antes de aplicar/i)
    ).toBeInTheDocument();

    expect(screen.getByText("Revisar indicadores Q4")).toBeInTheDocument();
  });

  it("filtra conversas pelo campo Pesquisar", () => {
    renderChatWithProvider();

    const searchInput = screen.getByLabelText("Pesquisar conversas");
    fireEvent.change(searchInput, { target: { value: "Roteiro" } });

    expect(screen.getByText("Roteiro da proposta")).toBeInTheDocument();
    expect(screen.queryByText("Lista de leituras")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "inexistente" } });
    expect(
      screen.getByText("Nenhuma conversa encontrada.")
    ).toBeInTheDocument();
  });

  it("prepara uma sugestão sem enviar e permite sair dos atalhos", () => {
    renderChatWithProvider();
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
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ local: true })));
    renderChatWithProvider();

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
    const provider = vi.fn().mockResolvedValueOnce(new Response(null, {
      status: 429, headers: { "Retry-After": "45" },
    })).mockResolvedValueOnce(Response.json({ local: true }));
    vi.stubGlobal("fetch", provider);
    renderChatWithProvider();
    const select = screen.getByLabelText("Modelo do Chat");
    fireEvent.click(select);
    expect(screen.queryByText("Padrão do servidor")).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar modelo"), { target: { value: "bolt" } });
    expect(screen.queryByText("Nemotron 3.5 Lightning")).toBeNull();
    fireEvent.click(screen.getByText("Nemotron 3.5 Bolt"));
    fireEvent.click(screen.getByLabelText("Usar meu dia"));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "Agendar reunião às 14h30" } });
    const send = screen.getByRole("button", { name: "Enviar mensagem" });
    fireEvent.click(send);
    expect(await screen.findByText(/Tente novamente em/)).toBeInTheDocument();
    expect(input).toHaveValue("Agendar reunião às 14h30");
    expect(provider.mock.calls[0][1].headers).toMatchObject({
      "X-Caderno-Model": "bolt", "X-Caderno-Context": "today",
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
    fireEvent.click(screen.getByText("Nemotron 3 Ultra"));
    expect(screen.getByLabelText("Mensagem")).toHaveValue("Agendar reunião às 14h30");
  });

  it("exibe os ramos do mapa em diagrama visual com nós e cartões", () => {
    render(<FormattedMessageContent content={"## Mapa mental: Energia\n\n### Solar\n- Painéis\n\n### Eólica\n- Vento"} />);
    const map = screen.getByRole("region", { name: "Mapa mental" });
    expect(within(map).getByText("Mapa mental: Energia")).toBeVisible();
    expect(within(map).getByText("Solar")).toBeVisible();
    expect(within(map).getByText("Painéis")).toBeVisible();
    expect(within(map).getByText("Eólica")).toBeVisible();
    expect(within(map).getByText("Vento")).toBeVisible();
  });

  it("interpreta mapa mental em lista numerada no estilo visual", () => {
    render(
      <FormattedMessageContent
        content={
          "Aqui está um mapa mental sobre IA:\n\n1. Fundamentos\nAprendizado de Máquina\nRedes Neurais\n\n2. Aplicações\nAssistentes virtuais\nVisão computacional"
        }
      />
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
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, {
      status: 502, headers: { "X-Caderno-Error": "format" },
    })));
    renderChatWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "cria um mapa mental" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(await screen.findByText(/Não consegui ler a resposta/)).toBeInTheDocument();
    expect(input).toHaveValue("cria um mapa mental");
  });

  it("aplica a resposta remota apenas após confirmação", async () => {
    const provider = vi.fn().mockResolvedValue(Response.json({
      content: "Quer agendar a reunião?",
      suggestedTask: {
        title: "Reunião de alinhamento", subtitle: "Para hoje",
        category: "work", time: "14:30", applied: false,
      },
    }));
    vi.stubGlobal("fetch", provider);
    renderChatWithProvider();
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

  it("aplica sugestão do assistente diretamente à Agenda", () => {
    renderChatWithProvider();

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
    const provider = vi.fn().mockImplementation(
      () => new Promise<Response>((resolve) => { resolveFetch = resolve; })
    );
    vi.stubGlobal("fetch", provider);
    renderChatWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const input = screen.getByLabelText("Mensagem");
    fireEvent.change(input, { target: { value: "Organizar blocos da tarde" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(within(screen.getByRole("log")).getByText("Organizar blocos da tarde")).toBeInTheDocument();
    expect(screen.getByText("Pensando…")).toBeInTheDocument();
    expect(screen.getByLabelText("Modelo do Chat")).toBeEnabled();
    expect(screen.getByLabelText("Usar meu dia")).toBeEnabled();

    fireEvent.change(input, { target: { value: "Segunda mensagem" } });
    expect(screen.getByRole("button", { name: "Enviar mensagem" })).toBeEnabled();

    resolveFetch(Response.json({ content: "Blocos prontos!", local: false }));
    expect(await screen.findByText("Blocos prontos!")).toBeInTheDocument();
    expect(screen.queryByText("Pensando…")).not.toBeInTheDocument();
  });

  it("exibe e aplica propostas de ações do assistente de forma otimista", async () => {
    const provider = vi.fn().mockResolvedValue(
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
    vi.stubGlobal("fetch", provider);
    renderChatWithProvider();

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
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ content: "Link recebido!", actions: [] })));
    renderChatWithProvider();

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
