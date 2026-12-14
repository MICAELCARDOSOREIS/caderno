import { within, act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LandingPage } from "../components/LandingPage";

describe("LandingPage (Feature F1)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renderiza cabeçalho, hero editorial, recursos, sistema de cores, CTA final e rodapé", () => {
    render(<LandingPage />);

    expect(screen.getByText("CADERNO.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Começar agora" })
    ).toHaveAttribute("href", "/criar-conta");
    expect(
      screen.getByRole("link", { name: "Criar meu caderno" })
    ).toHaveAttribute("href", "/criar-conta");
    expect(
      screen.getByRole("link", { name: "Testar sem conta" })
    ).toHaveAttribute("href", "#previa");

    // Seção Recursos (3 colunas)
    expect(
      screen.getByRole("heading", { name: "Recursos" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Agenda em linha" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Hábitos leves" })
    ).toBeInTheDocument();

    // Seção Sistema de cores (6 papéis semânticos)
    expect(screen.getByText("Âmbar — Foco do Dia")).toBeInTheDocument();
    expect(screen.getByText("Azul — Trabalho")).toBeInTheDocument();
    expect(screen.getByText("Violeta — Pessoal")).toBeInTheDocument();
    expect(screen.getByText("Celeste — Hábitos")).toBeInTheDocument();
    expect(screen.getByText("Grafite — Concluído")).toBeInTheDocument();
    expect(screen.getByText("Carmesim — Urgente")).toBeInTheDocument();

    // CTA final e Footer
    expect(
      screen.getByRole("link", { name: "Começar meu caderno" })
    ).toHaveAttribute("href", "/criar-conta");
    expect(screen.getByText("2026")).toBeInTheDocument();
  });

  it("filtra compromissos da prévia entre Tudo, Trabalho e Pessoal", () => {
    render(<LandingPage />);
    const preview = within(screen.getByRole("region", { name: "Experimente um dia no Caderno." }));

    expect(preview.getByText("Reunião de produto")).toBeInTheDocument();
    expect(preview.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(preview.getByText("Passar no mercado")).toBeInTheDocument();

    // Filtra por Trabalho
    fireEvent.click(screen.getByRole("button", { name: "Trabalho" }));
    expect(preview.getByText("Reunião de produto")).toBeInTheDocument();
    expect(preview.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(preview.queryByText("Passar no mercado")).not.toBeInTheDocument();

    // Filtra por Pessoal
    fireEvent.click(screen.getByRole("button", { name: "Pessoal" }));
    expect(preview.queryByText("Reunião de produto")).not.toBeInTheDocument();
    expect(
      preview.queryByText("Enviar relatório semanal")
    ).not.toBeInTheDocument();
    expect(preview.getByText("Passar no mercado")).toBeInTheDocument();

    // Volta para Tudo
    fireEvent.click(screen.getByRole("button", { name: "Tudo" }));
    expect(preview.getByText("Reunião de produto")).toBeInTheDocument();
    expect(preview.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(preview.getByText("Passar no mercado")).toBeInTheDocument();
  });

  it("alterna o estado dos chips de hábitos e itens da agenda na prévia", () => {
    render(<LandingPage />);

    const aguaBtn = screen.getByRole("button", { name: "Água 2L" });
    const leituraBtn = screen.getByRole("button", { name: "Leitura 20 min" });

    expect(aguaBtn).toHaveAttribute("aria-pressed", "true");
    expect(leituraBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(aguaBtn);
    fireEvent.click(leituraBtn);

    expect(aguaBtn).toHaveAttribute("aria-pressed", "false");
    expect(leituraBtn).toHaveAttribute("aria-pressed", "true");

    // Toggle de item da agenda
    const relatorioBtn = screen.getByRole("button", {
      name: /Enviar relatório semanal/i,
    });
    expect(relatorioBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(relatorioBtn);
    expect(relatorioBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("inicia, decrementa e pausa o cronômetro de foco da prévia", () => {
    vi.useFakeTimers();
    render(<LandingPage />);

    const timerDisplay = screen.getByLabelText("Tempo restante de foco");
    expect(timerDisplay).toHaveTextContent("25:00");

    const startButton = screen.getByRole("button", { name: "Iniciar foco" });
    fireEvent.click(startButton);

    expect(
      screen.getByRole("button", { name: "Pausar" })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(timerDisplay).toHaveTextContent("24:57");

    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(
      screen.getByRole("button", { name: "Iniciar foco" })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(timerDisplay).toHaveTextContent("24:57");
  });
});

it("sincroniza o cronômetro da abertura com a prévia", () => {
  render(<LandingPage />);
  fireEvent.click(screen.getByRole("button", { name: "Iniciar foco na abertura" }));
  fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
  expect(screen.getByRole("button", { name: "Iniciar foco na abertura" })).toBeInTheDocument();
});

it("apresenta os exemplos de urgência e conclusão", () => {
  render(<LandingPage />);
  fireEvent.click(screen.getByText("Carmesim — Urgente"));
  expect(screen.getByText("Renovar matrícula até as 17h")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Grafite — Concluído"));
  expect(screen.getByText("Itens finalizados que recuam da vista")).toBeInTheDocument();
  expect(screen.queryByText("Renovar matrícula até as 17h")).toBeNull();
});

it("compartilha marcações entre as folhas do caderno e a prévia", () => {
  render(<LandingPage />);
  fireEvent.click(screen.getByRole("button", { name: "Página anterior" }));
  fireEvent.click(screen.getByRole("button", { name: "Marcar hábito Leitura 20 min" }));
  expect(screen.getByRole("button", { name: "Leitura 20 min" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
  fireEvent.click(screen.getByRole("button", { name: "Marcar compromisso das 14:00" }));
  expect(screen.getByRole("button", { name: /Enviar relatório semanal/i })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("link", { name: "Criar minha conta" })).toHaveAttribute("href", "/criar-conta");
});
