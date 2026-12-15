import { within, act, fireEvent, render, screen } from "@testing-library/react";
import { LandingPage } from "../view/LandingPage";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

describe("LandingPage (Feature F1)", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("renderiza link de pular conteúdo, cabeçalho claro, hero com mapa mental, pilares, prévia, recursos, cores, FAQ e rodapé", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("link", { name: "Pular para o conteúdo" })
    ).toHaveAttribute("href", "#conteudo-principal");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Foco, agenda e estudos no mesmo caderno.",
      })
    ).toBeInTheDocument();

    expect(screen.getByText("CADERNO.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Comece gratuitamente/i })
    ).toHaveAttribute("href", "/criar-conta");
    expect(
      screen.getByRole("link", { name: "Testar sem conta" })
    ).toHaveAttribute("href", "#previa");

    // Índice de 4 pilares reais
    const proofRegion = screen.getByRole("region", {
      name: "Principais recursos do Caderno",
    });
    const proofList = within(proofRegion).getByRole("list");
    expect(within(proofList).getByText("Foco e Agenda 24h")).toBeInTheDocument();
    expect(within(proofList).getByText("Dados sob seu controle")).toBeInTheDocument();

    // Seção Recursos (moldura arquitetural unificada)
    expect(
      screen.getByRole("heading", { name: /Recursos\./i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Diário em caderno" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Foco do Dia" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Agenda em linha" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Hábitos leves" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Biblioteca e mapas" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Chat IA e figurinhas" })
    ).toBeInTheDocument();

    // Seção Sistema de cores (6 papéis semânticos)
    expect(screen.getByText("Âmbar — Foco do Dia")).toBeInTheDocument();
    expect(screen.getByText("Azul — Trabalho")).toBeInTheDocument();
    expect(screen.getByText("Violeta — Pessoal")).toBeInTheDocument();
    expect(screen.getByText("Celeste — Hábitos")).toBeInTheDocument();
    expect(screen.getByText("Grafite — Concluído")).toBeInTheDocument();
    expect(screen.getByText("Carmesim — Urgente")).toBeInTheDocument();

    // FAQ organizado e rodapé institucional completo
    expect(screen.getByText("Preciso de conta para testar?")).toBeInTheDocument();
    expect(screen.getByText("Consigo exportar minhas anotações?")).toBeInTheDocument();
    expect(
      screen.getByText("A IA lê meu caderno automaticamente?")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Abrir Central de Ajuda" })
    ).toHaveAttribute("href", "/ajuda");
    expect(
      screen.getByRole("link", { name: "Começar meu caderno" })
    ).toHaveAttribute("href", "/criar-conta");
    expect(
      screen.getByRole("link", { name: "Central de Ajuda" })
    ).toHaveAttribute("href", "/ajuda");
    expect(
      screen.getByRole("link", { name: "Privacidade (LGPD)" })
    ).toHaveAttribute("href", "/privacidade");
    expect(
      screen.getByRole("link", { name: "Termos de Uso" })
    ).toHaveAttribute("href", "/termos");
    expect(
      screen.getByRole("link", { name: "Cookies" })
    ).toHaveAttribute("href", "/cookies");
    expect(
      screen.getByRole("link", { name: "Segurança e dados" })
    ).toHaveAttribute("href", "/seguranca");
    expect(
      screen.getByRole("link", { name: "Sobre o Caderno." })
    ).toHaveAttribute("href", "/sobre");
    expect(screen.getByText("2026")).toBeInTheDocument();
  });

  it("encaminha e-mail do formulário rápido do hero para /criar-conta", () => {
    render(<LandingPage />);

    const input = screen.getByPlaceholderText("Digite seu e-mail");
    fireEvent.change(input, { target: { value: "marina@exemplo.com" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Comece gratuitamente" })
    );

    expect(mockPush).toHaveBeenCalledWith(
      "/criar-conta?email=marina%40exemplo.com"
    );
  });

  it("permite selecionar ramos e ajustar zoom no mapa mental do hero", () => {
    render(<LandingPage />);
    const mapRegion = within(
      screen.getByRole("region", {
        name: "Prévia do Estúdio de mapas mentais do Caderno",
      })
    );

    const diarioBranch = mapRegion.getByRole("button", {
      name: "Diário pautado · Folhas",
    });
    fireEvent.click(diarioBranch);
    expect(diarioBranch).toHaveAttribute("aria-pressed", "true");
    expect(
      mapRegion.getByText(/Folhas que viram, figurinhas/i)
    ).toBeInTheDocument();

    expect(mapRegion.getByText("100%")).toBeInTheDocument();
    fireEvent.click(
      mapRegion.getByRole("button", { name: "Aumentar zoom do mapa" })
    );
    expect(mapRegion.getByText("110%")).toBeInTheDocument();
    fireEvent.click(
      mapRegion.getByRole("button", { name: "Diminuir zoom do mapa" })
    );
    expect(mapRegion.getByText("100%")).toBeInTheDocument();
  });

  it("alterna entre as telas reais da prévia interativa (Hoje, Diário, Estúdio e Chat IA)", () => {
    render(<LandingPage />);
    const preview = within(
      screen.getByRole("region", { name: /Teste um dia real no Caderno\./i })
    );

    const diarioTab = preview.getByRole("button", { name: "Diário" });
    expect(diarioTab).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(diarioTab);
    expect(diarioTab).toHaveAttribute("aria-pressed", "true");
    expect(
      preview.getByText("Fechar o plano da semana com calma")
    ).toBeInTheDocument();

    const estudioTab = preview.getByRole("button", { name: "Estúdio" });
    fireEvent.click(estudioTab);
    expect(estudioTab).toHaveAttribute("aria-pressed", "true");
    expect(preview.getByText("Notas de arquitetura.pdf")).toBeInTheDocument();

    const chatTab = preview.getByRole("button", { name: "Chat IA" });
    fireEvent.click(chatTab);
    expect(chatTab).toHaveAttribute("aria-pressed", "true");
    expect(
      preview.getByText("Maré Alta · Pronta para o diário")
    ).toBeInTheDocument();

    const hojeTab = preview.getByRole("button", { name: "Hoje" });
    fireEvent.click(hojeTab);
    expect(hojeTab).toHaveAttribute("aria-pressed", "true");
    expect(preview.getByLabelText("Tempo restante de foco")).toHaveTextContent(
      "25:00"
    );
  });

  it("filtra compromissos da prévia entre Tudo, Trabalho e Pessoal", () => {
    render(<LandingPage />);
    const preview = within(
      screen.getByRole("region", { name: /Teste um dia real no Caderno\./i })
    );

    expect(preview.getByText("Reunião de produto")).toBeInTheDocument();
    expect(preview.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(preview.getByText("Passar no mercado")).toBeInTheDocument();

    fireEvent.click(preview.getByRole("button", { name: "Trabalho" }));
    expect(preview.getByText("Reunião de produto")).toBeInTheDocument();
    expect(preview.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(preview.queryByText("Passar no mercado")).not.toBeInTheDocument();

    fireEvent.click(preview.getByRole("button", { name: "Pessoal" }));
    expect(preview.queryByText("Reunião de produto")).not.toBeInTheDocument();
    expect(
      preview.queryByText("Enviar relatório semanal")
    ).not.toBeInTheDocument();
    expect(preview.getByText("Passar no mercado")).toBeInTheDocument();

    fireEvent.click(preview.getByRole("button", { name: "Tudo" }));
    expect(preview.getByText("Reunião de produto")).toBeInTheDocument();
    expect(preview.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(preview.getByText("Passar no mercado")).toBeInTheDocument();
  });

  it("alterna o estado dos chips de hábitos e itens da agenda na prévia", () => {
    render(<LandingPage />);
    const preview = within(
      screen.getByRole("region", { name: /Teste um dia real no Caderno\./i })
    );

    const aguaBtn = preview.getByRole("button", { name: "Água 2L" });
    const leituraBtn = preview.getByRole("button", { name: "Leitura 20 min" });

    expect(aguaBtn).toHaveAttribute("aria-pressed", "true");
    expect(leituraBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(aguaBtn);
    fireEvent.click(leituraBtn);

    expect(aguaBtn).toHaveAttribute("aria-pressed", "false");
    expect(leituraBtn).toHaveAttribute("aria-pressed", "true");

    const relatorioBtn = preview.getByRole("button", {
      name: /Enviar relatório semanal/i,
    });
    expect(relatorioBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(relatorioBtn);
    expect(relatorioBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("inicia, decrementa, pausa e reinicia o cronômetro de foco da prévia", () => {
    jest.useFakeTimers();
    render(<LandingPage />);

    const timerDisplay = screen.getByLabelText("Tempo restante de foco");
    expect(timerDisplay).toHaveTextContent("25:00");

    const startButton = screen.getByRole("button", { name: "Iniciar foco" });
    fireEvent.click(startButton);

    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(timerDisplay).toHaveTextContent("24:57");

    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(
      screen.getByRole("button", { name: "Iniciar foco" })
    ).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(timerDisplay).toHaveTextContent("24:57");

    fireEvent.click(
      screen.getByRole("button", { name: "Reiniciar cronômetro" })
    );
    expect(timerDisplay).toHaveTextContent("25:00");
  });

  it("apresenta os exemplos por clique e teclado no guia de cores", () => {
    render(<LandingPage />);

    const colorGroup = screen.getByRole("group", { name: "Exemplos por cor" });
    fireEvent.keyDown(colorGroup, { key: "ArrowDown" });
    expect(
      screen.getByText("Reuniões, entregas e prazos profissionais")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText("Carmesim — Urgente"));
    expect(
      screen.getByText("Renovar matrícula até as 17h")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText("Grafite — Concluído"));
    expect(
      screen.getByText("Itens finalizados que recuam da vista")
    ).toBeInTheDocument();
    expect(screen.queryByText("Renovar matrícula até as 17h")).toBeNull();
  });

  it("abre e fecha o menu mobile acessível com botão e tecla Escape", () => {
    render(<LandingPage />);

    const toggleButton = screen.getByRole("button", { name: "Abrir menu" });
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("navigation", { name: "Menu mobile" })
    ).not.toBeInTheDocument();

    fireEvent.click(toggleButton);
    expect(
      screen.getByRole("button", { name: "Fechar menu" })
    ).toHaveAttribute("aria-expanded", "true");

    const mobileNav = screen.getByRole("navigation", { name: "Menu mobile" });
    expect(within(mobileNav).getByRole("link", { name: "Prévia" })).toHaveAttribute(
      "href",
      "#previa"
    );
    expect(within(mobileNav).getByRole("link", { name: "Ajuda" })).toHaveAttribute(
      "href",
      "/ajuda"
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("navigation", { name: "Menu mobile" })
    ).not.toBeInTheDocument();
  });

  it("valida e-mail inválido no formulário rápido do hero e permite envio vazio", () => {
    render(<LandingPage />);

    const input = screen.getByPlaceholderText("Digite seu e-mail");
    const submitButton = screen.getByRole("button", {
      name: "Comece gratuitamente",
    });

    fireEvent.change(input, { target: { value: "email-invalido" } });
    fireEvent.click(submitButton);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Digite um e-mail válido para continuar."
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(mockPush).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(submitButton);

    expect(mockPush).toHaveBeenCalledWith("/criar-conta");
  });

  it("move o foco de teclado para o próximo papel no guia de cores", () => {
    render(<LandingPage />);

    const colorGroup = screen.getByRole("group", { name: "Exemplos por cor" });
    const focusButton = within(colorGroup).getByRole("button", {
      name: /Âmbar — Foco do Dia/i,
    });
    const workButton = within(colorGroup).getByRole("button", {
      name: /Azul — Trabalho/i,
    });

    focusButton.focus();
    fireEvent.keyDown(colorGroup, { key: "ArrowDown" });

    expect(workButton).toHaveAttribute("aria-pressed", "true");
    expect(workButton).toHaveFocus();
  });

  it("permite navegar pela sidebar interativa da prévia", () => {
    render(<LandingPage />);

    const preview = within(
      screen.getByRole("region", { name: /Teste um dia real no Caderno\./i })
    );
    const sidebarNav = within(
      preview.getByRole("navigation", { name: "Módulos da prévia" })
    );

    fireEvent.click(sidebarNav.getByRole("button", { name: /Diário/i }));
    expect(
      preview.getByText("Fechar o plano da semana com calma")
    ).toBeInTheDocument();
    expect(
      sidebarNav.getByRole("button", { name: /Diário/i })
    ).toHaveAttribute("aria-current", "page");
  });

  it("exibe a vitrine editorial com as duas imagens geradas para os modos claro e escuro", () => {
    render(<LandingPage />);

    expect(
      screen.getByRole("heading", {
        name: /Claro para pensar\.\s*Escuro para executar\./i,
      })
    ).toBeInTheDocument();

    const lightImg = screen.getByRole("img", {
      name: "Mesa minimalista iluminada com caderno aberto em papel creme e luz natural suave",
    });
    const darkImg = screen.getByRole("img", {
      name: "Espaço de trabalho minimalista em modo escuro com caderno iluminado por luz âmbar",
    });

    expect(lightImg.getAttribute("src")).toMatch(/editorial-desk\.png/);
    expect(darkImg.getAttribute("src")).toMatch(/studio-focus\.png/);
  });
});
