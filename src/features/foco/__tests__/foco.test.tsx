import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { FocoView } from "../index";

vi.mock("next/navigation", () => ({
  usePathname: () => "/foco",
  useRouter: () => ({ push: vi.fn() }),
}));

function renderFoco() {
  return render(
    <CadernoProvider>
      <FocoView />
    </CadernoProvider>
  );
}

describe("Feature F5 — Foco do Dia (/foco)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renderiza os elementos principais e textos da tela de Foco do Dia", () => {
    renderFoco();

    expect(
      screen.getByRole("heading", { name: "Foco do Dia", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Uma prioridade de cada vez. Reserve alguns minutos para o que importa."
      )
    ).toBeInTheDocument();

    expect(screen.getByText("Sessão de foco")).toBeInTheDocument();
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent(
      "25:00"
    );
    expect(screen.getByText("Pronto para iniciar")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Iniciar foco" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reiniciar" })
    ).not.toBeInTheDocument();

    expect(screen.getByText("Prioridade de hoje")).toBeInTheDocument();
    expect(
      screen.getByText("Revisar proposta de arquitetura")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Finalizar escopo e cronograma antes da reunião das 11:00."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Antes de começar")).toBeInTheDocument();
    expect(screen.getByText("Uma tarefa por sessão")).toBeInTheDocument();
  });

  it("controla os estados do cronômetro: iniciar, pausar, retomar, reiniciar e concluir", () => {
    renderFoco();

    fireEvent.click(screen.getByRole("button", { name: "Iniciar foco" }));
    expect(screen.getByText("Em foco")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reiniciar" })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent(
      "24:57"
    );

    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(screen.getByText("Pausado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retomar" })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent(
      "24:57"
    );

    fireEvent.click(screen.getByRole("button", { name: "Retomar" }));
    expect(screen.getByText("Em foco")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent(
      "24:55"
    );

    fireEvent.click(screen.getByRole("button", { name: "Reiniciar" }));
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent(
      "25:00"
    );
    expect(screen.getByText("Pronto para iniciar")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reiniciar" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Iniciar foco" }));
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent(
      "00:00"
    );
    expect(screen.getByText("Sessão concluída")).toBeInTheDocument();
  });

  it("permite trocar a prioridade de hoje através do modal", () => {
    renderFoco();

    fireEvent.click(screen.getByRole("button", { name: "Trocar prioridade" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const titleInput = screen.getByLabelText("Título da prioridade");
    const descInput = screen.getByLabelText("Descrição");

    fireEvent.change(titleInput, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar prioridade" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Informe um título para a prioridade de hoje."
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Enviar relatório semanal/i })
    );
    expect(titleInput).toHaveValue("Enviar relatório semanal");
    expect(descInput).toHaveValue("Planilha Q4");

    fireEvent.change(descInput, {
      target: { value: "Consolidar indicadores e enviar antes das 14:00." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar prioridade" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Enviar relatório semanal")).toBeInTheDocument();
    expect(
      screen.getByText("Consolidar indicadores e enviar antes das 14:00.")
    ).toBeInTheDocument();
  });

  it("permite alternar duração do bloco para 50 min e pausa de 5 min", () => {
    renderFoco();

    fireEvent.click(screen.getByRole("button", { name: "50 min" }));
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent("50:00");

    fireEvent.click(screen.getByRole("button", { name: "Pausa 5m" }));
    expect(screen.getByTestId("focus-timer-display")).toHaveTextContent("05:00");
    expect(screen.getByText("Pausa")).toBeInTheDocument();
  });
});
